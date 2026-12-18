/**
 * Real Headless Chrome E2E automated test for OpenLeaf (Go Backend + Vue 3 Frontend + FlipBook).
 * Uses Chrome DevTools Protocol (CDP) directly over Bun's built-in WebSocket (zero extra deps).
 */
import { existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const PORT = 18088;
const CDP_PORT = 9229;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ROOT = resolve(process.cwd());

function findChrome(): string {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter((p): p is string => Boolean(p));

  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  throw new Error('No Chrome/Edge executable found. Set CHROME_PATH env var.');
}

async function waitForHttp(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await Bun.sleep(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

class CDPClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  private eventHandlers = new Map<string, Array<(params: any) => void>>();

  constructor(ws: WebSocket) {
    this.ws = ws;
    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (p) {
          this.pending.delete(msg.id);
          if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else p.resolve(msg.result);
        }
      } else if (msg.method) {
        const list = this.eventHandlers.get(msg.method);
        if (list) list.forEach((fn) => fn(msg.params));
      }
    };
  }

  static async connect(wsUrl: string): Promise<CDPClient> {
    return new Promise((resolveConn, rejectConn) => {
      const ws = new WebSocket(wsUrl);
      ws.onopen = () => resolveConn(new CDPClient(ws));
      ws.onerror = () => rejectConn(new Error(`WebSocket failed: ${wsUrl}`));
    });
  }

  on(method: string, handler: (params: any) => void): void {
    let list = this.eventHandlers.get(method);
    if (!list) {
      list = [];
      this.eventHandlers.set(method, list);
    }
    list.push(handler);
  }

  send(method: string, params: Record<string, unknown> = {}): Promise<any> {
    const id = this.nextId++;
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval<T = any>(expression: string): Promise<T> {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        `Page eval error: ${res.exceptionDetails.text || res.exceptionDetails.exception?.description}`
      );
    }
    return res.result?.value as T;
  }

  async waitFor<T>(fnExpr: string, label: string, timeoutMs = 10000): Promise<T> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const val = await this.eval<T>(fnExpr);
      if (val) return val;
      await Bun.sleep(100);
    }
    throw new Error(`Timed out waiting for: ${label}`);
  }

  close(): void {
    this.ws.close();
  }
}

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const chromePath = findChrome();
  console.log(`[E2E] Starting Go backend on :${PORT}...`);

  const goServer = Bun.spawn(
    ['go', 'run', '-C', resolve(ROOT, 'backend'), './cmd/server', '-root', '..', '-addr', `:${PORT}`],
    { stdout: 'pipe', stderr: 'pipe' }
  );

  let chrome: ReturnType<typeof Bun.spawn> | null = null;
  let cdp: CDPClient | null = null;
  const userDataDir = join(tmpdir(), `openleaf-e2e-${Date.now()}`);

  try {
    await waitForHttp(`${BASE_URL}/api/pdf/meta`);
    console.log('[E2E] Go backend is ready.');

    chrome = Bun.spawn(
      [
        chromePath,
        '--headless=new',
        `--remote-debugging-port=${CDP_PORT}`,
        '--window-size=1280,840',
        '--no-first-run',
        '--no-default-browser-check',
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdout: 'ignore', stderr: 'ignore' }
    );

    await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const targets = (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json()) as any[];
    const pageTarget = targets.find((t) => t.type === 'page');
    assert(pageTarget?.webSocketDebuggerUrl, 'No Chrome page target found');

    cdp = await CDPClient.connect(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1280,
      height: 840,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    const thumbRequestsBeforeOpen: string[] = [];
    let thumbsOpened = false;

    cdp.on('Runtime.exceptionThrown', (p) => {
      consoleErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Unknown exception');
    });
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        consoleErrors.push(p.args?.map((a: any) => a.value || a.description).join(' '));
      }
    });
    cdp.on('Network.responseReceived', (p) => {
      const url: string = p.response?.url || '';
      const status: number = p.response?.status || 0;
      if (status >= 400) {
        failedRequests.push(`${status} ${url}`);
      }
      if (!thumbsOpened && url.includes('?w=120')) {
        thumbRequestsBeforeOpen.push(url);
      }
    });

    // 1. Open app
    console.log(`[E2E] Navigating to ${BASE_URL}/ ...`);
    await cdp.send('Page.navigate', { url: `${BASE_URL}/` });

    // Wait for book ready, cover image loaded, and bookshelf thumbnail loaded
    await cdp.waitFor(
      `(() => {
        const root = document.querySelector('.ol-root--ready');
        const imgs = document.querySelectorAll('.pdf-page-img--loaded');
        const shelfImg = document.querySelector('.shelf-book-img');
        return Boolean(root && imgs.length >= 1 && shelfImg && shelfImg.complete && shelfImg.naturalWidth > 0);
      })()`,
      'FlipBook ready, cover image loaded, and bookshelf visible'
    );

    const shelfState = await cdp.eval(`(() => {
      const shelfBook = document.querySelector('.shelf-book');
      const barsVisible = Boolean(document.querySelector('.bar-fade--visible'));
      const title = document.querySelector('.book-title')?.textContent?.trim() || '';
      return {
        hasShelfBook: Boolean(shelfBook),
        barsVisible,
        title,
      };
    })()`);
    console.log('[E2E] Bookshelf initial state:', shelfState);
    assert(shelfState.hasShelfBook, 'Bookshelf book thumbnail not rendered');
    assert(!shelfState.barsVisible, 'Reader bars should be hidden while on bookshelf');

    // Click book on shelf -> Turn.js fly-in + auto-open animation
    console.log('[E2E] Clicking book on bookshelf to trigger open animation...');
    await cdp.eval(`document.querySelector('.shelf-book').click()`);
    await cdp.waitFor(
      `Boolean(document.querySelector('.bar-fade--visible'))`,
      'Reader bars faded in after bookshelf open animation'
    );
    await cdp.waitFor(
      `document.querySelector('.page-input')?.value === '2'`,
      'Book flipped open to spread [2, 3]'
    );
    await Bun.sleep(400);

    const initialInfo = await cdp.eval(`(() => {
      const brand = document.querySelector('.brand')?.textContent?.trim() || '';
      const total = document.querySelector('.pager span:last-child')?.textContent?.trim() || '';
      const cur = document.querySelector('.page-input')?.value || '';
      const coverImg = document.querySelector('.pdf-page img');
      const pagesCount = document.querySelectorAll('.pdf-page').length;
      return {
        brand,
        total,
        cur,
        pagesCount,
        coverLoaded: Boolean(coverImg && coverImg.complete && coverImg.naturalWidth > 0),
        coverNatural: coverImg ? [coverImg.naturalWidth, coverImg.naturalHeight] : [0, 0],
      };
    })()`);
    console.log('[E2E] Opened reader state:', initialInfo);
    assert(initialInfo.total === '342', `Expected 342 pages, got ${initialInfo.total}`);
    assert(initialInfo.pagesCount === 342, `Expected 342 DOM pages, got ${initialInfo.pagesCount}`);
    assert(initialInfo.coverLoaded, 'Cover page image did not load');
    assert(
      thumbRequestsBeforeOpen.length === 0,
      `BUG: ${thumbRequestsBeforeOpen.length} thumbnail requests fired BEFORE opening ThumbnailBar!`
    );

    // 2. Test closing back to cover via toolbar First/Prev, then re-open Next and check mid-flip geometry
    console.log('[E2E] Closing to cover and re-opening (Next button) to check mid-flip geometry...');
    await cdp.eval(`document.querySelector('button[aria-label="首页"]').click()`);
    await cdp.waitFor(
      `document.querySelector('.page-input')?.value === '1'`,
      'Return to cover page 1'
    );
    await Bun.sleep(900);
    await cdp.eval(`document.querySelector('button[aria-label="下一页"]').click()`);
    await Bun.sleep(350);
    const midOpenGeom = await cdp.eval(`(() => {
      const host = document.querySelector('.ol-host');
      const hr = host.getBoundingClientRect();
      const vis = Array.from(document.querySelectorAll('.pdf-page'))
        .map((el, idx) => {
          const cs = getComputedStyle(el);
          if (cs.display === 'none') return null;
          const r = el.getBoundingClientRect();
          return { idx, pos: cs.position, top: Math.round(r.top), bottom: Math.round(r.bottom), z: cs.zIndex };
        })
        .filter(Boolean);
      return { hostTop: Math.round(hr.top), hostBottom: Math.round(hr.bottom), vis };
    })()`);
    console.log('[E2E] Mid-open geometry:', midOpenGeom);
    for (const p of midOpenGeom.vis) {
      assert(
        p.pos === 'absolute',
        `BUG: Page ${p.idx} has position=${p.pos} during flip (must be absolute, otherwise bottomPage shifts below book!)`
      );
      if (p.z === '3') {
        assert(
          Math.abs(p.top - midOpenGeom.hostTop) <= 4 && Math.abs(p.bottom - midOpenGeom.hostBottom) <= 4,
          `BUG: bottomPage ${p.idx} misaligned (top=${p.top}, bottom=${p.bottom}, expected ${midOpenGeom.hostTop}..${midOpenGeom.hostBottom})`
        );
      }
    }
    await cdp.waitFor(
      `document.querySelector('.page-input')?.value === '2'`,
      'Flip to page 2'
    );
    await Bun.sleep(900); // wait for 1000ms flip animation to settle

    const spreadInfo = await cdp.eval(`(() => {
      const pages = Array.from(document.querySelectorAll('.pdf-page'));
      const p2 = pages[1]?.querySelector('img');
      const p3 = pages[2]?.querySelector('img');
      return {
        p2Loaded: Boolean(p2 && p2.complete && p2.naturalWidth > 0),
        p3Loaded: Boolean(p3 && p3.complete && p3.naturalWidth > 0),
      };
    })()`);
    console.log('[E2E] Spread [2, 3] state:', spreadInfo);
    assert(spreadInfo.p2Loaded && spreadInfo.p3Loaded, 'Spread pages 2 & 3 did not load');

    // 2.5 Verify hovering page corner and moving mouse away does NOT auto-flip!
    console.log('[E2E] Testing corner hover + leave does NOT trigger auto-flip...');
    const hoverRect = await cdp.eval(`(() => {
      const r = document.querySelector('.ol-host').getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    })()`);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: hoverRect.left + hoverRect.width - 20,
      y: hoverRect.top + hoverRect.height - 20,
    });
    await Bun.sleep(250);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: hoverRect.left + hoverRect.width * 0.5,
      y: hoverRect.top + hoverRect.height * 0.5,
    });
    await Bun.sleep(500);
    const pageAfterHover = await cdp.eval(`document.querySelector('.page-input')?.value`);
    console.log('[E2E] Page after hover corner & leave:', pageAfterHover);
    assert(pageAfterHover === '2', `BUG: Hovering corner auto-flipped page! Expected 2, got ${pageAfterHover}`);

    // 3. Test hardcover close drag from spread [2, 3] back to cover page 1
    console.log('[E2E] Testing drag-to-close hard cover back to page 1...');
    const bookRect = await cdp.eval(`(() => {
      const host = document.querySelector('.ol-host');
      const r = host.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    })()`);

    const startX = bookRect.left + 14;
    const startY = bookRect.top + bookRect.height - 14;
    const midX = bookRect.left + bookRect.width * 0.45;
    const midY = bookRect.top + bookRect.height - 40;

    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: startX,
      y: startY,
      button: 'left',
      clickCount: 1,
    });
    for (let step = 1; step <= 8; step++) {
      const x = startX + ((midX - startX) * step) / 8;
      const y = startY + ((midY - startY) * step) / 8;
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x,
        y,
        button: 'left',
        buttons: 1,
      });
      await Bun.sleep(30);
    }

    // Drag further right and release to complete closing hard cover
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: bookRect.left + bookRect.width * 0.85,
      y: startY,
      button: 'left',
      buttons: 1,
    });
    await Bun.sleep(40);
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: bookRect.left + bookRect.width * 0.85,
      y: startY,
      button: 'left',
      clickCount: 1,
    });
    await cdp.waitFor(
      `document.querySelector('.page-input')?.value === '1'`,
      'Close back to cover page 1'
    );
    await Bun.sleep(900);

    // 4. Test OutlineDrawer search & jump
    console.log('[E2E] Testing OutlineDrawer search & jump...');
    await cdp.eval(`document.querySelector('button[aria-label="书签目录"]').click()`);
    await cdp.waitFor(
      `document.querySelector('.outline-item') !== null`,
      'Outline items rendered'
    );
    await cdp.eval(`(() => {
      const input = document.querySelector('.search-input');
      input.value = '目录';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await Bun.sleep(150);
    const outlineJump = await cdp.eval(`(() => {
      const items = Array.from(document.querySelectorAll('.outline-item'));
      const target = items.find((el) => el.textContent.includes('目录'));
      if (target) target.click();
      return { count: items.length, clicked: Boolean(target) };
    })()`);
    console.log('[E2E] Outline jump:', outlineJump);
    assert(outlineJump.clicked, 'Failed to click 目录 outline item');
    await Bun.sleep(1200);
    const pageAfterOutline = await cdp.eval(`document.querySelector('.page-input')?.value`);
    console.log('[E2E] Page after outline jump:', pageAfterOutline);
    assert(pageAfterOutline === '6' || pageAfterOutline === '7', `Expected page 6 or 7, got ${pageAfterOutline}`);

    // 5. Test jumping to an even/odd far page via toolbar input (e.g., page 201 -> index 200)
    console.log('[E2E] Testing far page jump (page 201)...');
    await cdp.eval(`(() => {
      const input = document.querySelector('.page-input');
      input.value = '201';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await Bun.sleep(500);
    const farJumpState = await cdp.eval(`(() => {
      const cur = document.querySelector('.page-input')?.value;
      const pages = Array.from(document.querySelectorAll('.pdf-page'));
      const p200 = pages[199]?.querySelector('img');
      const p201 = pages[200]?.querySelector('img');
      return {
        cur,
        p200HasSrc: Boolean(p200?.src),
        p201HasSrc: Boolean(p201?.src),
      };
    })()`);
    console.log('[E2E] Far jump state:', farJumpState);
    assert(farJumpState.p200HasSrc && farJumpState.p201HasSrc, 'Pages around 201 did not hydrate');

    // 6. Test ThumbnailBar lazy loading
    console.log('[E2E] Testing ThumbnailBar lazy loading...');
    thumbsOpened = true;
    await cdp.eval(`document.querySelector('button[aria-label="缩略图"]').click()`);
    await cdp.waitFor(
      `document.querySelectorAll('.thumb-img').length > 0`,
      'Thumbnails lazy-loaded on open'
    );
    const thumbCount = await cdp.eval(`document.querySelectorAll('.thumb-img').length`);
    console.log('[E2E] Lazy-loaded thumbnails count:', thumbCount);
    assert(thumbCount > 0 && thumbCount < 342, `Expected partial lazy load, got ${thumbCount}`);

    // 7. Test closing book back to bookshelf
    console.log('[E2E] Testing close back to bookshelf animation...');
    await cdp.eval(`document.querySelector('button[aria-label="返回书架"]').click()`);
    await cdp.waitFor(
      `(() => {
        const barsVisible = Boolean(document.querySelector('.bar-fade--visible'));
        const shelfBook = document.querySelector('.shelf-book');
        const bookHidden = shelfBook?.classList.contains('shelf-book--hidden');
        return !barsVisible && Boolean(shelfBook) && !bookHidden;
      })()`,
      'Returned to bookshelf after close animation'
    );

    // 8. Test mobile portrait resize
    console.log('[E2E] Testing mobile portrait resize...');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await Bun.sleep(400);

    // Final error check
    assert(consoleErrors.length === 0, `Console/runtime errors: ${consoleErrors.join('; ')}`);
    assert(failedRequests.length === 0, `Failed HTTP requests: ${failedRequests.join('; ')}`);

    console.log('[E2E] ALL BROWSER E2E CHECKS PASSED!');
  } finally {
    cdp?.close();
    const killProc = (proc: ReturnType<typeof Bun.spawn> | null | undefined) => {
      if (!proc) return;
      try {
        if (process.platform === 'win32' && proc.pid) {
          Bun.spawnSync(['taskkill', '/PID', String(proc.pid), '/T', '/F'], {
            stdout: 'ignore',
            stderr: 'ignore',
          });
        } else {
          proc.kill();
        }
      } catch {
        // ignore
      }
    };
    killProc(chrome);
    killProc(goServer);
    await Bun.sleep(300);
    try {
      rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore Windows temp profile cleanup race
    }
  }
}

main().catch((err) => {
  console.error('[E2E] FAILED:', err);
  process.exit(1);
});

import { afterEach, beforeAll, describe, expect, it } from 'bun:test';
import { JSDOM } from 'jsdom';
import type { VueFlipBookExposed } from '../src/vue';
import type { ReactFlipBookRef } from '../src/react';
import type { OpenLeafElement } from '../src/element';

let dom: JSDOM;
let observedCount = 0;
let disconnectedCount = 0;
let reducedMotionMock = false;

class MockResizeObserver {
  private readonly cb: ResizeObserverCallback;
  constructor(cb: ResizeObserverCallback) {
    this.cb = cb;
  }
  observe(): void {
    observedCount++;
  }
  unobserve(): void {}
  disconnect(): void {
    disconnectedCount++;
  }
  trigger(): void {
    this.cb([], this as unknown as ResizeObserver);
  }
}

beforeAll(() => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost:3000/',
  });

  const g = globalThis as Record<string, unknown>;
  g.IS_REACT_ACT_ENVIRONMENT = true;
  g.window = dom.window;
  g.document = dom.window.document;
  g.navigator = dom.window.navigator;
  g.HTMLElement = dom.window.HTMLElement;
  g.Node = dom.window.Node;
  g.Element = dom.window.Element;
  g.DocumentFragment = dom.window.DocumentFragment;
  g.SVGElement = dom.window.SVGElement;
  g.CustomEvent = dom.window.CustomEvent;
  g.Event = dom.window.Event;
  g.customElements = dom.window.customElements;
  g.AbortController = dom.window.AbortController;
  g.AbortSignal = dom.window.AbortSignal;
  g.ResizeObserver = MockResizeObserver;
  g.requestAnimationFrame = (cb: FrameRequestCallback) =>
    setTimeout(() => cb(Date.now()), 0) as unknown as number;
  g.cancelAnimationFrame = (id: number) => clearTimeout(id);
  g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);

  dom.window.matchMedia = ((query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reducedMotionMock : false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof dom.window.matchMedia;

  Object.defineProperty(dom.window.HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get() {
      return 960;
    },
  });
  Object.defineProperty(dom.window.HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get() {
      return 640;
    },
  });
});

afterEach(() => {
  document.body.innerHTML = '';
  reducedMotionMock = false;
  observedCount = 0;
  disconnectedCount = 0;
});

function createPagesContainer(count = 4): HTMLDivElement {
  const container = document.createElement('div');
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'page';
    p.textContent = `Page ${i + 1}`;
    container.appendChild(p);
  }
  document.body.appendChild(container);
  return container;
}

describe('OpenLeaf Core (FlipBook)', () => {
  it('enforces soft cover on first and last page when softCover=true', async () => {
    const { FlipBook } = await import('../src/index');
    const container = createPagesContainer(4);
    const book = new FlipBook(container, {
      showCover: true,
      softCover: true,
      peelCorner: false,
    });

    const raw = book.getRawPageFlip()!;
    const pc = raw.getPageCollection();
    expect(book.getPageCount()).toBe(4);
    expect(pc.getPage(0)?.getDensity()).toBe('soft');
    expect(pc.getPage(0)?.getDrawingDensity()).toBe('soft');
    expect(pc.getPage(3)?.getDensity()).toBe('soft');
    expect(pc.getPage(3)?.getDrawingDensity()).toBe('soft');

    book.destroy();
  });

  it('clips stationary cover-inside page while dragging soft cover closed', async () => {
    const { FlipBook } = await import('../src/index');
    const { buildRemainingCoverClip } = await import('../src/core/softCover');

    // Direct geometry check: closing front cover (direction=1) from bottom-left corner
    const clipSmall = buildRemainingCoverClip(
      {
        getDirection: () => 1,
        getCorner: () => 'bottom',
        pageWidth: 400,
        pageHeight: 600,
        topIntersectPoint: null,
        sideIntersectPoint: { x: 400, y: 450 },
        bottomIntersectPoint: { x: 300, y: 600 },
      },
      1
    );
    expect(clipSmall).toBe(
      'polygon(400.00px 0.00px, 0.00px 0.00px, 0.00px 450.00px, 100.00px 600.00px, 400.00px 600.00px)'
    );

    const clipMid = buildRemainingCoverClip(
      {
        getDirection: () => 1,
        getCorner: () => 'bottom',
        pageWidth: 400,
        pageHeight: 600,
        topIntersectPoint: { x: 180, y: 0 },
        sideIntersectPoint: null,
        bottomIntersectPoint: { x: 120, y: 600 },
      },
      1
    );
    expect(clipMid).toBe(
      'polygon(400.00px 0.00px, 220.00px 0.00px, 280.00px 600.00px, 400.00px 600.00px)'
    );

    // End-to-end drawFrame hook check when closing front cover (bottomPage === flippingPage)
    const container = createPagesContainer(4);
    const book = new FlipBook(container, {
      showCover: true,
      softCover: true,
      peelCorner: false,
    });

    book.turnTo(1); // open to spread [1, 2]
    const raw = book.getRawPageFlip()!;
    const render = raw.getRender!();
    const pc = raw.getPageCollection();
    const coverPage = pc.getPage(0)!;
    const leftInnerPage = pc.getPage(1)!;

    render.orientation = 'landscape';
    render.leftPage = leftInnerPage;
    render.bottomPage = coverPage;
    render.flippingPage = coverPage;
    raw.getFlipController().calc = {
      getDirection: () => 1,
      getCorner: () => 'bottom',
      pageWidth: 480,
      pageHeight: 640,
      topIntersectPoint: { x: 200, y: 0 },
      sideIntersectPoint: null,
      bottomIntersectPoint: { x: 150, y: 640 },
    };

    render.drawFrame!();
    const el = leftInnerPage.getElement!();
    expect(el.style.clipPath).toContain('polygon(');
    expect(el.style.clipPath).toContain('280.00px 0.00px');

    book.destroy();
  });

  it('uses ResizeObserver and disconnects cleanly on destroy()', async () => {
    const { FlipBook } = await import('../src/index');
    const container = createPagesContainer(4);
    const originalPages = Array.from(container.children);

    const book = new FlipBook(container, { peelCorner: false });
    expect(observedCount).toBe(1);
    expect(document.body.contains(container)).toBe(true);
    expect(container.querySelector('.ol-host')).not.toBeNull();

    book.destroy();
    expect(disconnectedCount).toBe(1);
    expect(() => book.destroy()).not.toThrow();

    expect(document.body.contains(container)).toBe(true);
    expect(container.querySelector('.ol-host')).toBeNull();
    expect(container.children.length).toBe(4);
    expect(Array.from(container.children)).toEqual(originalPages);
    expect(book.isDestroyed()).toBe(true);
  });

  it('sets async decoding, eager/lazy loading, and dimensions in images mode', async () => {
    const { FlipBook } = await import('../src/index');
    const container = document.createElement('div');
    document.body.appendChild(container);

    const book = new FlipBook(container, {
      width: 500,
      height: 700,
      images: ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.jpg', '6.jpg'],
      softCover: true,
      peelCorner: false,
    });

    const imgs = Array.from(container.querySelectorAll<HTMLImageElement>('img.ol-page-img'));
    expect(imgs.length).toBe(6);
    imgs.forEach((img, idx) => {
      expect(img.decoding).toBe('async');
      expect(img.loading).toBe(idx <= 2 ? 'eager' : 'lazy');
      expect(img.width).toBe(500);
      expect(img.height).toBe(700);
    });

    book.updatePages(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg']);
    expect(book.getPageCount()).toBe(4);
    const pc = book.getRawPageFlip()!.getPageCollection();
    expect(pc.getPage(0)?.getDensity()).toBe('soft');
    expect(pc.getPage(3)?.getDensity()).toBe('soft');

    book.destroy();
  });

  it('emits ready event and supports turnTo()', async () => {
    const { FlipBook } = await import('../src/index');
    const container = createPagesContainer(6);
    const readyPayload = await new Promise<{ page: number; pageCount: number }>(
      (resolve) => {
        const book = new FlipBook(container, { peelCorner: false });
        book.on('ready', (payload) => {
          book.turnTo(2);
          expect(book.getPage()).toBe(1);
          book.turnTo(3);
          expect(book.getPage()).toBe(3);
          book.destroy();
          resolve(payload);
        });
      }
    );

    expect(readyPayload.page).toBe(0);
    expect(readyPayload.pageCount).toBe(6);
  });

  it('validates FlipState and FlipOrientation runtime guards', async () => {
    const { isFlipState, isFlipOrientation } = await import('../src/index');
    expect(isFlipState('read')).toBe(true);
    expect(isFlipState('flipping')).toBe(true);
    expect(isFlipState('user_fold')).toBe(true);
    expect(isFlipState('fold_corner')).toBe(true);
    expect(isFlipState('invalid')).toBe(false);
    expect(isFlipState(123)).toBe(false);

    expect(isFlipOrientation('portrait')).toBe(true);
    expect(isFlipOrientation('landscape')).toBe(true);
    expect(isFlipOrientation('square')).toBe(false);
    expect(isFlipOrientation(null)).toBe(false);
  });

  it('computes contain-fit sizing and aspect-aware portrait mode across viewports', async () => {
    const { computeContainerFit, DEFAULT_FLIP_BOOK_OPTIONS } = await import('../src/index');

    // Widescreen 1920x1080 should exceed old 1100px cap
    const fhd = computeContainerFit(1896, 976, DEFAULT_FLIP_BOOK_OPTIONS);
    expect(fhd.isPortrait).toBe(false);
    expect(fhd.width).toBeGreaterThan(1100);
    expect(fhd.height).toBeLessThanOrEqual(976);

    // 1366x768, 1280x720, 1024x768, 844x390 must not clip vertically
    for (const [w, h] of [
      [1342, 664],
      [1256, 616],
      [1000, 664],
      [824, 334],
    ]) {
      const fit = computeContainerFit(w, h, DEFAULT_FLIP_BOOK_OPTIONS);
      expect(fit.width).toBeLessThanOrEqual(w);
      expect(fit.height).toBeLessThanOrEqual(h);
    }

    // Portrait tablet 768x1024 switches to single-page portrait mode
    const tablet = computeContainerFit(744, 920, DEFAULT_FLIP_BOOK_OPTIONS);
    expect(tablet.isPortrait).toBe(true);
    expect(tablet.width).toBeLessThanOrEqual(744);
    expect(tablet.height).toBeLessThanOrEqual(920);
  });

  it('preserves flip animation by default under prefers-reduced-motion and opts in via respectReducedMotion', async () => {
    reducedMotionMock = true;
    const { FlipBook } = await import('../src/index');

    // Default: keep flip animation enabled even when OS requests reduced motion
    const defaultContainer = createPagesContainer(4);
    const defaultBook = new FlipBook(defaultContainer, { flippingTime: 750, peelCorner: true });
    const rawDefault = defaultBook.getRawPageFlip() as unknown as {
      getSettings(): { flippingTime: number };
    };
    expect(rawDefault.getSettings().flippingTime).toBe(750);
    expect(defaultContainer.classList.contains('ol-root--reduced-motion')).toBe(false);
    defaultBook.destroy();

    // Opt-in: respectReducedMotion=true disables transitions and shortens flip duration
    const reducedContainer = createPagesContainer(4);
    const reducedBook = new FlipBook(reducedContainer, {
      flippingTime: 750,
      peelCorner: true,
      respectReducedMotion: true,
    });
    const rawReduced = reducedBook.getRawPageFlip() as unknown as {
      getSettings(): { flippingTime: number };
    };
    expect(rawReduced.getSettings().flippingTime).toBe(1);
    expect(reducedContainer.classList.contains('ol-root--reduced-motion')).toBe(true);
    const host = reducedContainer.querySelector('.ol-host') as HTMLElement;
    reducedBook.turnTo(1);
    expect(host.style.transition).toBe('none');
    reducedBook.destroy();
    expect(reducedContainer.classList.contains('ol-root--reduced-motion')).toBe(false);
  });

  it('restores original HTML pages when updatePages() switches to image mode', async () => {
    const { FlipBook } = await import('../src/index');
    const container = createPagesContainer(4);
    const originalPages = Array.from(container.children);

    const book = new FlipBook(container, { peelCorner: false });
    book.updatePages(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg']);

    expect(book.getPageCount()).toBe(4);
    for (const el of originalPages) {
      expect(container.contains(el)).toBe(true);
    }

    book.destroy();
  });

  it('ignores non-finite page indices and keeps single-page books centered', async () => {
    const { FlipBook } = await import('../src/index');
    const container = createPagesContainer(4);
    const book = new FlipBook(container, { peelCorner: false });

    book.turnTo(1);
    expect(book.getPage()).toBe(1);
    expect(() => book.flip(NaN)).not.toThrow();
    expect(() => book.turnTo(NaN)).not.toThrow();
    expect(() => book.turnTo(Infinity)).not.toThrow();
    expect(book.getPage()).toBe(1);
    book.destroy();

    const single = createPagesContainer(1);
    const singleBook = new FlipBook(single, {
      autoCenter: true,
      showCover: true,
      peelCorner: false,
    });
    const host = single.querySelector('.ol-host') as HTMLElement;
    expect(host.style.transform).not.toContain('-');
    singleBook.destroy();
  });

  it('ignores keyboard shortcuts with modifier keys or inside contentEditable', async () => {
    const { FlipBook } = await import('../src/index');
    const container = createPagesContainer(4);
    const book = new FlipBook(container, { keyboard: true, peelCorner: false });

    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    document.body.appendChild(editable);

    const modEvt = new dom.window.KeyboardEvent('keydown', {
      key: 'ArrowRight',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(modEvt);
    expect(modEvt.defaultPrevented).toBe(false);

    const editEvt = new dom.window.KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    });
    editable.dispatchEvent(editEvt);
    expect(editEvt.defaultPrevented).toBe(false);

    book.destroy();
  });
});

describe('Vue 3 Adapter (openleaf/vue)', () => {
  it('mounts with slot pages, exposes methods, and unmounts cleanly', async () => {
    const { createApp, h, ref } = await import('vue');
    const { FlipBook: VueFlipBook } = await import('../src/vue');

    const root = document.createElement('div');
    document.body.appendChild(root);

    const bookRef = ref<VueFlipBookExposed | null>(null);
    const app = createApp({
      render() {
        return h(
          VueFlipBook,
          { ref: bookRef, peelCorner: false },
          {
            default: () => [
              h('div', { className: 'page' }, 'Cover'),
              h('div', { className: 'page' }, 'Page 2'),
              h('div', { className: 'page' }, 'Page 3'),
              h('div', { className: 'page' }, 'Back'),
            ],
          }
        );
      },
    });

    app.mount(root);
    expect(bookRef.value).not.toBeNull();
    expect(bookRef.value!.getInstance()!.getPageCount()).toBe(4);
    expect(() => app.unmount()).not.toThrow();
  });
});

describe('React Adapter (openleaf/react)', () => {
  it('mounts and unmounts cleanly under React.StrictMode without removeChild errors', async () => {
    const React = await import('react');
    const { createRoot } = await import('react-dom/client');
    const { FlipBook: ReactFlipBook } = await import('../src/react');

    const rootEl = document.createElement('div');
    document.body.appendChild(rootEl);

    const refObj = React.createRef<ReactFlipBookRef>();
    const root = createRoot(rootEl);

    React.act(() => {
      root.render(
        React.createElement(
          React.StrictMode,
          null,
          React.createElement(
            ReactFlipBook,
            { ref: refObj, peelCorner: false },
            React.createElement('div', { className: 'page' }, 'Cover'),
            React.createElement('div', { className: 'page' }, 'P2'),
            React.createElement('div', { className: 'page' }, 'P3'),
            React.createElement('div', { className: 'page' }, 'Back')
          )
        )
      );
    });

    expect(refObj.current).not.toBeNull();
    expect(refObj.current!.getInstance()!.getPageCount()).toBe(4);

    expect(() => {
      React.act(() => {
        root.unmount();
      });
    }).not.toThrow();
  });
});

describe('Web Component Adapter (openleaf/element)', () => {
  it('registers <open-leaf>, reacts to observedAttributes, and ignores empty numeric attrs', async () => {
    const { defineFlipBookElement } = await import('../src/element');
    defineFlipBookElement('open-leaf');

    const el = document.createElement('open-leaf') as OpenLeafElement;
    el.setAttribute('width', '');
    el.setAttribute('height', '   ');
    el.setAttribute('peel-corner', 'false');
    el.setAttribute('images', '["1.jpg","2.jpg","3.jpg","4.jpg"]');
    document.body.appendChild(el);

    const inst = el.getInstance()!;
    expect(inst.getPageCount()).toBe(4);
    expect(inst.getRawPageFlip()!.getBoundsRect().pageWidth).toBeGreaterThan(0);

    // Dynamic images attribute update calls updatePages() without tearing down instance
    el.setAttribute('images', '["a.jpg","b.jpg","c.jpg","d.jpg","e.jpg","f.jpg"]');
    expect(el.getInstance()).toBe(inst);
    expect(el.getInstance()!.getPageCount()).toBe(6);

    el.remove();
    expect(el.getInstance()).toBeNull();
  });
});

describe('Turn.js Flip Sensitivity & Cover UX', () => {
  it('commits flip when dragged past flipThreshold or within clickTolerance jitter', async () => {
    const { shouldCommitFlip } = await import('../src/core/sensitivity');

    const opts = { flipThreshold: 0.3, clickTolerance: 12, disableFlipByClick: false };
    // Dragged 32% of 500px page (x = 340 <= 350) -> commit
    expect(shouldCommitFlip({ x: 340, y: 300 }, 500, opts)).toBe(true);
    // Shaky click (8px jitter from outer edge x=500 -> x=492) -> commit
    expect(shouldCommitFlip({ x: 492, y: 300 }, 500, opts)).toBe(true);
    // Deliberate partial peek (16% dragged, x=420) -> cancel
    expect(shouldCommitFlip({ x: 420, y: 300 }, 500, opts)).toBe(false);
    // When disableFlipByClick is true, 8px jitter should NOT commit
    expect(
      shouldCommitFlip({ x: 492, y: 300 }, 500, { ...opts, disableFlipByClick: true })
    ).toBe(false);
  });

  it('supports peel() on both cover (page 0) and first spread (page 1)', async () => {
    const { FlipBook } = await import('../src/index');
    const host = createPagesContainer(6);
    const book = new FlipBook(host, {
      showCover: true,
      peelCorner: false,
      flipThreshold: 0.28,
      clickTolerance: 14,
    });

    const raw = book.getRawPageFlip()!;
    const ctrl = raw.getFlipController();
    let peelCalls = 0;
    ctrl.showCorner = () => {
      peelCalls++;
    };

    // Cover page 0
    book.peel();
    expect(peelCalls).toBe(1);

    // First opened spread page 1
    book.turnTo(1);
    book.peel();
    expect(peelCalls).toBe(2);

    // Inner spread page 3 should not peel
    book.turnTo(3);
    book.peel();
    expect(peelCalls).toBe(2);

    book.destroy();
  });

  it('supports bookShell overlay, zoom API, and Turn.js view/navigation helpers', async () => {
    const { FlipBook } = await import('../src/index');
    const host = createPagesContainer(8);
    const book = new FlipBook(host, {
      showCover: true,
      softCover: false,
      bookShell: true,
      maxZoom: 1.5,
      peelCorner: false,
    });

    const shell = host.querySelector('.ol-shell');
    expect(shell).not.toBeNull();
    expect(shell!.classList.contains('ol-shell--open')).toBe(false);
    expect(book.getView()).toEqual([0]);
    expect(book.hasPrev()).toBe(false);
    expect(book.hasNext()).toBe(true);

    // Open to spread [1, 2] -> shell opens & view updates
    book.turnTo(1);
    expect(shell!.classList.contains('ol-shell--open')).toBe(true);
    expect(book.getView()).toEqual([1, 2]);
    expect(book.hasPrev()).toBe(true);
    expect(book.hasNext()).toBe(true);

    // Zoom API
    expect(book.getZoom()).toBe(1);
    book.zoomIn();
    expect(book.getZoom()).toBe(1.5);
    expect(host.style.transform).toBe('scale(1.5)');
    book.toggleZoom();
    expect(book.getZoom()).toBe(1);
    expect(host.style.transform).toBe('');

    // Destroy cleans up shell & zoom transform
    book.destroy();
    expect(host.querySelector('.ol-shell')).toBeNull();
  });
});

import { PageFlip } from 'page-flip/dist/js/page-flip.module.js';
import { DEFAULT_FLIP_BOOK_OPTIONS, type ResolvedFlipBookOptions } from '../defaults';
import type {
  FlipBookController,
  FlipBookEventMap,
  FlipBookEventName,
  FlipBookListener,
  FlipBookOptions,
  FlipCorner,
  FlipOrientation,
  FlipState,
  RawPageFlip,
} from '../types';
import { applySoftCover } from './softCover';

export { DEFAULT_FLIP_BOOK_OPTIONS } from '../defaults';

interface SavedPageRecord {
  el: HTMLElement;
  parent: Node | null;
  nextSibling: Node | null;
  className: string;
  cssText: string;
}

type ListenerMap = {
  [K in FlipBookEventName]?: Set<FlipBookListener<K>>;
};

export interface ContainerFitResult {
  width: number;
  height: number;
  isPortrait: boolean;
}

const VALID_STATES = new Set<FlipState>([
  'user_fold',
  'fold_corner',
  'flipping',
  'read',
]);

const VALID_ORIENTATIONS = new Set<FlipOrientation>(['portrait', 'landscape']);

export function isFlipState(value: unknown): value is FlipState {
  return typeof value === 'string' && VALID_STATES.has(value as FlipState);
}

export function isFlipOrientation(value: unknown): value is FlipOrientation {
  return (
    typeof value === 'string' && VALID_ORIENTATIONS.has(value as FlipOrientation)
  );
}

/**
 * Compute contain-fit total book dimensions for a given container box.
 * Switches to single-page portrait when container aspect < 1.0 or width < 768.
 */
export function computeContainerFit(
  containerWidth: number,
  containerHeight: number,
  options: Pick<
    ResolvedFlipBookOptions,
    'width' | 'height' | 'minWidth' | 'maxWidth' | 'minHeight' | 'maxHeight' | 'usePortrait'
  >
): ContainerFitResult {
  const safeW = Math.max(1, containerWidth);
  const safeH = Math.max(1, containerHeight);
  const pageAspect = options.width / Math.max(1, options.height);
  const isPortrait =
    options.usePortrait && (safeW / safeH < 1.0 || safeW < 768);

  const pagesWide = isPortrait ? 1 : 2;
  const maxBookW = options.maxWidth * pagesWide;
  const maxBookH = options.maxHeight;
  const minBookW = options.minWidth * pagesWide;
  const minBookH = options.minHeight;

  const availW = Math.min(safeW, maxBookW);
  const availH = Math.min(safeH, maxBookH);

  const spreadAspect = pageAspect * pagesWide;
  let bookW: number;
  let bookH: number;
  if (availW / availH > spreadAspect) {
    bookH = availH;
    bookW = bookH * spreadAspect;
  } else {
    bookW = availW;
    bookH = bookW / spreadAspect;
  }

  bookW = Math.max(Math.min(minBookW, safeW), Math.min(bookW, safeW));
  bookH = Math.max(Math.min(minBookH, safeH), Math.min(bookH, safeH));

  return {
    width: Math.round(bookW),
    height: Math.round(bookH),
    isPortrait,
  };
}

function resolveContainer(target: HTMLElement | string): HTMLElement {
  if (typeof target === 'string') {
    const el = document.querySelector<HTMLElement>(target);
    if (!el) throw new Error(`[OpenLeaf] Container not found: ${target}`);
    return el;
  }
  if (!target) throw new Error('[OpenLeaf] Container element is required');
  return target;
}

function createImagePages(
  urls: string[],
  width: number,
  height: number
): HTMLElement[] {
  return urls.map((src, idx) => {
    const page = document.createElement('div');
    page.className = 'ol-page';
    const img = document.createElement('img');
    img.className = 'ol-page-img';
    img.src = src;
    img.alt = `Page ${idx + 1}`;
    img.width = width;
    img.height = height;
    img.decoding = 'async';
    img.loading = idx <= 2 ? 'eager' : 'lazy';
    img.draggable = false;
    page.appendChild(img);
    return page;
  });
}

function parseHashPage(): number | null {
  if (typeof window === 'undefined') return null;
  const m = /#page\/(\d+)/.exec(window.location.hash);
  if (!m) return null;
  const num = parseInt(m[1], 10);
  return Number.isFinite(num) && num >= 1 ? num - 1 : null;
}

function isStringArray(pages: unknown): pages is string[] {
  return Array.isArray(pages) && pages.every((p): p is string => typeof p === 'string');
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export class FlipBook implements FlipBookController {
  private readonly container: HTMLElement;
  private readonly host: HTMLElement;
  private readonly options: ResolvedFlipBookOptions;
  private readonly abortController = new AbortController();
  private pageFlip: RawPageFlip | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private listeners: ListenerMap = {};
  private savedPages: SavedPageRecord[] = [];
  private isImageMode = false;
  private state: FlipState = 'read';
  private destroyed = false;
  private peelTimer: ReturnType<typeof setTimeout> | null = null;
  private wheelTimer: ReturnType<typeof setTimeout> | null = null;
  private wheelLocked = false;
  private resizeRaf: number | null = null;
  private lastOffset: number | null = null;
  private lastTransition: string | null = null;
  private reducedMotion = false;

  constructor(container: HTMLElement | string, options: FlipBookOptions = {}) {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      throw new Error('[OpenLeaf] FlipBook can only be initialized in a browser environment');
    }

    this.container = resolveContainer(container);
    this.options = { ...DEFAULT_FLIP_BOOK_OPTIONS, ...options };
    this.reducedMotion = prefersReducedMotion();

    this.container.classList.add('ol-root');
    if (this.options.fadeIn) {
      this.container.classList.add('ol-root--fade');
    }

    // 独立内部宿主节点：防止 page-flip.destroy() 误删用户的容器元素
    this.host = document.createElement('div');
    this.host.className = 'ol-host';

    const pageElements = this.collectInitialPages();
    this.container.appendChild(this.host);
    this.applyContainerFit();

    const pf = new PageFlip(this.host, {
      width: this.options.width,
      height: this.options.height,
      size: this.options.size,
      minWidth: this.options.minWidth,
      maxWidth: this.options.maxWidth,
      minHeight: this.options.minHeight,
      maxHeight: this.options.maxHeight,
      showCover: this.options.showCover,
      drawShadow: this.options.drawShadow,
      maxShadowOpacity: this.options.maxShadowOpacity,
      flippingTime: this.reducedMotion ? 1 : this.options.flippingTime,
      usePortrait: this.options.usePortrait,
      useMouseEvents: this.options.useMouseEvents,
      showPageCorners: this.options.showPageCorners,
      disableFlipByClick: this.options.disableFlipByClick,
      clickEventForward: this.options.clickEventForward,
      mobileScrollSupport: this.options.mobileScrollSupport,
    });

    this.pageFlip = pf;
    if (pageElements.length > 0) {
      pf.loadFromHTML(pageElements);
      if (this.options.softCover) {
        applySoftCover(pf);
      }
    }

    this.bindPageFlipEvents(pf);
    this.bindExternalInteractions();
  }

  private collectInitialPages(): HTMLElement[] {
    if (Array.isArray(this.options.images)) {
      this.isImageMode = true;
      return createImagePages(
        this.options.images,
        this.options.width,
        this.options.height
      );
    }

    this.isImageMode = false;
    const found = Array.from(
      this.container.querySelectorAll<HTMLElement>(this.options.pageSelector)
    ).filter((el) => el !== this.host);

    this.savedPages = found.map((el) => ({
      el,
      parent: el.parentNode,
      nextSibling: el.nextSibling,
      className: el.className,
      cssText: el.style.cssText,
    }));

    return found;
  }

  private applyContainerFit(): void {
    if (!this.options.fitToContainer || this.destroyed) return;
    const rectW = this.container.clientWidth || this.container.offsetWidth;
    const rectH = this.container.clientHeight || this.container.offsetHeight;
    if (rectW <= 0 || rectH <= 0) return;

    const fit = computeContainerFit(rectW, rectH, this.options);
    this.host.style.maxWidth = `${fit.width}px`;
    this.host.style.maxHeight = `${fit.height}px`;
  }

  private getCenterOffset(index: number): number {
    if (!this.options.autoCenter || !this.options.showCover || !this.pageFlip) {
      return 0;
    }
    if (this.getOrientation() !== 'landscape') return 0;

    const bounds = this.pageFlip.getBoundsRect();
    const half = (bounds?.pageWidth || 0) / 2;
    const total = this.getPageCount();
    if (total <= 1 || half <= 0) return 0;

    if (index === 0) return -half;
    if (index === total - 1 && total % 2 === 0) return half;
    return 0;
  }

  private setCenter(index: number, animate: boolean): void {
    if (!this.options.autoCenter || this.destroyed) return;
    const offset = this.getCenterOffset(index);
    const shouldAnimate = animate && !this.reducedMotion;
    const ms = this.options.flippingTime;
    const transition = shouldAnimate ? `transform ${ms}ms ease` : 'none';

    if (this.lastTransition !== transition) {
      this.host.style.transition = transition;
      this.lastTransition = transition;
    }
    if (this.lastOffset !== offset) {
      this.host.style.transform = `translateX(${offset}px)`;
      this.lastOffset = offset;
    }
  }

  private clearPeelTimer(): void {
    if (this.peelTimer !== null) {
      clearTimeout(this.peelTimer);
      this.peelTimer = null;
    }
  }

  private schedulePeel(delay = this.options.peelDelay): void {
    this.clearPeelTimer();
    if (!this.options.peelCorner || this.reducedMotion || this.destroyed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    this.peelTimer = setTimeout(() => {
      this.peelTimer = null;
      this.peel();
    }, delay);
  }

  private bindPageFlipEvents(pf: RawPageFlip): void {
    pf.on('init', () => {
      if (this.destroyed) return;
      const total = this.getPageCount();
      let initial = this.options.startPage;
      if (initial === undefined && this.options.hashSync) {
        const fromHash = parseHashPage();
        if (fromHash !== null) initial = fromHash;
      }
      if (initial !== undefined && Number.isFinite(initial) && total > 0) {
        const clamped = Math.max(0, Math.min(total - 1, initial));
        if (clamped !== pf.getCurrentPageIndex()) {
          pf.turnToPage(clamped);
        }
      }

      const idx = this.getPage();
      this.setCenter(idx, false);
      this.syncHash(idx);
      if (this.options.fadeIn) {
        this.container.classList.add('ol-root--ready');
      }
      if (idx === 0) {
        this.schedulePeel(this.options.peelDelay);
      }

      this.emit('ready', {
        page: idx,
        pageCount: total,
        orientation: this.getOrientation(),
      });
    });

    pf.on('changeState', (e) => {
      if (this.destroyed || !isFlipState(e.data)) return;
      const nextState = e.data;
      this.state = nextState;
      this.emit('changeState', { state: nextState });

      if (nextState === 'flipping' || nextState === 'user_fold') {
        this.host.classList.add('ol-host--animating');
        this.clearPeelTimer();
        const calc = pf.getFlipController()?.calc;
        if (calc) {
          const cur = this.getPage();
          const forward = calc.getDirection() === 0;
          const total = this.getPageCount();
          let target: number;
          if (this.getOrientation() !== 'landscape') {
            target = cur + (forward ? 1 : -1);
          } else if (forward) {
            target = cur === 0 && this.options.showCover ? 1 : cur + 2;
          } else {
            target = cur <= 2 && this.options.showCover ? 0 : cur - 2;
          }
          target = Math.max(0, Math.min(total - 1, target));
          this.setCenter(target, true);
        }
      } else if (nextState === 'read') {
        this.host.classList.remove('ol-host--animating');
        // 拖拽取消弹回原页时恢复对应居中位置
        this.setCenter(this.getPage(), true);
      }
    });

    pf.on('flip', (e) => {
      if (this.destroyed) return;
      const page = Number(e.data) || 0;
      this.setCenter(page, true);
      this.syncHash(page);
      if (page === 0) {
        this.schedulePeel(300);
      } else {
        this.clearPeelTimer();
      }
      this.emit('flip', { page, pageCount: this.getPageCount() });
    });

    pf.on('changeOrientation', (e) => {
      if (this.destroyed || !isFlipOrientation(e.data)) return;
      const orientation = e.data;
      this.scheduleResizeCenter();
      this.emit('changeOrientation', { orientation });
    });
  }

  private scheduleResizeCenter(): void {
    if (this.resizeRaf !== null) cancelAnimationFrame(this.resizeRaf);
    this.resizeRaf = requestAnimationFrame(() => {
      this.resizeRaf = null;
      if (this.destroyed) return;
      this.applyContainerFit();
      this.pageFlip?.update();
      this.setCenter(this.getPage(), false);
    });
  }

  private syncHash(page: number): void {
    if (!this.options.hashSync || typeof window === 'undefined') return;
    const nextHash = `#page/${page + 1}`;
    if (window.location.hash !== nextHash && window.history?.replaceState) {
      window.history.replaceState(null, '', nextHash);
    }
  }

  private bindExternalInteractions(): void {
    const { signal } = this.abortController;

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.scheduleResizeCenter());
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', () => this.scheduleResizeCenter(), { signal });
    }

    if (typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onMotionChange = (e: MediaQueryListEvent) => {
        this.reducedMotion = e.matches;
        if (this.reducedMotion) this.clearPeelTimer();
      };
      mq.addEventListener?.('change', onMotionChange, { signal });
    }

    if (this.options.keyboard) {
      document.addEventListener(
        'keydown',
        (e: KeyboardEvent) => {
          if (e.metaKey || e.ctrlKey || e.altKey) return;
          const targetEl = e.target as HTMLElement | null;
          const tag = targetEl?.tagName;
          if (
            tag === 'INPUT' ||
            tag === 'TEXTAREA' ||
            tag === 'SELECT' ||
            targetEl?.isContentEditable
          ) {
            return;
          }
          if (e.key === 'ArrowRight' || e.key === 'PageDown') {
            e.preventDefault();
            this.next();
          } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
            e.preventDefault();
            this.prev();
          } else if (e.key === 'Home') {
            e.preventDefault();
            this.first();
          } else if (e.key === 'End') {
            e.preventDefault();
            this.last();
          }
        },
        { signal }
      );
    }

    if (this.options.wheel) {
      const target = this.options.wheelTarget ?? this.container;
      target.addEventListener(
        'wheel',
        (e: WheelEvent) => {
          if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
          if (Math.abs(e.deltaY) < 4) return;
          e.preventDefault();
          if (this.wheelLocked) return;
          const cur = this.getPage();
          const total = this.getPageCount();
          if (e.deltaY > 0 && cur >= total - 1) return;
          if (e.deltaY < 0 && cur <= 0) return;
          this.wheelLocked = true;
          if (e.deltaY > 0) this.next();
          else this.prev();
          this.wheelTimer = setTimeout(() => {
            this.wheelLocked = false;
            this.wheelTimer = null;
          }, this.options.wheelThrottle);
        },
        { passive: false, signal }
      );
    }

    if (this.options.hashSync) {
      window.addEventListener(
        'hashchange',
        () => {
          const page = parseHashPage();
          if (page !== null && page !== this.getPage()) {
            this.flip(page);
          }
        },
        { signal }
      );
    }
  }

  /* ---------------- 公共方法 ---------------- */

  /** 下一页（默认从右下角卷起） */
  public next(corner: FlipCorner = 'bottom'): void {
    if (this.destroyed || !this.pageFlip) return;
    if (this.getPage() >= this.getPageCount() - 1) return;
    this.clearPeelTimer();
    this.pageFlip.flipNext(corner);
  }

  /** 上一页（默认从左下角卷起） */
  public prev(corner: FlipCorner = 'bottom'): void {
    if (this.destroyed || !this.pageFlip) return;
    if (this.getPage() <= 0) return;
    this.clearPeelTimer();
    this.pageFlip.flipPrev(corner);
  }

  /** 带翻页动画跳转到指定页（0-based） */
  public flip(pageIndex: number, corner: FlipCorner = 'bottom'): void {
    if (this.destroyed || !this.pageFlip || !Number.isFinite(pageIndex)) return;
    const total = this.getPageCount();
    if (total <= 0) return;
    const target = Math.max(0, Math.min(total - 1, pageIndex));
    if (target === this.getPage()) return;
    this.clearPeelTimer();
    this.pageFlip.flip(target, corner);
  }

  /** 无动画直接切换到指定页（0-based） */
  public turnTo(pageIndex: number): void {
    if (this.destroyed || !this.pageFlip || !Number.isFinite(pageIndex)) return;
    const total = this.getPageCount();
    if (total <= 0) return;
    const target = Math.max(0, Math.min(total - 1, pageIndex));
    this.clearPeelTimer();
    this.pageFlip.turnToPage(target);
    this.setCenter(target, false);
    this.syncHash(target);
  }

  public first(corner: FlipCorner = 'bottom'): void {
    this.flip(0, corner);
  }

  public last(corner: FlipCorner = 'bottom'): void {
    this.flip(Math.max(0, this.getPageCount() - 1), corner);
  }

  /** 在封面时主动触发一次右下角卷角提示 */
  public peel(): void {
    if (this.destroyed || !this.pageFlip || this.reducedMotion) return;
    if (this.getPage() !== 0 || this.state !== 'read') return;
    const bounds = this.pageFlip.getBoundsRect();
    if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;
    this.pageFlip.getFlipController()?.showCorner({
      x: bounds.left + bounds.width - 4,
      y: bounds.top + bounds.height - 4,
    });
  }

  /** 动态更新页面（传入新图片 URL 列表或新的 HTMLElement 列表） */
  public updatePages(pages: string[] | HTMLElement[] | NodeListOf<HTMLElement>): void {
    if (this.destroyed || !this.pageFlip) return;
    let elements: HTMLElement[];

    if (isStringArray(pages)) {
      if (pages.length === 0) return;
      if (!this.isImageMode && this.savedPages.length > 0) {
        this.restoreSavedPages();
      }
      this.isImageMode = true;
      elements = createImagePages(pages, this.options.width, this.options.height);
    } else {
      if (!this.isImageMode && this.savedPages.length > 0) {
        this.restoreSavedPages();
      }
      this.isImageMode = false;
      elements = Array.from(pages);
      if (elements.length === 0) return;
    }

    this.pageFlip.updateFromHtml(elements);
    if (this.options.softCover) {
      applySoftCover(this.pageFlip);
    }
    this.lastOffset = null;
    this.setCenter(this.getPage(), false);
  }

  public update(): void {
    if (this.destroyed || !this.pageFlip) return;
    this.applyContainerFit();
    this.pageFlip.update();
    this.scheduleResizeCenter();
  }

  public getPage(): number {
    if (!this.pageFlip) return 0;
    try {
      return this.pageFlip.getCurrentPageIndex();
    } catch {
      return 0;
    }
  }

  public getPageCount(): number {
    if (!this.pageFlip) return 0;
    try {
      return this.pageFlip.getPageCount();
    } catch {
      return 0;
    }
  }

  public getOrientation(): FlipOrientation {
    if (!this.pageFlip) return 'landscape';
    try {
      return this.pageFlip.getOrientation();
    } catch {
      return 'landscape';
    }
  }

  public getState(): FlipState {
    return this.state;
  }

  public isDestroyed(): boolean {
    return this.destroyed;
  }

  public getRawPageFlip(): RawPageFlip | null {
    return this.pageFlip;
  }

  public on<K extends FlipBookEventName>(
    event: K,
    listener: FlipBookListener<K>
  ): () => void {
    let set = this.listeners[event] as Set<FlipBookListener<K>> | undefined;
    if (!set) {
      set = new Set<FlipBookListener<K>>();
      (this.listeners as Record<FlipBookEventName, Set<FlipBookListener<K>> | undefined>)[
        event
      ] = set;
    }
    set.add(listener);
    return () => this.off(event, listener);
  }

  public off<K extends FlipBookEventName>(
    event: K,
    listener: FlipBookListener<K>
  ): void {
    const set = this.listeners[event] as Set<FlipBookListener<K>> | undefined;
    set?.delete(listener);
  }

  private emit<K extends FlipBookEventName>(
    event: K,
    payload: FlipBookEventMap[K]
  ): void {
    const set = this.listeners[event] as Set<FlipBookListener<K>> | undefined;
    if (!set) return;
    for (const fn of [...set]) {
      fn(payload);
    }
  }

  /** 安全销毁：清理所有监听器/定时器，不删除用户容器，并还原框架托管的子节点 */
  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;

    this.clearPeelTimer();
    if (this.wheelTimer !== null) {
      clearTimeout(this.wheelTimer);
      this.wheelTimer = null;
    }
    if (this.resizeRaf !== null) {
      cancelAnimationFrame(this.resizeRaf);
      this.resizeRaf = null;
    }

    this.abortController.abort();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.listeners = {};

    if (this.pageFlip) {
      try {
        this.pageFlip.destroy();
      } catch {
        // 忽略底层在部分未完成挂载状态下的异常
      }
      this.pageFlip = null;
    }

    if (this.host.parentNode) {
      this.host.parentNode.removeChild(this.host);
    }

    // 还原原始 HTML 页面节点回父容器，避免 Vue/React 卸载时触发 removeChild 报错
    if (!this.isImageMode && this.savedPages.length > 0) {
      this.restoreSavedPages();
    }

    this.container.classList.remove('ol-root', 'ol-root--fade', 'ol-root--ready');
    this.host.classList.remove('ol-host--animating');
  }

  private restoreSavedPages(): void {
    for (const rec of this.savedPages) {
      rec.el.className = rec.className;
      rec.el.style.cssText = rec.cssText;
      if (rec.parent && rec.parent !== this.host) {
        if (rec.nextSibling && rec.nextSibling.parentNode === rec.parent) {
          rec.parent.insertBefore(rec.el, rec.nextSibling);
        } else {
          rec.parent.appendChild(rec.el);
        }
      }
    }
    this.savedPages = [];
  }
}

export function createFlipBook(
  container: HTMLElement | string,
  options?: FlipBookOptions
): FlipBook {
  return new FlipBook(container, options);
}

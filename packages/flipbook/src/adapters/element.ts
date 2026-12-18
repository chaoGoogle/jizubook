import { FlipBook } from '../core/FlipBook';
import { bindControllerMethods, DEFAULT_FLIP_BOOK_OPTIONS } from '../defaults';
import type {
  FlipBookController,
  FlipBookOptions,
  FlipCorner,
  FlipSizeMode,
} from '../types';

function readBoolAttr(el: HTMLElement, name: string, fallback: boolean): boolean {
  if (!el.hasAttribute(name)) return fallback;
  const val = el.getAttribute(name);
  if (val === 'false' || val === '0') return false;
  return true;
}

function readNumAttr(el: HTMLElement, name: string, fallback: number): number {
  const val = el.getAttribute(name);
  if (val === null || val.trim() === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function readSizeAttr(el: HTMLElement, fallback: FlipSizeMode): FlipSizeMode {
  const val = el.getAttribute('size');
  return val === 'fixed' || val === 'stretch' ? val : fallback;
}

function parseImagesAttr(raw: string | null): string[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    // Fallback to comma-separated URLs
  }
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : undefined;
}

const STRUCTURAL_ATTRS = new Set([
  'width',
  'height',
  'size',
  'min-width',
  'max-width',
  'min-height',
  'max-height',
  'use-portrait',
  'fit-to-container',
  'flipping-time',
  'flip-threshold',
  'click-tolerance',
  'swipe-distance',
  'show-cover',
  'soft-cover',
  'auto-center',
  'peel-corner',
  'keyboard',
  'wheel',
  'hash-sync',
  'fade-in',
  'respect-reduced-motion',
  'book-shell',
  'max-zoom',
]);

/**
 * Web Component：<open-leaf>
 * 可直接在原生 HTML、Svelte、Angular、Astro、Solid 等任意框架中使用。
 */
export class OpenLeafElement
  extends (typeof HTMLElement !== 'undefined'
    ? HTMLElement
    : (class {} as typeof HTMLElement))
  implements FlipBookController
{
  static readonly observedAttributes = ['images', ...STRUCTURAL_ATTRS];

  private book: FlipBook | null = null;
  private readonly controller: FlipBookController;

  constructor() {
    super();
    this.controller = bindControllerMethods(() => this.book);
  }

  private readOptions(): FlipBookOptions {
    const d = DEFAULT_FLIP_BOOK_OPTIONS;
    return {
      width: readNumAttr(this, 'width', d.width),
      height: readNumAttr(this, 'height', d.height),
      size: readSizeAttr(this, d.size),
      minWidth: readNumAttr(this, 'min-width', d.minWidth),
      maxWidth: readNumAttr(this, 'max-width', d.maxWidth),
      minHeight: readNumAttr(this, 'min-height', d.minHeight),
      maxHeight: readNumAttr(this, 'max-height', d.maxHeight),
      usePortrait: readBoolAttr(this, 'use-portrait', d.usePortrait),
      fitToContainer: readBoolAttr(this, 'fit-to-container', d.fitToContainer),
      flippingTime: readNumAttr(this, 'flipping-time', d.flippingTime),
      flipThreshold: readNumAttr(this, 'flip-threshold', d.flipThreshold),
      clickTolerance: readNumAttr(this, 'click-tolerance', d.clickTolerance),
      swipeDistance: readNumAttr(this, 'swipe-distance', d.swipeDistance),
      showCover: readBoolAttr(this, 'show-cover', d.showCover),
      softCover: readBoolAttr(this, 'soft-cover', d.softCover),
      autoCenter: readBoolAttr(this, 'auto-center', d.autoCenter),
      peelCorner: readBoolAttr(this, 'peel-corner', d.peelCorner),
      keyboard: readBoolAttr(this, 'keyboard', d.keyboard),
      wheel: readBoolAttr(this, 'wheel', d.wheel),
      hashSync: readBoolAttr(this, 'hash-sync', d.hashSync),
      fadeIn: readBoolAttr(this, 'fade-in', d.fadeIn),
      respectReducedMotion: readBoolAttr(
        this,
        'respect-reduced-motion',
        d.respectReducedMotion
      ),
      bookShell: readBoolAttr(this, 'book-shell', d.bookShell),
      maxZoom: readNumAttr(this, 'max-zoom', d.maxZoom),
      images: parseImagesAttr(this.getAttribute('images')),
    };
  }

  private mountBook(): FlipBook {
    const book = new FlipBook(this, this.readOptions());
    book.on('ready', (detail) =>
      this.dispatchEvent(new CustomEvent('ready', { detail, bubbles: true }))
    );
    book.on('flip', (detail) =>
      this.dispatchEvent(new CustomEvent('flip', { detail, bubbles: true }))
    );
    book.on('changeState', (detail) =>
      this.dispatchEvent(new CustomEvent('change-state', { detail, bubbles: true }))
    );
    book.on('changeOrientation', (detail) =>
      this.dispatchEvent(
        new CustomEvent('change-orientation', { detail, bubbles: true })
      )
    );
    this.book = book;
    return book;
  }

  connectedCallback(): void {
    if (this.book) return;
    this.mountBook();
  }

  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null
  ): void {
    if (oldValue === newValue || !this.book) return;
    if (name === 'images') {
      const nextImages = parseImagesAttr(newValue);
      if (nextImages) {
        this.book.updatePages(nextImages);
      }
      return;
    }
    if (STRUCTURAL_ATTRS.has(name)) {
      const currentPage = this.book.getPage();
      this.book.destroy();
      this.book = null;
      this.mountBook().turnTo(currentPage);
    }
  }

  disconnectedCallback(): void {
    this.book?.destroy();
    this.book = null;
  }

  public next(corner?: FlipCorner): void {
    this.controller.next(corner);
  }
  public prev(corner?: FlipCorner): void {
    this.controller.prev(corner);
  }
  public flip(page: number, corner?: FlipCorner): void {
    this.controller.flip(page, corner);
  }
  public turnTo(page: number): void {
    this.controller.turnTo(page);
  }
  public first(corner?: FlipCorner): void {
    this.controller.first(corner);
  }
  public last(corner?: FlipCorner): void {
    this.controller.last(corner);
  }
  public peel(): void {
    this.controller.peel();
  }
  public setZoom(scale: number): void {
    this.controller.setZoom(scale);
  }
  public getZoom(): number {
    return this.controller.getZoom();
  }
  public zoomIn(): void {
    this.controller.zoomIn();
  }
  public zoomOut(): void {
    this.controller.zoomOut();
  }
  public toggleZoom(): void {
    this.controller.toggleZoom();
  }
  public getView(): number[] {
    return this.controller.getView();
  }
  public hasNext(): boolean {
    return this.controller.hasNext();
  }
  public hasPrev(): boolean {
    return this.controller.hasPrev();
  }
  public getInstance(): FlipBook | null {
    return this.book;
  }
}

export function defineFlipBookElement(tagName = 'open-leaf'): void {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get(tagName)) {
    customElements.define(tagName, OpenLeafElement);
  }
}

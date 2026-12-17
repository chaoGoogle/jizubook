declare module 'page-flip/dist/js/page-flip.module.js' {
  import type { RawPageFlip } from '../types';

  export class PageFlip implements RawPageFlip {
    constructor(htmlElement: HTMLElement, setting: Record<string, unknown>);
    loadFromHTML(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
    loadFromImages(images: string[]): void;
    updateFromHtml(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
    updateFromImages(images: string[]): void;
    turnToPage(pageNum: number): void;
    turnToNextPage(): void;
    turnToPrevPage(): void;
    flip(pageNum: number, corner?: 'top' | 'bottom'): void;
    flipNext(corner?: 'top' | 'bottom'): void;
    flipPrev(corner?: 'top' | 'bottom'): void;
    getPageCount(): number;
    getCurrentPageIndex(): number;
    getOrientation(): 'portrait' | 'landscape';
    getBoundsRect(): {
      left: number;
      top: number;
      width: number;
      height: number;
      pageWidth: number;
    };
    getPageCollection(): {
      getPageCount(): number;
      getPage(index: number): {
        createdDensity?: 'soft' | 'hard';
        nowDrawingDensity?: 'soft' | 'hard';
        setDensity(density: 'soft' | 'hard'): void;
        setDrawingDensity(density: 'soft' | 'hard'): void;
        getDensity(): 'soft' | 'hard';
        getDrawingDensity(): 'soft' | 'hard';
      };
    };
    getFlipController(): {
      calc: { getDirection(): 0 | 1; getCorner(): 'top' | 'bottom' } | null;
      showCorner(pos: { x: number; y: number }): void;
    };
    update(): void;
    destroy(): void;
    on(
      eventName: 'flip' | 'changeOrientation' | 'changeState' | 'init' | 'update',
      callback: (e: { data: unknown; object: RawPageFlip }) => void
    ): RawPageFlip;
  }
}

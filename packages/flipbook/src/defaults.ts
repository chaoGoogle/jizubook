import type { FlipBookController, FlipBookOptions, FlipCorner } from './types';

export type ResolvedFlipBookOptions = Required<
  Omit<FlipBookOptions, 'images' | 'wheelTarget' | 'startPage'>
> & {
  images: string[] | undefined;
  wheelTarget: HTMLElement | null;
  startPage: number | undefined;
};

/** Single source of truth for default FlipBook configuration. */
export const DEFAULT_FLIP_BOOK_OPTIONS: ResolvedFlipBookOptions = {
  width: 480,
  height: 640,
  size: 'stretch',
  minWidth: 260,
  maxWidth: 960,
  minHeight: 340,
  maxHeight: 1280,
  startPage: undefined,
  showCover: true,
  softCover: true,
  autoCenter: true,
  fitToContainer: true,
  peelCorner: true,
  peelDelay: 600,
  drawShadow: true,
  maxShadowOpacity: 0.5,
  flippingTime: 750,
  flipThreshold: 0.3,
  clickTolerance: 12,
  swipeDistance: 24,
  usePortrait: true,
  useMouseEvents: true,
  showPageCorners: true,
  disableFlipByClick: false,
  clickEventForward: true,
  mobileScrollSupport: false,
  keyboard: false,
  wheel: false,
  wheelThrottle: 400,
  wheelTarget: null,
  hashSync: false,
  fadeIn: true,
  respectReducedMotion: false,
  bookShell: false,
  maxZoom: 1.6,
  images: undefined,
  pageSelector: ':scope > *',
};

/** Shared controller delegation helper for Vue / React / Web Component adapters. */
export function bindControllerMethods(
  getInstance: () => FlipBookController | null
): FlipBookController {
  return {
    next: (corner?: FlipCorner) => getInstance()?.next(corner),
    prev: (corner?: FlipCorner) => getInstance()?.prev(corner),
    flip: (page: number, corner?: FlipCorner) => getInstance()?.flip(page, corner),
    turnTo: (page: number) => getInstance()?.turnTo(page),
    first: (corner?: FlipCorner) => getInstance()?.first(corner),
    last: (corner?: FlipCorner) => getInstance()?.last(corner),
    peel: () => getInstance()?.peel(),
    setZoom: (scale: number) => getInstance()?.setZoom(scale),
    getZoom: () => getInstance()?.getZoom() ?? 1,
    zoomIn: () => getInstance()?.zoomIn(),
    zoomOut: () => getInstance()?.zoomOut(),
    toggleZoom: () => getInstance()?.toggleZoom(),
    getView: () => getInstance()?.getView() ?? [],
    hasNext: () => getInstance()?.hasNext() ?? false,
    hasPrev: () => getInstance()?.hasPrev() ?? false,
  };
}

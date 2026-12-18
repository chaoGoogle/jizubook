export type FlipOrientation = 'portrait' | 'landscape';
export type FlipState = 'user_fold' | 'fold_corner' | 'flipping' | 'read';
export type FlipCorner = 'top' | 'bottom';
export type FlipSizeMode = 'fixed' | 'stretch';

export interface RawPageFlipPage {
  createdDensity?: 'soft' | 'hard';
  nowDrawingDensity?: 'soft' | 'hard';
  setDensity(density: 'soft' | 'hard'): void;
  setDrawingDensity(density: 'soft' | 'hard'): void;
  getDensity(): 'soft' | 'hard';
  getDrawingDensity(): 'soft' | 'hard';
  getElement?(): HTMLElement;
}

export interface RawPageFlipCollection {
  getPageCount(): number;
  getPage(index: number): RawPageFlipPage | undefined;
}

export interface RawPageFlipPoint {
  x: number;
  y: number;
}

export interface RawPageFlipCalc {
  getDirection(): 0 | 1;
  getCorner(): FlipCorner;
  pageWidth?: number;
  pageHeight?: number;
  topIntersectPoint?: RawPageFlipPoint | null;
  sideIntersectPoint?: RawPageFlipPoint | null;
  bottomIntersectPoint?: RawPageFlipPoint | null;
}

export interface RawPageFlipRender {
  orientation?: FlipOrientation;
  direction?: 0 | 1;
  leftPage?: RawPageFlipPage | null;
  rightPage?: RawPageFlipPage | null;
  bottomPage?: RawPageFlipPage | null;
  flippingPage?: RawPageFlipPage | null;
  drawFrame?(): void;
}

export interface RawPageFlipController {
  calc: RawPageFlipCalc | null;
  showCorner(pos: { x: number; y: number }): void;
}

export interface RawPageFlipBounds {
  left: number;
  top: number;
  width: number;
  height: number;
  pageWidth: number;
}

/**
 * Clean public abstraction over the underlying page-flip instance.
 * Prevents leaking ambient module imports into emitted .d.ts files.
 */
export interface RawPageFlip {
  loadFromHTML(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
  loadFromImages(images: string[]): void;
  updateFromHtml(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
  updateFromImages(images: string[]): void;
  turnToPage(pageNum: number): void;
  turnToNextPage(): void;
  turnToPrevPage(): void;
  flip(pageNum: number, corner?: FlipCorner): void;
  flipNext(corner?: FlipCorner): void;
  flipPrev(corner?: FlipCorner): void;
  getPageCount(): number;
  getCurrentPageIndex(): number;
  getOrientation(): FlipOrientation;
  getBoundsRect(): RawPageFlipBounds;
  getPageCollection(): RawPageFlipCollection;
  getFlipController(): RawPageFlipController;
  getRender?(): RawPageFlipRender;
  update(): void;
  destroy(): void;
  on(
    eventName: 'flip' | 'changeOrientation' | 'changeState' | 'init' | 'update',
    callback: (e: { data: unknown; object: RawPageFlip }) => void
  ): RawPageFlip;
}

export interface FlipBookOptions {
  /** 单页基准宽，默认 480 */
  width?: number;
  /** 单页基准高，默认 640 */
  height?: number;
  /** 尺寸模式，默认 'stretch' */
  size?: FlipSizeMode;
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
  /** 初始页码（0-based），默认 0 */
  startPage?: number;
  /** 封面单独显示，默认 true */
  showCover?: boolean;
  /** 封面/封底也使用软页卷曲翻页（修复原库硬纸板整片旋转），默认 true */
  softCover?: boolean;
  /** 合上封面/封底时自动居中，翻开时平滑滑动到双页居中，默认 true */
  autoCenter?: boolean;
  /** 根据容器宽高自动 contain-fit 缩放并避免纵向裁切，默认 true */
  fitToContainer?: boolean;
  /** 停留在封面时右下角自动卷起提示翻页，默认 true */
  peelCorner?: boolean;
  /** 封面卷角延迟（ms），默认 600 */
  peelDelay?: number;
  /** 翻页阴影，默认 true */
  drawShadow?: boolean;
  /** 最大阴影透明度 0~1，默认 0.5 */
  maxShadowOpacity?: number;
  /** 翻页动画时长（ms），默认 750 */
  flippingTime?: number;
  /** 拖拽触发翻页的最小宽度比例（0.05~0.95），默认 0.30（复刻 Turn.js 轻快拖拽手感） */
  flipThreshold?: number;
  /** 点击翻页时的鼠标抖动容差（px），避免轻抖取消翻页，默认 12 */
  clickTolerance?: number;
  /** 触摸滑动触发翻页的距离阈值（px），默认 24 */
  swipeDistance?: number;
  /** 窄屏或竖屏容器自动切换单页模式，默认 true */
  usePortrait?: boolean;
  /** 允许鼠标/触摸事件，默认 true */
  useMouseEvents?: boolean;
  /** 悬停页角时显示折角提示，默认 true */
  showPageCorners?: boolean;
  /** 禁用点击翻页（仅保留拖拽），默认 false */
  disableFlipByClick?: boolean;
  /** 允许页面内部链接/按钮接收点击事件，默认 true */
  clickEventForward?: boolean;
  /** 移动端滑动支持，默认 false */
  mobileScrollSupport?: boolean;
  /** 启用键盘左右键/PageUp/PageDown/Home/End 翻页，默认 false */
  keyboard?: boolean;
  /** 启用鼠标滚轮翻页，默认 false */
  wheel?: boolean;
  /** 滚轮翻页节流间隔（ms），默认 400 */
  wheelThrottle?: number;
  /** 滚轮监听目标元素（默认绑定在容器上） */
  wheelTarget?: HTMLElement | null;
  /** 同步 URL Hash（#page/1），默认 false */
  hashSync?: boolean;
  /** 初始淡入效果，默认 true */
  fadeIn?: boolean;
  /** 是否响应系统 prefers-reduced-motion 减弱动画偏好，默认 false（确保关闭系统动画的设备上翻书核心动画依然正常播放） */
  respectReducedMotion?: boolean;
  /** 启用 Turn.js 风格精装书壳外沿与随页码动态变化的左右书页厚度层，默认 false */
  bookShell?: boolean;
  /** 最大缩放倍率（用于 zoomIn / toggleZoom），默认 1.6 */
  maxZoom?: number;
  /** 直接传入图片 URL 列表生成图片电子书（传入时忽略容器内已有 DOM 页） */
  images?: string[];
  /** 页面元素选择器（HTML 模式下筛选子页面），默认 ':scope > *' */
  pageSelector?: string;
}

export interface FlipBookController {
  next: (corner?: FlipCorner) => void;
  prev: (corner?: FlipCorner) => void;
  flip: (page: number, corner?: FlipCorner) => void;
  turnTo: (page: number) => void;
  first: (corner?: FlipCorner) => void;
  last: (corner?: FlipCorner) => void;
  peel: () => void;
  setZoom: (scale: number) => void;
  getZoom: () => number;
  zoomIn: () => void;
  zoomOut: () => void;
  toggleZoom: () => void;
  getView: () => number[];
  hasNext: () => boolean;
  hasPrev: () => boolean;
}

export interface FlipBookEventMap {
  ready: { page: number; pageCount: number; orientation: FlipOrientation };
  flip: { page: number; pageCount: number };
  changeState: { state: FlipState };
  changeOrientation: { orientation: FlipOrientation };
}

export type FlipBookEventName = keyof FlipBookEventMap;
export type FlipBookListener<K extends FlipBookEventName> = (
  payload: FlipBookEventMap[K]
) => void;

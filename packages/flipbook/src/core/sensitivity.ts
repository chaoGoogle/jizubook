import type { RawPageFlip, RawPageFlipPoint } from '../types';

const PATCHED_SENSITIVITY = Symbol('openleaf.sensitivityPatched');

export interface FlipSensitivityOptions {
  /** 拖拽超过单页宽度的比例即触发翻页（0.05 ~ 0.95），默认 0.30（原 page-flip 需拖过中缝 1.0） */
  flipThreshold: number;
  /** 点击时允许的微小鼠标抖动距离（px），避免轻抖导致点击被误判为拖拽取消，默认 12 */
  clickTolerance: number;
  /** 是否禁用点击翻页 */
  disableFlipByClick: boolean;
}

interface PatchableFlipController {
  state?: string;
  getState?(): string;
  setState?(state: string): void;
  checkState?(...states: string[]): boolean;
  calc: {
    getCorner(): 'top' | 'bottom';
    getPosition?(): RawPageFlipPoint;
    calc?(pos: RawPageFlipPoint): void;
  } | null;
  render?: {
    convertToBook?(pos: RawPageFlipPoint): RawPageFlipPoint;
    startAnimation?(
      frames: Array<() => void>,
      duration: number,
      onAnimateEnd: () => void
    ): void;
    finishAnimation?(): void;
    setBottomPage?(page: unknown): void;
    setFlippingPage?(page: unknown): void;
    clearShadow?(): void;
  };
  getBoundsRect?(): { width: number; pageWidth: number; height: number };
  isPointOnCorners?(pos: RawPageFlipPoint): boolean;
  start?(pos: RawPageFlipPoint): boolean;
  do?(pos: RawPageFlipPoint): void;
  fold?(pos: RawPageFlipPoint): void;
  reset?(): void;
  showCorner?(pos: RawPageFlipPoint): void;
  stopMove?(): void;
  animateFlippingTo?(
    start: RawPageFlipPoint,
    dest: RawPageFlipPoint,
    isTurned: boolean,
    needReset?: boolean
  ): void;
  [PATCHED_SENSITIVITY]?: boolean;
}

/**
 * 判断松手时是否应完成翻页（仅在用户主动拖拽 user_fold 松手时调用）：
 * 1. 已拖过单页宽度的 flipThreshold 比例（calc 坐标系中 x=pageWidth 为外缘，x=0 为书脊）；
 * 2. 若允许点击翻页，且拖拽位移小于 clickTolerance（轻微点击抖动），也视为点击翻页。
 */
export function shouldCommitFlip(
  pos: RawPageFlipPoint,
  pageWidth: number,
  options: FlipSensitivityOptions
): boolean {
  if (pageWidth <= 0) return pos.x <= 0;

  const threshold = Math.max(0.05, Math.min(0.95, options.flipThreshold));
  const commitX = pageWidth * (1 - threshold);
  if (pos.x <= commitX) {
    return true;
  }

  if (!options.disableFlipByClick && options.clickTolerance > 0) {
    const draggedX = Math.abs(pageWidth - pos.x);
    if (draggedX <= options.clickTolerance) {
      return true;
    }
  }

  return false;
}

/**
 * 使用 cubic ease-out 生成平滑的页角缓慢抬起/回落动画帧（复刻 Turn.js 悬停页角缓慢卷起效果）。
 */
function animateCornerSmooth(
  controller: PatchableFlipController,
  start: RawPageFlipPoint,
  dest: RawPageFlipPoint,
  durationMs: number,
  clearOnEnd: boolean
): void {
  const render = controller.render;
  if (!render?.startAnimation || typeof controller.do !== 'function') {
    return;
  }

  const steps = 28;
  const frames: Array<() => void> = [];
  for (let i = 1; i <= steps; i++) {
    const p = i / steps;
    const eased = 1 - Math.pow(1 - p, 3);
    const x = start.x + (dest.x - start.x) * eased;
    const y = start.y + (dest.y - start.y) * eased;
    frames.push(() => {
      if (controller.calc) {
        controller.do!({ x, y });
      }
    });
  }

  render.startAnimation(frames, durationMs, () => {
    if (!clearOnEnd) return;
    const st = typeof controller.getState === 'function' ? controller.getState() : controller.state;
    if (st === 'read') {
      render.setBottomPage?.(null);
      render.setFlippingPage?.(null);
      render.clearShadow?.();
      controller.reset?.();
    }
  });
}

/**
 * 增强 StPageFlip 的拖拽、点击与悬停页角动画：
 * 1. 页角热区对齐 Turn.js cornerSize: 100；
 * 2. 鼠标悬停页角时缓慢平滑抬起（380ms cubic ease-out），移出时缓慢回落（300ms），不抖动、不误翻；
 * 3. 拖拽翻页阈值与点击防抖仅在 user_fold 主动拖拽松手时生效。
 */
export function applyFlipSensitivity(
  pf: RawPageFlip,
  options: FlipSensitivityOptions
): void {
  const controller = pf.getFlipController?.() as PatchableFlipController | undefined;
  if (
    !controller ||
    typeof controller.stopMove !== 'function' ||
    typeof controller.animateFlippingTo !== 'function' ||
    controller[PATCHED_SENSITIVITY]
  ) {
    return;
  }

  const originalStopMove = controller.stopMove.bind(controller);
  const originalFold = controller.fold?.bind(controller);
  controller[PATCHED_SENSITIVITY] = true;

  // 1. 对齐 Turn.js cornerSize: 100（硬壳封面支持外侧边缘与四角，软页支持四个页角）
  if (typeof controller.isPointOnCorners === 'function' && controller.render?.convertToBook) {
    controller.isPointOnCorners = function (globalPos: RawPageFlipPoint): boolean {
      const bounds = this.getBoundsRect ? this.getBoundsRect() : pf.getBoundsRect();
      if (!bounds || bounds.width <= 0 || bounds.height <= 0) return false;
      const cornerSize = Math.min(100, bounds.pageWidth * 0.35, bounds.height * 0.25);
      const p = this.render!.convertToBook!(globalPos);
      if (p.x <= 0 || p.y <= 0 || p.x >= bounds.width || p.y >= bounds.height) {
        return false;
      }

      const curIdx = pf.getCurrentPageIndex();
      const curPage = pf.getPageCollection()?.getPage(curIdx);
      if (curPage && curPage.getDrawingDensity() === 'hard') {
        // 复刻 Turn.js case "hard": 封面/封底外侧边缘与四角均可缓慢抬起
        return p.x < cornerSize || p.x > bounds.width - cornerSize;
      }

      return (
        (p.x < cornerSize || p.x > bounds.width - cornerSize) &&
        (p.y < cornerSize || p.y > bounds.height - cornerSize)
      );
    };
  }

  // 2. 悬停页角缓慢抬起 / 移出缓慢回落（替代原 page-flip 52ms 突兀跳变和跟手抖动）
  if (
    typeof controller.showCorner === 'function' &&
    typeof controller.start === 'function' &&
    typeof controller.setState === 'function' &&
    typeof controller.checkState === 'function'
  ) {
    controller.showCorner = function (globalPos: RawPageFlipPoint) {
      if (!this.checkState!('read', 'fold_corner')) return;
      const bounds = this.getBoundsRect ? this.getBoundsRect() : pf.getBoundsRect();
      if (!bounds || bounds.pageWidth <= 0 || bounds.height <= 0) return;

      const inCorner = this.isPointOnCorners ? this.isPointOnCorners(globalPos) : false;

      if (inCorner) {
        if (this.calc === null) {
          if (!this.start!(globalPos)) return;
          this.setState!('fold_corner');
          const curIdx = pf.getCurrentPageIndex();
          const curPage = pf.getPageCollection()?.getPage(curIdx);
          const isHard = Boolean(curPage && curPage.getDrawingDensity() === 'hard');
          const isBottom = this.calc!.getCorner() === 'bottom';
          const startPt: RawPageFlipPoint = {
            x: bounds.pageWidth - 1,
            y: isBottom ? bounds.height - 1 : 1,
          };
          // 硬壳封面微抬约 12~14°（Turn.js 悬停手感），软页缓慢卷起约 55px
          const lift = isHard
            ? Math.min(72, Math.max(44, Math.round(bounds.pageWidth * 0.14)))
            : Math.min(58, Math.max(38, Math.round(bounds.pageWidth * 0.12)));
          const destPt: RawPageFlipPoint = {
            x: bounds.pageWidth - lift,
            y: isBottom ? bounds.height - lift : lift,
          };
          this.calc!.calc?.(startPt);
          animateCornerSmooth(this, startPt, destPt, 380, false);
        }
        // 已处于悬停抬起状态时保持柔和抬角，不再随鼠标微动生硬跳变
      } else if (this.calc !== null) {
        const isBottom = this.calc.getCorner() === 'bottom';
        const curPos = this.calc.getPosition
          ? this.calc.getPosition()
          : { x: bounds.pageWidth - 45, y: isBottom ? bounds.height - 45 : 45 };
        const flatPt: RawPageFlipPoint = {
          x: bounds.pageWidth,
          y: isBottom ? bounds.height : 0,
        };
        this.setState!('read');
        this.render?.finishAnimation?.();
        animateCornerSmooth(this, curPos, flatPt, 300, true);
      }
    };
  }

  // 3. 从悬停抬起态直接按下拖拽时，先终止悬停动画再平滑接管拖拽
  if (originalFold) {
    controller.fold = function (globalPos: RawPageFlipPoint) {
      const currentState = typeof this.getState === 'function' ? this.getState() : this.state;
      if (currentState === 'fold_corner') {
        this.render?.finishAnimation?.();
      }
      originalFold(globalPos);
    };
  }

  // 4. 拖拽与点击灵敏度：仅在 user_fold（用户按住拖拽松手）时生效
  controller.stopMove = function () {
    const currentState = typeof this.getState === 'function' ? this.getState() : this.state;
    if (currentState !== 'user_fold') {
      originalStopMove();
      return;
    }

    const calc = this.calc;
    if (!calc || typeof calc.getPosition !== 'function') {
      originalStopMove();
      return;
    }

    const pos = calc.getPosition();
    const bounds = this.getBoundsRect ? this.getBoundsRect() : pf.getBoundsRect();
    if (!pos || !bounds || bounds.pageWidth <= 0) {
      originalStopMove();
      return;
    }

    const destY = calc.getCorner() === 'bottom' ? bounds.height : 0;
    const commit = shouldCommitFlip(pos, bounds.pageWidth, options);

    if (commit) {
      this.animateFlippingTo!(pos, { x: -bounds.pageWidth, y: destY }, true);
    } else {
      this.animateFlippingTo!(pos, { x: bounds.pageWidth, y: destY }, false);
    }
  };
}

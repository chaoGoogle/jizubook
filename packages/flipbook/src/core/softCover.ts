import type {
  RawPageFlip,
  RawPageFlipCalc,
  RawPageFlipPage,
  RawPageFlipPoint,
  RawPageFlipRender,
} from '../types';

const PATCHED_RENDER = Symbol('openleaf.softCoverRenderPatched');

type PatchableRender = RawPageFlipRender & {
  [PATCHED_RENDER]?: boolean;
};

function forceSoftPage(page: RawPageFlipPage | undefined): void {
  if (!page) return;
  page.setDensity = function () {
    this.createdDensity = 'soft';
    this.nowDrawingDensity = 'soft';
  };
  page.setDrawingDensity = function () {
    this.nowDrawingDensity = 'soft';
  };
  page.setDensity('soft');
}

/**
 * Compute the CSS clip-path polygon for the remaining (unpeeled) spine-side portion
 * of the stationary page when closing a soft cover (where bottomPage === flippingPage,
 * so no underlying page covers the peeled-away region).
 */
export function buildRemainingCoverClip(
  calc: RawPageFlipCalc,
  direction: 0 | 1
): string | null {
  const w = calc.pageWidth;
  const h = calc.pageHeight;
  if (!w || !h || w <= 0 || h <= 0) return null;

  const top = calc.topIntersectPoint ?? null;
  const side = calc.sideIntersectPoint ?? null;
  const bottom = calc.bottomIntersectPoint ?? null;

  // Fold has passed completely across the spine: hide the entire stationary page
  if (!top && !side && !bottom) {
    return 'polygon(0px 0px, 0px 0px, 0px 0px)';
  }

  const corner = calc.getCorner();
  const pts: RawPageFlipPoint[] = [{ x: 0, y: 0 }];

  if (top !== null) {
    pts.push(top);
  } else if (corner === 'bottom') {
    pts.push({ x: w, y: 0 });
  }

  if (side !== null) {
    pts.push(side);
  }

  if (bottom !== null) {
    pts.push(bottom);
  } else if (corner === 'top') {
    pts.push({ x: w, y: h });
  }

  pts.push({ x: 0, y: h });

  // In calc coordinates, x=0 is the spine and x=w is the outer edge.
  // For leftPage (direction === 1), x=0 (spine) maps to element x=w, and x=w (outer) maps to element x=0.
  // For rightPage (direction === 0), x=0 (spine) maps to element x=0, and x=w (outer) maps to element x=w.
  const poly = pts
    .map((p) => {
      const lx = direction === 1 ? w - p.x : p.x;
      return `${lx.toFixed(2)}px ${p.y.toFixed(2)}px`;
    })
    .join(', ');

  return `polygon(${poly})`;
}

/**
 * Patch HTMLRender.drawFrame so that when closing a soft front/back cover
 * (landscape spread -> single cover spread, where bottomPage === flippingPage),
 * the peeled-away portion of the stationary leftPage / rightPage is clipped away
 * in sync with the curling cover instead of lingering underneath until flip ends.
 */
function patchSoftCoverRender(pf: RawPageFlip): void {
  const render = pf.getRender?.() as PatchableRender | undefined;
  if (!render || typeof render.drawFrame !== 'function' || render[PATCHED_RENDER]) {
    return;
  }

  const originalDrawFrame = render.drawFrame.bind(render);
  render[PATCHED_RENDER] = true;

  render.drawFrame = function () {
    originalDrawFrame();

    if (
      render.orientation !== 'landscape' ||
      !render.flippingPage ||
      render.bottomPage !== render.flippingPage ||
      render.flippingPage.getDrawingDensity() !== 'soft'
    ) {
      return;
    }

    const calc = pf.getFlipController()?.calc;
    if (!calc) return;

    const dir = calc.getDirection();
    const stationaryPage = dir === 1 ? render.leftPage : render.rightPage;
    const el = stationaryPage?.getElement?.();
    if (!el) return;

    const clip = buildRemainingCoverClip(calc, dir);
    if (!clip) return;

    el.style.clipPath = clip;
    (el.style as CSSStyleDeclaration & { webkitClipPath?: string }).webkitClipPath = clip;
  };
}

/**
 * StPageFlip forces cover pages (index 0 and count - 1) to 'hard' density
 * when showCover is enabled. Override only the cover pages to behave as soft
 * curling paper, and clip the stationary cover-inside page while closing.
 */
export function applySoftCover(pf: RawPageFlip): void {
  const pc = pf.getPageCollection();
  if (!pc) return;
  const count = pc.getPageCount();
  if (count <= 0) return;

  forceSoftPage(pc.getPage(0));
  if (count > 1) {
    forceSoftPage(pc.getPage(count - 1));
  }

  patchSoftCoverRender(pf);
}

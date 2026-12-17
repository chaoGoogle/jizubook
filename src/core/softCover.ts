import type { RawPageFlip, RawPageFlipPage } from '../types';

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
 * StPageFlip forces cover pages (index 0 and count - 1) to 'hard' density
 * when showCover is enabled. Override only the cover pages to behave as soft
 * curling paper.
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
}

import type { FlipOrientation } from '../types';

/**
 * 复刻 Turn.js Steve Jobs 实体精装书壳外框与随页码动态变化的左右书页厚度层。
 * 作为独立层挂载在 .ol-host 之前（pointer-events: none），不干扰 page-flip 定位与拖拽。
 */
export class BookShellOverlay {
  private readonly root: HTMLDivElement;
  private readonly leftDepth: HTMLDivElement;
  private readonly rightDepth: HTMLDivElement;

  constructor(container: HTMLElement, beforeNode: Node) {
    this.root = document.createElement('div');
    this.root.className = 'ol-shell';
    this.root.setAttribute('aria-hidden', 'true');

    const hardcover = document.createElement('div');
    hardcover.className = 'ol-hardcover';

    const spine = document.createElement('div');
    spine.className = 'ol-spine-groove';

    this.leftDepth = document.createElement('div');
    this.leftDepth.className = 'ol-depth ol-depth--left';

    this.rightDepth = document.createElement('div');
    this.rightDepth.className = 'ol-depth ol-depth--right';

    this.root.append(hardcover, spine, this.leftDepth, this.rightDepth);
    container.insertBefore(this.root, beforeNode);
  }

  public syncSize(hostWidth: number, hostHeight: number): void {
    if (hostWidth <= 0 || hostHeight <= 0) return;
    this.root.style.width = `${Math.round(hostWidth + 32)}px`;
    this.root.style.height = `${Math.round(hostHeight + 14)}px`;
  }

  public update(
    page: number,
    pageCount: number,
    orientation: FlipOrientation,
    closingCover: boolean
  ): void {
    const isOpen =
      !closingCover &&
      orientation === 'landscape' &&
      pageCount > 2 &&
      page > 0 &&
      page < pageCount - 1;

    this.root.classList.toggle('ol-shell--open', isOpen);
    if (!isOpen || pageCount <= 0) return;

    const leftPx = Math.max(3, Math.round(15 * Math.min(1, (page * 2) / pageCount)));
    const rightPx = Math.max(
      3,
      Math.round(15 * Math.min(1, ((pageCount - page) * 2) / pageCount))
    );

    this.leftDepth.style.width = `${leftPx}px`;
    this.leftDepth.style.left = `${16 - leftPx}px`;

    this.rightDepth.style.width = `${rightPx}px`;
    this.rightDepth.style.right = `${16 - rightPx}px`;
  }

  public destroy(): void {
    this.root.remove();
  }
}

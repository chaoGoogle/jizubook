<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import type { FlipBookEventMap } from 'openleaf/vue';
import splashBgUrl from '@/assets/splash-bg.jpg';
import { useFullscreen } from '@/composables/useFullscreen';
import { usePdfBook } from '@/composables/usePdfBook';
import BookshelfView from '@/components/BookshelfView.vue';
import BookToolbar from '@/components/BookToolbar.vue';
import OutlineDrawer from '@/components/OutlineDrawer.vue';
import PdfBookStage from '@/components/PdfBookStage.vue';
import ThumbnailBar from '@/components/ThumbnailBar.vue';
import TopBar from '@/components/TopBar.vue';
import TurnCoverTransition, { type SpreadRect } from '@/components/TurnCoverTransition.vue';
import CpuLabView from '@/components/cpu-lab/CpuLabView.vue';

type ViewMode = 'shelf' | 'opening' | 'reader' | 'closing' | 'cpu-lab';

const { meta, loading, error, pageWidth, pageHeight, reload } = usePdfBook();

const stageRef = useTemplateRef<InstanceType<typeof PdfBookStage>>('stage');
const shelfRef = useTemplateRef<InstanceType<typeof BookshelfView>>('shelf');

const viewMode = shallowRef<ViewMode>('shelf');
const previousModeBeforeLab = shallowRef<'shelf' | 'reader'>('shelf');
const barsVisible = shallowRef(false);
const shelfNoTransition = shallowRef(false);
const shelfNoTransform = shallowRef(false);

const transitionMode = shallowRef<'opening' | 'closing'>('opening');
const transitionStarted = shallowRef(false);
const transitionAlreadyClosed = shallowRef(false);
const transitionRect = shallowRef<SpreadRect | null>(null);
const transitionTransform = shallowRef('');

const currentPage = shallowRef(0);
const thumbsOpen = shallowRef(false);
const outlineOpen = shallowRef(false);
const isZoomed = shallowRef(false);

const timers = new Set<number>();

function schedule(fn: () => void, ms: number) {
  const id = window.setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
}

function clearTimers() {
  for (const id of timers) {
    window.clearTimeout(id);
  }
  timers.clear();
}

function onWindowKeydown(e: KeyboardEvent) {
  if (
    viewMode.value !== 'reader' &&
    (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'PageUp' || e.key === 'PageDown')
  ) {
    e.stopImmediatePropagation();
  }
}

function onHashChange() {
  if (window.location.hash === '#cpu-lab') {
    if (viewMode.value !== 'cpu-lab') {
      previousModeBeforeLab.value = viewMode.value === 'reader' ? 'reader' : 'shelf';
      viewMode.value = 'cpu-lab';
    }
  } else if (viewMode.value === 'cpu-lab') {
    viewMode.value = previousModeBeforeLab.value;
  }
}

onMounted(() => {
  window.addEventListener('keydown', onWindowKeydown, true);
  window.addEventListener('hashchange', onHashChange);
  if (window.location.hash === '#cpu-lab') {
    previousModeBeforeLab.value = 'shelf';
    viewMode.value = 'cpu-lab';
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onWindowKeydown, true);
  window.removeEventListener('hashchange', onHashChange);
  clearTimers();
});

const { isFullscreen, toggle: toggleFullscreen } = useFullscreen(() => {
  stageRef.value?.updateLayout();
});

const title = computed(() => meta.value?.title ?? '计算机组成与结构');
const pages = computed(() => meta.value?.pages ?? []);
const outlines = computed(() => meta.value?.outlines ?? []);
const pageCount = computed(() => meta.value?.pageCount ?? 0);
const coverUrl = computed(() =>
  pages.value.length > 0 ? `/api/pdf/page/${pages.value[0].page}?w=300` : ''
);
const frontCoverFullUrl = computed(() =>
  pages.value.length > 0 ? `/api/pdf/page/${pages.value[0].page}` : ''
);
const insideFrontUrl = computed(() =>
  pages.value.length > 1 ? `/api/pdf/page/${pages.value[1].page}` : frontCoverFullUrl.value
);
const rightPageUrl = computed(() =>
  pages.value.length > 2 ? `/api/pdf/page/${pages.value[2].page}` : insideFrontUrl.value
);
const aspectRatio = computed(() =>
  pageHeight.value > 0 ? pageWidth.value / pageHeight.value : 0.7
);

const isPreview = computed(
  () => viewMode.value === 'opening' || viewMode.value === 'reader'
);
const bookVisible = computed(() => viewMode.value === 'reader');
const thumbHidden = computed(() => viewMode.value !== 'shelf');
const transitionActive = computed(
  () => viewMode.value === 'opening' || viewMode.value === 'closing'
);
const studioBackdropStyle = computed(() => ({
  backgroundImage: `url(${splashBgUrl})`,
}));

watch(
  [title, viewMode],
  ([val, mode]) => {
    document.title =
      mode === 'cpu-lab'
        ? '计算机组成原理 · 3D 虚拟实验室'
        : `仿真翻页书 · ${val}`;
  },
  { immediate: true }
);

/**
 * 严格按 Turn.js bookshelf.js 几何公式计算：
 * 3D 硬壳封面在合上态（rotateY(0deg)）位于双页 spread 的右半侧（x = 0.75 * width），
 * 使右半侧缩放到与书架缩略图完全像素对齐。
 */
function computeTurnFlyTransform(
  thumbRect: DOMRect | null | undefined,
  spreadRect: SpreadRect | null | undefined
): string {
  if (!thumbRect || !spreadRect || spreadRect.height <= 0) {
    return 'translate3d(0px, 0px, 0px) scale(0.2)';
  }
  const scaleFrom = Math.max(0.1, thumbRect.height / spreadRect.height);
  const thumbCx = thumbRect.left + thumbRect.width / 2;
  const thumbCy = thumbRect.top + thumbRect.height / 2;
  const zoomCx = spreadRect.left + spreadRect.width / 2;
  const zoomCy = spreadRect.top + spreadRect.height / 2;
  const coverCx = spreadRect.left + spreadRect.width * 0.75;

  const moveX = thumbCx - (zoomCx + (coverCx - zoomCx) * scaleFrom);
  const moveY = thumbCy - zoomCy;

  return `translate3d(${moveX.toFixed(1)}px, ${moveY.toFixed(1)}px, 0px) scale(${scaleFrom.toFixed(4)})`;
}

async function openBook() {
  if (viewMode.value !== 'shelf' || pages.value.length === 0) return;
  clearTimers();

  const thumbRect = shelfRef.value?.getThumbRect();
  const spreadRect = stageRef.value?.getSpreadRect() ?? null;
  const startTransform = computeTurnFlyTransform(thumbRect, spreadRect);

  // 后台将 FlipBook 静默切到首展开页（第 2-3 页），等 3D 硬壳翻开结束后无缝接管
  if (pages.value.length > 1) {
    stageRef.value?.turnTo(1);
  }

  transitionRect.value = spreadRect;
  transitionTransform.value = startTransform;
  transitionMode.value = 'opening';
  transitionAlreadyClosed.value = false;
  transitionStarted.value = false;
  viewMode.value = 'opening';

  // 确保 TurnCoverTransition 已挂载并提交初始帧（flyTransform + rotateY(0deg)），再开启动画
  await nextTick();
  void document.body.offsetHeight;

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (viewMode.value !== 'opening') return;
      transitionStarted.value = true;

      schedule(() => {
        if (viewMode.value !== 'opening') return;
        viewMode.value = 'reader';
        barsVisible.value = true;
        transitionStarted.value = false;
      }, 1020);
    });
  });
}

async function closeBook() {
  if (viewMode.value !== 'reader' || !barsVisible.value) return;
  clearTimers();

  outlineOpen.value = false;
  thumbsOpen.value = false;
  barsVisible.value = false;
  if (isZoomed.value) {
    stageRef.value?.zoomOut();
    isZoomed.value = false;
  }

  // 复刻 Turn.js close()：保持 preview 状态临时去变换测算书架静止坐标
  shelfNoTransition.value = true;
  shelfNoTransform.value = true;
  await nextTick();

  const thumbRect = shelfRef.value?.getThumbRect();
  const spreadRect = stageRef.value?.getSpreadRect() ?? null;
  const targetTransform = computeTurnFlyTransform(thumbRect, spreadRect);

  shelfNoTransform.value = false;
  await nextTick();

  // 若当前已经合上在封面（page === 0），直接保持合拢态飞回书架，不再重演开书再合书动画
  const isAlreadyClosed = currentPage.value === 0;
  transitionRect.value = spreadRect;
  transitionTransform.value = targetTransform;
  transitionMode.value = 'closing';
  transitionAlreadyClosed.value = isAlreadyClosed;
  transitionStarted.value = false;
  viewMode.value = 'closing';
  if (!isAlreadyClosed) {
    stageRef.value?.turnTo(0);
  }

  await nextTick();
  void document.body.offsetHeight;

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (viewMode.value !== 'closing') return;
      shelfNoTransition.value = false;
      transitionStarted.value = true;

      schedule(() => {
        if (viewMode.value !== 'closing') return;
        viewMode.value = 'shelf';
        transitionStarted.value = false;
      }, 1020);
    });
  });
}

function onBookReady(payload: FlipBookEventMap['ready']) {
  currentPage.value = payload.page;
}

function onBookFlip(payload: FlipBookEventMap['flip']) {
  currentPage.value = payload.page;
}

function jumpToPage(pageIndex: number) {
  stageRef.value?.goTo(pageIndex);
}

function toggleZoom() {
  isZoomed.value = stageRef.value?.toggleZoom() ?? false;
}

function openCpuLab() {
  if (viewMode.value === 'cpu-lab') return;
  previousModeBeforeLab.value = viewMode.value === 'reader' ? 'reader' : 'shelf';
  viewMode.value = 'cpu-lab';
  if (window.location.hash !== '#cpu-lab') {
    window.history.pushState(null, '', '#cpu-lab');
  }
}

function closeCpuLab() {
  if (viewMode.value !== 'cpu-lab') return;
  viewMode.value = previousModeBeforeLab.value;
  if (window.location.hash === '#cpu-lab') {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}
</script>

<template>
  <div class="reader-shell" :class="{ 'reader-shell--active': isPreview }">
    <div class="shelf-backdrop" :style="studioBackdropStyle" aria-hidden="true"></div>
    <div
      class="reading-backdrop"
      :class="{ 'reading-backdrop--active': isPreview }"
      aria-hidden="true"
    ></div>

    <div class="bar-fade" :class="{ 'bar-fade--visible': barsVisible }">
      <TopBar
        :title="title"
        :page-count="pageCount"
        :has-outlines="outlines.length > 0"
        :outline-open="outlineOpen"
        :show-back="pages.length > 0"
        @toggle-outline="outlineOpen = !outlineOpen"
        @open-cpu-lab="openCpuLab"
        @back="closeBook"
      />
    </div>

    <div v-if="loading" class="status-panel">
      <div class="status-card">正在解析 PDF 页面…</div>
    </div>

    <div v-else-if="error" class="status-panel">
      <div class="status-card status-card--error">
        <p class="status-text">{{ error }}</p>
        <p class="status-hint">请确认已启动 Go PDF 解析服务（<code>bun run backend:serve</code>）</p>
        <button type="button" class="retry-btn" @click="reload">重试</button>
      </div>
    </div>

    <template v-else-if="pages.length > 0">
      <BookshelfView
        ref="shelf"
        class="shelf-layer"
        :title="title"
        :cover-url="coverUrl"
        :aspect-ratio="aspectRatio"
        :is-preview="isPreview"
        :book-hidden="thumbHidden"
        :no-transition="shelfNoTransition"
        :no-transform="shelfNoTransform"
        @open="openBook"
        @open-cpu-lab="openCpuLab"
      />

      <PdfBookStage
        ref="stage"
        class="book-layer"
        :class="{ 'book-layer--active': bookVisible }"
        :pages="pages"
        :page-width="pageWidth"
        :page-height="pageHeight"
        :visible="bookVisible"
        @ready="onBookReady"
        @flip="onBookFlip"
      />

      <TurnCoverTransition
        :active="transitionActive"
        :mode="transitionMode"
        :started="transitionStarted"
        :already-closed="transitionAlreadyClosed"
        :host-rect="transitionRect"
        :fly-transform="transitionTransform"
        :front-cover-url="frontCoverFullUrl"
        :inside-front-url="insideFrontUrl"
        :right-page-url="rightPageUrl"
      />
    </template>

    <OutlineDrawer
      v-if="outlines.length > 0 && barsVisible"
      :open="outlineOpen"
      :outlines="outlines"
      :current-page="currentPage"
      @close="outlineOpen = false"
      @select="jumpToPage"
    />

    <ThumbnailBar
      v-if="pages.length > 0 && barsVisible"
      :open="thumbsOpen"
      :pages="pages"
      :current-page="currentPage"
      @select="jumpToPage"
    />

    <div
      v-if="pages.length > 0"
      class="toolbar-fade"
      :class="{ 'toolbar-fade--visible': barsVisible }"
    >
      <BookToolbar
        :current-page="currentPage"
        :page-count="pageCount"
        :has-outlines="outlines.length > 0"
        :outline-open="outlineOpen"
        :thumbs-open="thumbsOpen"
        :is-zoomed="isZoomed"
        :is-fullscreen="isFullscreen"
        @first="stageRef?.first()"
        @prev="stageRef?.prev()"
        @next="stageRef?.next()"
        @last="stageRef?.last()"
        @jump="jumpToPage"
        @toggle-outline="outlineOpen = !outlineOpen"
        @toggle-thumbs="thumbsOpen = !thumbsOpen"
        @toggle-zoom="toggleZoom"
        @toggle-fullscreen="toggleFullscreen"
      />
    </div>

    <CpuLabView v-if="viewMode === 'cpu-lab'" @back="closeCpuLab" />
  </div>
</template>

<style scoped>
.reader-shell {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.shelf-backdrop {
  position: absolute;
  inset: 0;
  background-color: #f7f7f7;
  background-position: bottom left;
  background-repeat: repeat-x;
  background-size: auto 100%;
  z-index: 0;
}

.reading-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 45%, rgba(255, 255, 255, 0.35) 0%, rgba(210, 216, 224, 0.45) 70%, rgba(182, 190, 200, 0.6) 100%);
  opacity: 0;
  transition: opacity 0.85s ease;
  pointer-events: none;
  z-index: 0;
}

.reading-backdrop--active {
  opacity: 1;
}

.bar-fade {
  position: relative;
  z-index: 25;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.5s ease;
}

.bar-fade--visible {
  opacity: 1;
  pointer-events: auto;
}

.toolbar-fade {
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.5s ease;
}

.toolbar-fade--visible {
  opacity: 1;
  pointer-events: auto;
}

.shelf-layer {
  position: absolute;
  inset: 0;
  z-index: 10;
}

.book-layer {
  position: relative;
  z-index: 5;
}

.book-layer--active {
  z-index: 20;
}

.status-panel {
  position: relative;
  z-index: 15;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.status-card {
  padding: 20px 28px;
  border-radius: 12px;
  background: rgba(15, 20, 28, 0.78);
  color: #e8edf3;
  font-size: 14px;
  text-align: center;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}

.status-card--error {
  border: 1px solid rgba(255, 118, 118, 0.35);
}

.status-text {
  margin-bottom: 8px;
  color: #ff9c9c;
}

.status-hint {
  font-size: 12px;
  opacity: 0.75;
  margin-bottom: 14px;
}

.retry-btn {
  padding: 6px 16px;
  border: 1px solid rgba(94, 200, 255, 0.5);
  border-radius: 6px;
  background: rgba(94, 200, 255, 0.14);
  color: #5ec8ff;
  font-size: 13px;
  cursor: pointer;
}

.retry-btn:hover {
  background: rgba(94, 200, 255, 0.25);
}
</style>

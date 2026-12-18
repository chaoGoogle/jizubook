<script setup lang="ts">
import { reactive, useTemplateRef, watch } from 'vue';
import { FlipBook, type FlipBookEventMap, type VueFlipBookExposed } from 'openleaf/vue';
import type { PdfPageMeta } from '@/types/pdf';

const {
  pages,
  pageWidth,
  pageHeight,
  visible = true,
} = defineProps<{
  pages: readonly PdfPageMeta[];
  pageWidth: number;
  pageHeight: number;
  visible?: boolean;
}>();

const emit = defineEmits<{
  ready: [payload: FlipBookEventMap['ready']];
  flip: [payload: FlipBookEventMap['flip']];
}>();

const flipBookRef = useTemplateRef<VueFlipBookExposed>('flipBook');
const zoomWrapRef = useTemplateRef<HTMLElement>('zoomWrapEl');

// 按页键级响应式集合：新增预加载页时只触发对应页的 v-if，不重渲染其它 341 页
const hydratedPages = reactive(new Set<number>());
const loadedPages = reactive(new Set<number>());
const failedPages = reactive(new Set<number>());

function hydratePage(index: number) {
  if (index < 0 || index >= pages.length) return;
  hydratedPages.add(index);
}

function hydrateAround(centerIndex: number) {
  if (pages.length === 0) return;
  for (let offset = -3; offset <= 5; offset++) {
    hydratePage(centerIndex + offset);
  }
  hydratePage(0);
  hydratePage(1);
  hydratePage(pages.length - 1);
}

function markLoaded(index: number) {
  failedPages.delete(index);
  loadedPages.add(index);
}

function markFailed(index: number) {
  failedPages.add(index);
}

watch(
  () => pages.length,
  (len) => {
    if (len > 0) {
      hydrateAround(0);
    }
  },
  { immediate: true }
);

function onReady(payload: FlipBookEventMap['ready']) {
  hydrateAround(payload.page);
  emit('ready', payload);
}

function onFlip(payload: FlipBookEventMap['flip']) {
  hydrateAround(payload.page);
  emit('flip', payload);
}

function onChangeState(payload: FlipBookEventMap['changeState']) {
  if (payload.state === 'flipping' || payload.state === 'user_fold') {
    const inst = flipBookRef.value?.getInstance();
    if (inst) {
      hydrateAround(inst.getPage());
    }
  }
}

function first() {
  hydrateAround(0);
  flipBookRef.value?.first();
}

function prev() {
  flipBookRef.value?.prev();
}

function next() {
  flipBookRef.value?.next();
}

function last() {
  hydrateAround(pages.length - 1);
  flipBookRef.value?.last();
}

function goTo(pageIndex: number) {
  const total = pages.length;
  if (total <= 0) return;
  const target = Math.max(0, Math.min(total - 1, pageIndex));
  hydrateAround(target);

  const inst = flipBookRef.value?.getInstance();
  const current = inst ? inst.getPage() : 0;
  if (Math.abs(target - current) > 6) {
    flipBookRef.value?.turnTo(target);
    const actual = inst ? inst.getPage() : target;
    hydrateAround(actual);
    emit('flip', { page: actual, pageCount: total });
  } else {
    flipBookRef.value?.flip(target);
  }
}

function turnTo(pageIndex: number) {
  const total = pages.length;
  if (total <= 0) return;
  const target = Math.max(0, Math.min(total - 1, pageIndex));
  hydrateAround(target);
  flipBookRef.value?.turnTo(target);
  emit('flip', { page: target, pageCount: total });
}

function toggleZoom(): boolean {
  flipBookRef.value?.toggleZoom();
  return (flipBookRef.value?.getZoom() ?? 1) > 1.01;
}

function zoomOut() {
  flipBookRef.value?.zoomOut();
}

function updateLayout() {
  flipBookRef.value?.getInstance()?.update();
}

function getSpreadRect(): { left: number; top: number; width: number; height: number } | null {
  const zoomEl = zoomWrapRef.value;
  if (!zoomEl) return null;
  const hostEl = zoomEl.querySelector<HTMLElement>('.ol-host');
  const zoomRect = zoomEl.getBoundingClientRect();
  const w = hostEl && hostEl.offsetWidth > 0 ? hostEl.offsetWidth : zoomRect.width;
  const h = hostEl && hostEl.offsetHeight > 0 ? hostEl.offsetHeight : zoomRect.height;
  const cx = zoomRect.left + zoomRect.width / 2;
  const cy = zoomRect.top + zoomRect.height / 2;
  return {
    left: cx - w / 2,
    top: cy - h / 2,
    width: w,
    height: h,
  };
}

defineExpose({
  first,
  prev,
  next,
  last,
  goTo,
  turnTo,
  toggleZoom,
  zoomOut,
  updateLayout,
  getSpreadRect,
});
</script>

<template>
  <main class="stage" :class="{ 'stage--hidden': !visible }">
    <div ref="zoomWrapEl" class="book-wrap">
      <FlipBook
        ref="flipBook"
        :width="pageWidth"
        :height="pageHeight"
        :min-width="260"
        :max-width="960"
        :min-height="340"
        :max-height="1280"
        show-cover
        :soft-cover="false"
        book-shell
        auto-center
        fit-to-container
        peel-corner
        :flipping-time="750"
        :flip-threshold="0.28"
        :click-tolerance="14"
        keyboard
        wheel
        hash-sync
        fade-in
        @ready="onReady"
        @flip="onFlip"
        @change-state="onChangeState"
      >
        <div
          v-for="p in pages"
          :key="p.index"
          class="pdf-page"
          :class="{ 'pdf-page--cover': p.index === 0 || p.index === pages.length - 1 }"
        >
          <img
            v-if="hydratedPages.has(p.index)"
            class="pdf-page-img"
            :class="{ 'pdf-page-img--loaded': loadedPages.has(p.index) }"
            :src="`/api/pdf/page/${p.page}`"
            :alt="`第 ${p.page} 页`"
            decoding="async"
            draggable="false"
            @load="markLoaded(p.index)"
            @error="markFailed(p.index)"
          />
          <div v-if="!loadedPages.has(p.index)" class="pdf-page-loading">
            {{ failedPages.has(p.index) ? `第 ${p.page} 页加载失败` : `P.${p.page}` }}
          </div>
        </div>
      </FlipBook>
    </div>
  </main>
</template>

<style scoped>
.stage {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 26px max(24px, env(safe-area-inset-right)) calc(74px + env(safe-area-inset-bottom))
    max(24px, env(safe-area-inset-left));
}

.stage--hidden {
  visibility: hidden;
  pointer-events: none;
}

.book-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.book-wrap :deep(.ol-vue-container) {
  position: relative;
  z-index: 1;
  margin: 0 auto;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pdf-page {
  overflow: hidden;
  background: #fbf8f1;
}

/* 逼真书脊/中缝纸张弯曲阴影（附着在左右页内侧边缘，翻页与缩放时自动贴合且不干扰定位） */
.pdf-page.--left::after,
.pdf-page.--right::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
}

/* 左页右侧（靠近书脊）：深色装订折痕 + 柔和弧面过渡 + 微弱纸面高光 */
.pdf-page.--left::after {
  background: linear-gradient(
    to left,
    rgba(12, 10, 8, 0.36) 0%,
    rgba(18, 15, 12, 0.24) 1.2%,
    rgba(24, 20, 16, 0.13) 4.2%,
    rgba(28, 24, 19, 0.05) 9%,
    rgba(255, 255, 255, 0.12) 13.5%,
    rgba(255, 255, 255, 0) 20%
  );
  box-shadow: inset -1px 0 0 rgba(0, 0, 0, 0.16);
}

/* 右页左侧（靠近书脊）：对称装订中缝阴影 + 模拟左上柔和受光 */
.pdf-page.--right::after {
  background: linear-gradient(
    to right,
    rgba(12, 10, 8, 0.32) 0%,
    rgba(18, 15, 12, 0.2) 1.2%,
    rgba(24, 20, 16, 0.1) 4.2%,
    rgba(28, 24, 19, 0.035) 9%,
    rgba(255, 255, 255, 0.15) 13.5%,
    rgba(255, 255, 255, 0) 20%
  );
  box-shadow: inset 1px 0 0 rgba(0, 0, 0, 0.14);
}

/* 封面/封底：保留精致的书脊压痕线，不施加过深的内页中缝阴影 */
.pdf-page--cover.--right::after {
  background: linear-gradient(
    to right,
    rgba(0, 0, 0, 0.22) 0%,
    rgba(0, 0, 0, 0.06) 1.4%,
    rgba(255, 255, 255, 0.18) 2.2%,
    rgba(0, 0, 0, 0.14) 2.8%,
    rgba(255, 255, 255, 0.08) 3.6%,
    rgba(0, 0, 0, 0) 6.5%
  );
  box-shadow: none;
}

.pdf-page--cover.--left::after {
  background: linear-gradient(
    to left,
    rgba(0, 0, 0, 0.22) 0%,
    rgba(0, 0, 0, 0.06) 1.4%,
    rgba(255, 255, 255, 0.18) 2.2%,
    rgba(0, 0, 0, 0.14) 2.8%,
    rgba(255, 255, 255, 0.08) 3.6%,
    rgba(0, 0, 0, 0) 6.5%
  );
  box-shadow: none;
}

.pdf-page-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #fff;
  pointer-events: none;
  user-select: none;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.pdf-page-img--loaded {
  opacity: 1;
}

.pdf-page-loading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #999;
  letter-spacing: 2px;
  pointer-events: none;
}

@media (max-width: 640px) {
  .stage {
    padding: 14px max(12px, env(safe-area-inset-right)) calc(64px + env(safe-area-inset-bottom))
      max(12px, env(safe-area-inset-left));
  }
}

@media (max-height: 520px) {
  .stage {
    padding: 8px max(12px, env(safe-area-inset-right)) calc(52px + env(safe-area-inset-bottom))
      max(12px, env(safe-area-inset-left));
  }
}
</style>

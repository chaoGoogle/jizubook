<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue';
import type { FlipBookEventMap } from 'openleaf/vue';
import { useFullscreen } from '@/composables/useFullscreen';
import { usePdfBook } from '@/composables/usePdfBook';
import BookToolbar from '@/components/BookToolbar.vue';
import OutlineDrawer from '@/components/OutlineDrawer.vue';
import PdfBookStage from '@/components/PdfBookStage.vue';
import ThumbnailBar from '@/components/ThumbnailBar.vue';
import TopBar from '@/components/TopBar.vue';

const { meta, loading, error, pageWidth, pageHeight, reload } = usePdfBook();

const stageRef = useTemplateRef<InstanceType<typeof PdfBookStage>>('stage');
const currentPage = shallowRef(0);
const thumbsOpen = shallowRef(false);
const outlineOpen = shallowRef(false);

const { isFullscreen, toggle: toggleFullscreen } = useFullscreen(() => {
  stageRef.value?.updateLayout();
});

const title = computed(() => meta.value?.title ?? '计算机组成与结构');
const pages = computed(() => meta.value?.pages ?? []);
const outlines = computed(() => meta.value?.outlines ?? []);
const pageCount = computed(() => meta.value?.pageCount ?? 0);

watch(
  title,
  (val) => {
    document.title = `仿真翻页书 · ${val}`;
  },
  { immediate: true }
);

function onBookReady(payload: FlipBookEventMap['ready']) {
  currentPage.value = payload.page;
}

function onBookFlip(payload: FlipBookEventMap['flip']) {
  currentPage.value = payload.page;
}

function jumpToPage(pageIndex: number) {
  stageRef.value?.goTo(pageIndex);
}
</script>

<template>
  <div class="reader-shell">
    <TopBar
      :title="title"
      :page-count="pageCount"
      :has-outlines="outlines.length > 0"
      :outline-open="outlineOpen"
      @toggle-outline="outlineOpen = !outlineOpen"
    />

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

    <PdfBookStage
      v-else-if="pages.length > 0"
      ref="stage"
      :pages="pages"
      :page-width="pageWidth"
      :page-height="pageHeight"
      @ready="onBookReady"
      @flip="onBookFlip"
    />

    <OutlineDrawer
      v-if="outlines.length > 0"
      :open="outlineOpen"
      :outlines="outlines"
      :current-page="currentPage"
      @close="outlineOpen = false"
      @select="jumpToPage"
    />

    <ThumbnailBar
      v-if="pages.length > 0"
      :open="thumbsOpen"
      :pages="pages"
      :current-page="currentPage"
      @select="jumpToPage"
    />

    <BookToolbar
      v-if="pages.length > 0"
      :current-page="currentPage"
      :page-count="pageCount"
      :has-outlines="outlines.length > 0"
      :outline-open="outlineOpen"
      :thumbs-open="thumbsOpen"
      :is-fullscreen="isFullscreen"
      @first="stageRef?.first()"
      @prev="stageRef?.prev()"
      @next="stageRef?.next()"
      @last="stageRef?.last()"
      @jump="jumpToPage"
      @toggle-outline="outlineOpen = !outlineOpen"
      @toggle-thumbs="thumbsOpen = !thumbsOpen"
      @toggle-fullscreen="toggleFullscreen"
    />
  </div>
</template>

<style scoped>
.reader-shell {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.status-panel {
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

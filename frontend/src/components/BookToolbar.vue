<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue';

const {
  currentPage,
  pageCount,
  hasOutlines = false,
  outlineOpen = false,
  thumbsOpen = false,
  isZoomed = false,
  isFullscreen = false,
} = defineProps<{
  currentPage: number;
  pageCount: number;
  hasOutlines?: boolean;
  outlineOpen?: boolean;
  thumbsOpen?: boolean;
  isZoomed?: boolean;
  isFullscreen?: boolean;
}>();

const emit = defineEmits<{
  first: [];
  prev: [];
  next: [];
  last: [];
  jump: [pageIndex: number];
  toggleOutline: [];
  toggleThumbs: [];
  toggleZoom: [];
  toggleFullscreen: [];
}>();

const inputRef = useTemplateRef<HTMLInputElement>('pageInput');
const draftPage = shallowRef(String(currentPage + 1));

watch(
  () => currentPage,
  (val) => {
    draftPage.value = String(val + 1);
  }
);

const isFirst = computed(() => currentPage <= 0);
const isLast = computed(() => pageCount <= 0 || currentPage >= pageCount - 1);

function commitJump() {
  const parsed = Number.parseInt(draftPage.value, 10);
  if (!Number.isFinite(parsed) || pageCount <= 0) {
    draftPage.value = String(currentPage + 1);
    return;
  }
  const target = Math.max(0, Math.min(pageCount - 1, parsed - 1));
  draftPage.value = String(target + 1);
  if (target !== currentPage) {
    emit('jump', target);
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    e.preventDefault();
    commitJump();
    inputRef.value?.blur();
  }
}
</script>

<template>
  <nav class="toolbar" aria-label="翻页控制">
    <button
      type="button"
      class="tool-btn"
      :disabled="isFirst"
      title="首页"
      aria-label="首页"
      @click="emit('first')"
    >
      ⏮
    </button>
    <button
      type="button"
      class="tool-btn"
      :disabled="isFirst"
      title="上一页"
      aria-label="上一页"
      @click="emit('prev')"
    >
      ◀
    </button>
    <span class="pager" aria-live="polite">
      <input
        ref="pageInput"
        v-model="draftPage"
        class="page-input"
        type="number"
        min="1"
        :max="Math.max(1, pageCount)"
        aria-label="当前页码"
        @keydown="onKeydown"
        @change="commitJump"
      />
      <span>/</span>
      <span>{{ pageCount || '-' }}</span>
    </span>
    <button
      type="button"
      class="tool-btn"
      :disabled="isLast"
      title="下一页"
      aria-label="下一页"
      @click="emit('next')"
    >
      ▶
    </button>
    <button
      type="button"
      class="tool-btn"
      :disabled="isLast"
      title="末页"
      aria-label="末页"
      @click="emit('last')"
    >
      ⏭
    </button>

    <span class="sep"></span>

    <button
      v-if="hasOutlines"
      type="button"
      class="tool-btn"
      :class="{ 'tool-btn--active': outlineOpen }"
      title="目录"
      aria-label="目录"
      @click="emit('toggleOutline')"
    >
      ☰
    </button>
    <button
      type="button"
      class="tool-btn"
      :class="{ 'tool-btn--active': thumbsOpen }"
      title="缩略图"
      aria-label="缩略图"
      @click="emit('toggleThumbs')"
    >
      ▦
    </button>
    <button
      type="button"
      class="tool-btn"
      :class="{ 'tool-btn--active': isZoomed }"
      :title="isZoomed ? '还原缩放' : '放大阅读'"
      :aria-label="isZoomed ? '还原缩放' : '放大阅读'"
      @click="emit('toggleZoom')"
    >
      {{ isZoomed ? '⊖' : '⊕' }}
    </button>
    <button
      type="button"
      class="tool-btn"
      :class="{ 'tool-btn--active': isFullscreen }"
      title="全屏"
      aria-label="全屏"
      @click="emit('toggleFullscreen')"
    >
      ⛶
    </button>
  </nav>
</template>

<style scoped>
.toolbar {
  position: fixed;
  left: 50%;
  bottom: calc(10px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px 10px;
  border-radius: 26px;
  background: rgba(255, 255, 255, 0.84);
  border: 1px solid rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(10px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14);
  z-index: 20;
}

.tool-btn {
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: #334155;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.tool-btn:hover {
  background: rgba(0, 0, 0, 0.06);
}

.tool-btn--active {
  color: #466524;
  background: rgba(91, 126, 50, 0.14);
}

.tool-btn:disabled {
  opacity: 0.3;
  cursor: default;
  background: transparent;
}

.pager {
  color: #475569;
  font-size: 12px;
  min-width: 72px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.page-input {
  width: 46px;
  height: 24px;
  border: 1px solid rgba(0, 0, 0, 0.14);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.9);
  color: #3f6212;
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  outline: none;
  -moz-appearance: textfield;
}

.page-input::-webkit-inner-spin-button,
.page-input::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.page-input:focus {
  border-color: #5b7e32;
  background: #fff;
}

.sep {
  width: 1px;
  height: 18px;
  background: rgba(0, 0, 0, 0.1);
  margin: 0 3px;
}

@media (max-height: 520px) {
  .toolbar {
    bottom: calc(6px + env(safe-area-inset-bottom));
    padding: 2px 6px;
  }

  .tool-btn {
    width: 30px;
    height: 30px;
    font-size: 13px;
  }
}
</style>

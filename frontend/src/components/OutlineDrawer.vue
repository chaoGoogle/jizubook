<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import type { PdfOutlineItem } from '@/types/pdf';

const { open, outlines, currentPage } = defineProps<{
  open: boolean;
  outlines: readonly PdfOutlineItem[];
  currentPage: number;
}>();

const emit = defineEmits<{
  close: [];
  select: [pageIndex: number];
}>();

const keyword = shallowRef('');

const filteredOutlines = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  if (!q) return outlines;
  return outlines.filter(
    (item) =>
      item.title.toLowerCase().includes(q) || String(item.page + 1).includes(q)
  );
});

function handleSelect(pageIndex: number) {
  emit('select', pageIndex);
  emit('close');
}
</script>

<template>
  <div v-show="open" class="drawer-backdrop" @click.self="emit('close')">
    <aside class="drawer" aria-label="书签目录">
      <div class="drawer-header">
        <span class="drawer-title">书签目录（{{ outlines.length }}）</span>
        <button
          type="button"
          class="drawer-close"
          aria-label="关闭目录"
          @click="emit('close')"
        >
          ✕
        </button>
      </div>

      <div class="drawer-search">
        <input
          v-model="keyword"
          class="search-input"
          type="search"
          placeholder="搜索目录或页码…"
          aria-label="搜索目录或页码"
        />
      </div>

      <ul class="outline-list">
        <li
          v-for="(item, idx) in filteredOutlines"
          :key="`${item.page}-${idx}`"
          class="outline-row"
        >
          <button
            type="button"
            class="outline-item"
            :class="{ 'outline-item--active': item.page === currentPage }"
            :style="{ paddingLeft: `${14 + item.level * 14}px` }"
            @click="handleSelect(item.page)"
          >
            <span class="outline-label">{{ item.title }}</span>
            <span class="outline-page">{{ item.page + 1 }}</span>
          </button>
        </li>
      </ul>
    </aside>
  </div>
</template>

<style scoped>
.drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 30;
  background: rgba(0, 0, 0, 0.42);
}

.drawer {
  width: min(300px, 82vw);
  height: 100%;
  display: flex;
  flex-direction: column;
  background: rgba(16, 22, 32, 0.96);
  backdrop-filter: blur(10px);
  border-right: 1px solid rgba(255, 255, 255, 0.1);
  color: #e8edf3;
  box-shadow: 8px 0 28px rgba(0, 0, 0, 0.45);
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.drawer-title {
  font-size: 14px;
  font-weight: 600;
}

.drawer-close {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #aab6c5;
  cursor: pointer;
}

.drawer-close:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.drawer-search {
  padding: 10px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.search-input {
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.07);
  color: #e8edf3;
  font-size: 12px;
  outline: none;
}

.search-input:focus {
  border-color: #5ec8ff;
}

.outline-list {
  flex: 1;
  overflow-y: auto;
  list-style: none;
  padding: 6px 0;
}

.outline-row {
  display: block;
}

.outline-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 14px;
  border: 0;
  background: transparent;
  color: #cfd8e3;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.outline-item:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.outline-item--active {
  background: rgba(94, 200, 255, 0.16);
  color: #5ec8ff;
}

.outline-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.outline-page {
  flex: none;
  font-size: 11px;
  opacity: 0.6;
}
</style>

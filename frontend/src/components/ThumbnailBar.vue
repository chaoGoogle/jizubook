<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, useTemplateRef, watch } from 'vue';
import type { PdfPageMeta } from '@/types/pdf';

const { open, pages, currentPage } = defineProps<{
  open: boolean;
  pages: readonly PdfPageMeta[];
  currentPage: number;
}>();

const emit = defineEmits<{
  select: [pageIndex: number];
}>();

const containerRef = useTemplateRef<HTMLElement>('thumbsContainer');
const visibleThumbs = reactive(new Set<number>());
let observer: IntersectionObserver | null = null;

function disconnectObserver() {
  observer?.disconnect();
  observer = null;
}

function setupObserver() {
  disconnectObserver();
  if (!open) return;
  const root = containerRef.value;
  if (!root || typeof IntersectionObserver === 'undefined') return;

  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const idx = Number((entry.target as HTMLElement).dataset.index);
        if (Number.isFinite(idx)) {
          visibleThumbs.add(idx);
        }
        observer?.unobserve(entry.target);
      }
    },
    { root, rootMargin: '160px' }
  );

  root.querySelectorAll<HTMLElement>('.thumb').forEach((el) => {
    const idx = Number(el.dataset.index);
    if (!visibleThumbs.has(idx)) {
      observer?.observe(el);
    }
  });
}

function scrollActiveIntoView(behavior: ScrollBehavior = 'smooth') {
  const root = containerRef.value;
  if (!root) return;
  const active = root.querySelector<HTMLElement>(`.thumb[data-index="${currentPage}"]`);
  active?.scrollIntoView({ behavior, inline: 'center', block: 'nearest' });
}

onMounted(() => {
  if (open) {
    setupObserver();
  }
});

onBeforeUnmount(() => {
  disconnectObserver();
});

watch(
  () => pages.length,
  async () => {
    if (!open) return;
    await nextTick();
    setupObserver();
  }
);

watch(
  () => open,
  async (isOpen) => {
    if (!isOpen) {
      disconnectObserver();
      return;
    }
    await nextTick();
    scrollActiveIntoView('instant');
    setupObserver();
  }
);

watch(
  () => currentPage,
  () => {
    if (open) {
      scrollActiveIntoView('smooth');
    }
  }
);
</script>

<template>
  <aside
    ref="thumbsContainer"
    class="thumbs"
    :class="{ 'thumbs--show': open }"
    aria-label="页面缩略图"
  >
    <button
      v-for="p in pages"
      :key="p.index"
      type="button"
      class="thumb"
      :class="{
        'thumb--cover': p.index === 0 || p.index === pages.length - 1,
        'thumb--active': p.index === currentPage,
      }"
      :data-index="p.index"
      :aria-label="`跳转到第 ${p.page} 页`"
      @click="emit('select', p.index)"
    >
      <img
        v-if="visibleThumbs.has(p.index)"
        class="thumb-img"
        :src="`/api/pdf/page/${p.page}?w=120`"
        alt=""
        decoding="async"
        draggable="false"
      />
      <span class="thumb-num">{{ p.page }}</span>
    </button>
  </aside>
</template>

<style scoped>
.thumbs {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(56px + env(safe-area-inset-bottom));
  z-index: 19;
  display: flex;
  gap: 8px;
  padding: 10px max(14px, env(safe-area-inset-right)) 10px max(14px, env(safe-area-inset-left));
  overflow-x: auto;
  justify-content: safe center;
  background: rgba(10, 14, 20, 0.88);
  transform: translateY(16px);
  opacity: 0;
  pointer-events: none;
  transition: transform 0.22s ease, opacity 0.22s ease;
}

.thumbs--show {
  transform: none;
  opacity: 1;
  pointer-events: auto;
  backdrop-filter: blur(4px);
}

.thumb {
  position: relative;
  overflow: hidden;
  flex: none;
  width: 52px;
  height: 74px;
  border: 0;
  border-radius: 3px;
  cursor: pointer;
  background: #fbf8f1;
  color: #12355b;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 5px;
  outline: 2px solid transparent;
  transition: outline-color 0.2s, transform 0.2s;
}

.thumb--cover {
  background: linear-gradient(135deg, #0c2340, #163a66);
  color: #fff;
}

.thumb:hover {
  transform: translateY(-3px);
}

.thumb--active {
  outline-color: #5ec8ff;
}

.thumb-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

.thumb-num {
  position: relative;
  z-index: 1;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.58);
  color: #fff;
  font-size: 10px;
  line-height: 1.3;
}

@media (max-width: 640px) {
  .thumb {
    width: 42px;
    height: 60px;
  }
}

@media (max-height: 520px) {
  .thumbs {
    bottom: calc(44px + env(safe-area-inset-bottom));
    padding-top: 6px;
    padding-bottom: 6px;
  }

  .thumb {
    width: 38px;
    height: 54px;
  }
}
</style>

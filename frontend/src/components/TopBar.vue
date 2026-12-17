<script setup lang="ts">
const {
  title,
  pageCount,
  hasOutlines = false,
  outlineOpen = false,
} = defineProps<{
  title: string;
  pageCount: number;
  hasOutlines?: boolean;
  outlineOpen?: boolean;
}>();

const emit = defineEmits<{
  toggleOutline: [];
}>();
</script>

<template>
  <header class="topbar">
    <div class="topbar-left">
      <button
        v-if="hasOutlines"
        type="button"
        class="outline-btn"
        :class="{ 'outline-btn--active': outlineOpen }"
        title="书签目录"
        aria-label="书签目录"
        @click="emit('toggleOutline')"
      >
        ☰ 目录
      </button>
      <div class="brand">
        {{ title }}
        <span v-if="pageCount > 0" class="brand-sub">PDF 电子书 · {{ pageCount }} 页</span>
      </div>
    </div>
    <div class="hint">拖动页角 / 点击页面 / ← → 键 / 滚轮翻页</div>
  </header>
</template>

<style scoped>
.topbar {
  height: 44px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 max(16px, env(safe-area-inset-right)) 0 max(16px, env(safe-area-inset-left));
  color: #e8edf3;
  background: rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(6px);
  z-index: 25;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.outline-btn {
  flex: none;
  height: 28px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: #dfe6ee;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}

.outline-btn:hover,
.outline-btn--active {
  background: rgba(94, 200, 255, 0.18);
  border-color: rgba(94, 200, 255, 0.55);
  color: #5ec8ff;
}

.brand {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-sub {
  font-size: 11px;
  font-weight: 400;
  opacity: 0.65;
  margin-left: 8px;
}

.hint {
  font-size: 11px;
  opacity: 0.55;
  white-space: nowrap;
}

@media (max-width: 720px) {
  .hint {
    display: none;
  }
}

@media (max-height: 520px) {
  .topbar {
    display: none;
  }
}
</style>

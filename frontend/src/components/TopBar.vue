<script setup lang="ts">
const {
  title,
  pageCount,
  hasOutlines = false,
  outlineOpen = false,
  showBack = false,
} = defineProps<{
  title: string;
  pageCount: number;
  hasOutlines?: boolean;
  outlineOpen?: boolean;
  showBack?: boolean;
}>();

const emit = defineEmits<{
  toggleOutline: [];
  back: [];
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
    <div class="topbar-right">
      <div class="hint">拖动页角 / 点击页面 / ← → 键 / 滚轮翻页</div>
      <button
        v-if="showBack"
        type="button"
        class="back-btn"
        title="返回书架"
        aria-label="返回书架"
        @click="emit('back')"
      >
        ← 返回书架
      </button>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  height: 48px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px max(24px, env(safe-area-inset-right)) 0 max(24px, env(safe-area-inset-left));
  color: #3a424e;
  background: transparent;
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
  border: 1px solid rgba(43, 52, 66, 0.18);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.8);
  color: #2b3442;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}

.outline-btn:hover,
.outline-btn--active {
  background: rgba(91, 126, 50, 0.12);
  border-color: rgba(91, 126, 50, 0.45);
  color: #466524;
}

.brand {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-sub {
  font-size: 11px;
  font-weight: 400;
  color: #64748b;
  margin-left: 8px;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: none;
}

.back-btn {
  flex: none;
  height: 28px;
  padding: 0 11px;
  border: 1px solid rgba(43, 52, 66, 0.18);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.85);
  color: #2b3442;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}

.back-btn:hover {
  background: rgba(220, 38, 38, 0.08);
  border-color: rgba(220, 38, 38, 0.35);
  color: #b91c1c;
}

.hint {
  font-size: 11px;
  color: #64748b;
  white-space: nowrap;
}

@media (max-width: 720px) {
  .topbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: none;
}

.back-btn {
  flex: none;
  height: 28px;
  padding: 0 11px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
  color: #eef3f8;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
}

.back-btn:hover {
  background: rgba(255, 130, 130, 0.2);
  border-color: rgba(255, 145, 145, 0.55);
  color: #ffd0d0;
}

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

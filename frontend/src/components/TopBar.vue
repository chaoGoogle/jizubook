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
  openCpuLab: [];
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
        type="button"
        class="cpu-lab-btn"
        title="进入 3D CPU 虚拟实验室"
        aria-label="进入 3D CPU 虚拟实验室"
        @click="emit('openCpuLab')"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2" />
        </svg>
        <span>3D CPU 实验室</span>
      </button>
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

.cpu-lab-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border: 1px solid rgba(37, 132, 230, 0.42);
  border-radius: 6px;
  background: linear-gradient(135deg, rgba(12, 34, 72, 0.9), rgba(20, 62, 128, 0.85));
  color: #e6f4ff;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(14, 72, 168, 0.22);
  transition: background 0.2s, border-color 0.2s, box-shadow 0.2s;
}

.cpu-lab-btn svg {
  color: #5eead4;
}

.cpu-lab-btn:hover {
  background: linear-gradient(135deg, rgba(18, 52, 108, 0.95), rgba(28, 86, 174, 0.92));
  border-color: rgba(78, 198, 255, 0.85);
  box-shadow: 0 2px 12px rgba(32, 148, 255, 0.36);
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

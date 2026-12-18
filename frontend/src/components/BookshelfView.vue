<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import wallBookshelfUrl from '@/assets/wall-bookshelf.png';

const {
  title,
  coverUrl,
  aspectRatio = 0.7,
  isPreview = false,
  bookHidden = false,
  noTransition = false,
  noTransform = false,
} = defineProps<{
  title: string;
  coverUrl: string;
  aspectRatio?: number;
  isPreview?: boolean;
  bookHidden?: boolean;
  noTransition?: boolean;
  noTransform?: boolean;
}>();

const emit = defineEmits<{
  open: [];
  openCpuLab: [];
}>();

const thumbRef = useTemplateRef<HTMLElement>('thumbEl');

const thumbSizeStyle = computed(() => {
  const height = 128;
  const width = Math.max(76, Math.min(116, Math.round(height * aspectRatio)));
  return {
    width: `${width}px`,
    height: `${height}px`,
  };
});

const shelfWoodStyle = computed(() => ({
  backgroundImage: `url(${wallBookshelfUrl})`,
}));

function getThumbRect(): DOMRect | null {
  return thumbRef.value?.getBoundingClientRect() ?? null;
}

defineExpose({
  getThumbRect,
});
</script>

<template>
  <section
    class="shelf-stage"
    :class="{
      'shelf-stage--preview': isPreview,
      'shelf-stage--no-transition': noTransition,
      'shelf-stage--no-transform': noTransform,
    }"
    aria-label="书架"
  >
    <div class="shelf-center">
      <div class="bookshelf">
        <div class="shelf">
          <div class="shelf-row shelf-row--1">
            <div class="shelf-wood" :style="shelfWoodStyle" aria-hidden="true"></div>
            <div class="loc">
              <div class="slot slot--center">
                <button
                  ref="thumbEl"
                  type="button"
                  class="shelf-book"
                  :class="{ 'shelf-book--hidden': bookHidden }"
                  :style="thumbSizeStyle"
                  :aria-label="`打开${title}`"
                  @click="emit('open')"
                >
                  <img
                    class="shelf-book-img"
                    :src="coverUrl"
                    :alt="title"
                    draggable="false"
                  />
                  <span class="shelf-book-spine" aria-hidden="true"></span>
                </button>
              </div>
            </div>
          </div>

          <div class="shelf-row shelf-row--2" aria-hidden="true">
            <div class="shelf-wood" :style="shelfWoodStyle"></div>
          </div>
        </div>
        <div class="suggestion">↑ 点击书架上的书籍开始阅读</div>
        <div class="lab-entry-wrap">
          <button
            type="button"
            class="lab-entry-btn"
            @click="emit('openCpuLab')"
          >
            <span class="lab-entry-icon" aria-hidden="true">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="4" y="4" width="16" height="16" rx="2.5" />
                <rect x="9" y="9" width="6" height="6" />
                <path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2" />
              </svg>
            </span>
            <span class="lab-entry-text">3D 虚拟实验室 · CPU 拆解</span>
            <span class="lab-entry-arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.shelf-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 32px;
  overflow: hidden;
  z-index: 10;
}

.shelf-center {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.bookshelf {
  flex: none;
  width: 426px;
  transition: transform 0.95s ease, opacity 0.8s ease;
}

.shelf {
  width: 426px;
  height: 410px;
}

.shelf-row {
  position: relative;
  width: 360px;
  margin-left: 33px;
}

.shelf-row--1 {
  height: 158px;
}

.shelf-row--2 {
  margin-top: 28px;
  height: 164px;
}

.shelf-wood {
  position: absolute;
  top: 0;
  left: -38px;
  width: 426px;
  height: 210px;
  background-size: 100%;
  background-repeat: no-repeat;
  background-position: bottom left;
  pointer-events: none;
}

.shelf-row--2 .shelf-wood {
  height: 216px;
}

.loc {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: flex-end;
  z-index: 2;
}

.slot--center {
  display: flex;
  justify-content: center;
  align-items: flex-end;
}

.shelf-book {
  position: relative;
  display: block;
  padding: 0;
  border: none;
  border-radius: 2px 4px 4px 2px;
  background: #fff;
  overflow: hidden;
  cursor: pointer;
  box-shadow: 2px 4px 10px rgba(0, 0, 0, 0.55);
  transform: translate3d(0, 0, 0) scale3d(1, 1, 1);
  transition: transform 0.12s ease-out, box-shadow 0.12s ease-out;
}

.shelf-book:hover,
.shelf-book:focus-visible {
  outline: none;
  z-index: 3;
  transform: scale3d(1.1, 1.1, 1) translate3d(0, -5px, 0);
  box-shadow: 4px 10px 18px rgba(0, 0, 0, 0.6);
}

.shelf-book--hidden {
  visibility: hidden;
}

.shelf-book-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  user-select: none;
}

.shelf-book-spine {
  position: absolute;
  inset: 0 auto 0 0;
  width: 8px;
  background: linear-gradient(
    to right,
    rgba(0, 0, 0, 0.25) 0%,
    rgba(255, 255, 255, 0.22) 38%,
    rgba(0, 0, 0, 0.12) 65%,
    rgba(0, 0, 0, 0) 100%
  );
  pointer-events: none;
}

.suggestion {
  margin-top: 8px;
  font-size: 12px;
  color: #6b7280;
  text-align: center;
  line-height: 32px;
}

.lab-entry-wrap {
  margin-top: 6px;
  display: flex;
  justify-content: center;
}

.lab-entry-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  border-radius: 999px;
  border: 1px solid rgba(56, 168, 255, 0.55);
  background: linear-gradient(135deg, rgba(10, 26, 56, 0.92), rgba(14, 42, 88, 0.88));
  color: #eef6ff;
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 0.4px;
  cursor: pointer;
  box-shadow:
    0 4px 16px rgba(10, 40, 96, 0.28),
    0 0 14px rgba(56, 189, 248, 0.22);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease;
}

.lab-entry-btn:hover {
  transform: translateY(-2px);
  border-color: rgba(98, 212, 255, 0.92);
  box-shadow:
    0 8px 22px rgba(14, 60, 140, 0.38),
    0 0 22px rgba(56, 189, 248, 0.42);
}

.lab-entry-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #5eead4;
  filter: drop-shadow(0 0 6px rgba(72, 218, 255, 0.75));
}

.lab-entry-arrow {
  color: #7dd3fc;
  transition: transform 0.18s ease;
}

.lab-entry-btn:hover .lab-entry-arrow {
  transform: translateX(3px);
}

/* 居中书架退场动画：向中心微缩淡出 */
.shelf-stage--preview {
  pointer-events: none;
}

.shelf-stage--preview .bookshelf {
  opacity: 0;
  transform: scale3d(0.6, 0.6, 1);
}

.shelf-stage--no-transition .bookshelf {
  transition: none !important;
}

.shelf-stage--no-transform .bookshelf {
  transform: scale3d(1, 1, 1) !important;
}

@media (max-width: 480px) {
  .shelf-stage {
    padding: 16px 12px;
  }

  .bookshelf {
    width: 340px;
  }

  .shelf {
    width: 340px;
    height: 330px;
  }

  .shelf-row {
    width: 288px;
    margin-left: 26px;
  }

  .shelf-row--1 {
    height: 126px;
  }

  .shelf-row--2 {
    margin-top: 22px;
    height: 132px;
  }

  .shelf-wood {
    left: -30px;
    width: 340px;
    height: 168px;
  }

  .shelf-row--2 .shelf-wood {
    height: 172px;
  }
}
</style>

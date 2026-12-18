<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import wallBookshelfUrl from '@/assets/wall-bookshelf.png';

const {
  title,
  pageCount,
  coverUrl,
  aspectRatio = 0.7,
  isPreview = false,
  bookHidden = false,
  noTransition = false,
  noTransform = false,
} = defineProps<{
  title: string;
  pageCount: number;
  coverUrl: string;
  aspectRatio?: number;
  isPreview?: boolean;
  bookHidden?: boolean;
  noTransition?: boolean;
  noTransform?: boolean;
}>();

const emit = defineEmits<{
  open: [];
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
      <div class="details">
        <span class="badge">OpenLeaf · 仿真翻页阅读器</span>
        <h1 class="book-title">{{ title }}</h1>
        <ul class="feature-list">
          <li class="feature-item">高清 PDF 全文 · 共 {{ pageCount }} 页</li>
          <li class="feature-item">物理软封面卷曲与书脊中缝光影</li>
          <li class="feature-item">支持拖拽页角、目录检索与缩略图跳转</li>
        </ul>
        <div class="actions">
          <button type="button" class="open-btn" @click="emit('open')">
            开始阅读
          </button>
        </div>
      </div>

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
                  :aria-label="`打开《${title}》`"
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
        <div class="suggestion">↑ 点击书架上的书籍或「开始阅读」打开书本</div>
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
  width: min(1000px, 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 48px;
}

.details {
  flex: 1;
  min-width: 0;
  max-width: 440px;
  color: #2c3440;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.85);
  transition: transform 0.95s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.8s ease;
}

.badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(98, 132, 60, 0.12);
  border: 1px solid rgba(98, 132, 60, 0.28);
  color: #4b6b29;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.4px;
}

.book-title {
  margin: 18px 0 16px;
  font-size: clamp(26px, 3.2vw, 36px);
  font-weight: 600;
  line-height: 1.25;
  color: #252b34;
}

.feature-list {
  list-style: none;
  margin: 0 0 28px;
  padding: 0;
}

.feature-item {
  position: relative;
  padding-left: 20px;
  font-size: 15px;
  line-height: 30px;
  color: #4b5563;
}

.feature-item::before {
  content: '✓';
  position: absolute;
  left: 0;
  color: #5b7e32;
  font-weight: 700;
}

.actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.open-btn {
  padding: 9px 28px;
  border: 1px solid #4d682b;
  border-radius: 22px;
  background: linear-gradient(180deg, #82a353 0%, #62843c 50%, #5b7e32 51%, #476928 100%);
  box-shadow: inset 0 1px 1px #9ecf7a, inset 0 -1px 1px #355828, 0 3px 10px rgba(0, 0, 0, 0.2);
  color: #fff;
  font-size: 16px;
  font-weight: 500;
  letter-spacing: 0.5px;
  text-shadow: 0 -1px 0 #3d561f;
  cursor: pointer;
  transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
}

.open-btn:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
  box-shadow: inset 0 1px 1px #9ecf7a, inset 0 -1px 1px #355828, 0 5px 14px rgba(0, 0, 0, 0.25);
}

.open-btn:active {
  transform: translateY(0);
  background: linear-gradient(180deg, #577330 0%, #4c5b35 100%);
}

.bookshelf {
  flex: none;
  width: 426px;
  transition: transform 0.95s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.8s ease;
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

/* Turn.js 经典退场动画：左侧文字右移微缩淡出，右侧书架左移半缩淡出 */
.shelf-stage--preview {
  pointer-events: none;
}

.shelf-stage--preview .details {
  opacity: 0;
  transform: translate3d(20px, 0, 0) scale3d(0.9, 0.9, 1);
}

.shelf-stage--preview .bookshelf {
  opacity: 0;
  transform: translate3d(-100px, 0, 0) scale3d(0.5, 0.5, 1);
}

.shelf-stage--no-transition .details,
.shelf-stage--no-transition .bookshelf {
  transition: none !important;
}

.shelf-stage--no-transform .bookshelf {
  transform: scale3d(1, 1, 1) !important;
}

@media (max-width: 900px) {
  .shelf-center {
    flex-direction: column;
    justify-content: center;
    gap: 24px;
    text-align: center;
  }

  .details {
    max-width: 100%;
  }

  .feature-list {
    display: inline-block;
    text-align: left;
    margin-bottom: 20px;
  }

  .actions {
    justify-content: center;
  }

  .bookshelf {
    transform-origin: center top;
  }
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

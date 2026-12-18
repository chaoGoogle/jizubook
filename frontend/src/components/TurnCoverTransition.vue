<script setup lang="ts">
import { computed } from 'vue';
import pagesDepthUrl from '@/assets/pages-depth.png';

export interface SpreadRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const {
  active,
  mode,
  started,
  alreadyClosed = false,
  hostRect,
  flyTransform,
  frontCoverUrl,
  insideFrontUrl,
  rightPageUrl,
} = defineProps<{
  active: boolean;
  mode: 'opening' | 'closing';
  started: boolean;
  alreadyClosed?: boolean;
  hostRect: SpreadRect | null;
  flyTransform: string;
  frontCoverUrl: string;
  insideFrontUrl: string;
  rightPageUrl: string;
}>();

const zoomStyle = computed(() => {
  if (!hostRect) return undefined;
  let transform: string;
  if (mode === 'opening') {
    transform = started ? 'translate3d(0px, 0px, 0px) scale(1)' : flyTransform;
  } else if (alreadyClosed) {
    // 书本已处于合上封面居中态：右半侧封面需先左移 width/4 对齐居中封面，再直接飞回书架
    const centeredClosed = `translate3d(${(-hostRect.width / 4).toFixed(1)}px, 0px, 0px) scale(1)`;
    transform = started ? flyTransform : centeredClosed;
  } else {
    transform = started ? flyTransform : 'translate3d(0px, 0px, 0px) scale(1)';
  }

  return {
    left: `${hostRect.left}px`,
    top: `${hostRect.top}px`,
    width: `${hostRect.width}px`,
    height: `${hostRect.height}px`,
    transform,
  };
});

const leafStyle = computed(() => {
  let angle: number;
  if (mode === 'opening') {
    angle = started ? -180 : 0;
  } else if (alreadyClosed) {
    // 书本已合上：保持 0deg 合拢态直接飞回书架，不再重新打开
    angle = 0;
  } else {
    angle = started ? 0 : -180;
  }

  return {
    transform: `rotateY(${angle}deg)`,
  };
});

const depthStyle = computed(() => ({
  backgroundImage: `url(${pagesDepthUrl})`,
}));
</script>

<template>
  <div v-if="active && hostRect" class="turn-stage" aria-hidden="true">
    <div
      class="turn-zoom"
      :class="{ 'turn-zoom--animate': started }"
      :style="zoomStyle"
    >
      <!-- 右半侧底层书页与书页厚度（已合上返回书架时不显示，打开/合书时随 3D 封面显隐） -->
      <div v-if="!(mode === 'closing' && alreadyClosed)" class="turn-right-base">
        <div class="turn-right-board"></div>
        <div class="turn-right-depth" :style="depthStyle"></div>
        <img class="turn-img" :src="rightPageUrl" alt="" draggable="false" />
        <div class="turn-gutter turn-gutter--right"></div>
      </div>

      <!-- Turn.js 经典 3D 精装硬壳封面（perspective: 2000px + rotateY 0deg <-> -180deg） -->
      <div class="turn-perspective">
        <div
          class="turn-leaf"
          :class="{ 'turn-leaf--animate': started }"
          :style="leafStyle"
        >
          <div class="turn-face turn-face--front">
            <img class="turn-img" :src="frontCoverUrl" alt="" draggable="false" />
            <div class="turn-cover-crease"></div>
          </div>
          <div class="turn-face turn-face--back">
            <img class="turn-img" :src="insideFrontUrl" alt="" draggable="false" />
            <div class="turn-gutter turn-gutter--left"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.turn-stage {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 30;
  overflow: hidden;
}

.turn-zoom {
  position: absolute;
  transform-origin: center center;
  will-change: transform;
}

.turn-zoom--animate {
  transition: transform 1s ease;
}

.turn-right-base {
  position: absolute;
  top: 0;
  left: 50%;
  width: 50%;
  height: 100%;
  background: #fbf8f1;
  box-shadow: 4px 10px 24px rgba(0, 0, 0, 0.18);
}

.turn-right-board {
  position: absolute;
  top: -7px;
  right: -16px;
  bottom: -7px;
  left: 0;
  border-radius: 0 2px 2px 0;
  background: linear-gradient(180deg, #fafaf8 0%, #f1f1ee 50%, #e7e7e4 100%);
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-left: 0;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
  z-index: -2;
}

.turn-right-depth {
  position: absolute;
  top: -1px;
  right: -14px;
  bottom: -1px;
  width: 14px;
  background-repeat: repeat-y;
  background-size: auto 100%;
  background-position: right center;
  z-index: -1;
}

.turn-perspective {
  position: absolute;
  inset: 0;
  perspective: 2000px;
  perspective-origin: 50% 50%;
}

.turn-leaf {
  position: absolute;
  top: 0;
  left: 50%;
  width: 50%;
  height: 100%;
  transform-origin: left center;
  transform-style: preserve-3d;
  will-change: transform;
}

.turn-leaf--animate {
  transition: transform 1s ease-in-out;
}

.turn-face {
  position: absolute;
  inset: 0;
  background: #fbf8f1;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
}

.turn-face--front {
  transform: rotateY(0deg);
  box-shadow: 2px 6px 20px rgba(0, 0, 0, 0.28);
}

.turn-face--back {
  transform: rotateY(180deg);
  box-shadow: -4px 10px 24px rgba(0, 0, 0, 0.18);
}

.turn-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #fff;
  pointer-events: none;
  user-select: none;
}

.turn-cover-crease {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to right,
    rgba(0, 0, 0, 0.22) 0%,
    rgba(0, 0, 0, 0.06) 1.6%,
    rgba(255, 255, 255, 0.2) 2.4%,
    rgba(0, 0, 0, 0.14) 3.1%,
    rgba(255, 255, 255, 0.08) 4%,
    rgba(0, 0, 0, 0) 7%
  );
  pointer-events: none;
}

.turn-gutter {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.turn-gutter--left {
  background: linear-gradient(
    to left,
    rgba(12, 10, 8, 0.34) 0%,
    rgba(18, 15, 12, 0.22) 1.5%,
    rgba(24, 20, 16, 0.12) 4.5%,
    rgba(255, 255, 255, 0.1) 14%,
    rgba(255, 255, 255, 0) 20%
  );
}

.turn-gutter--right {
  background: linear-gradient(
    to right,
    rgba(12, 10, 8, 0.3) 0%,
    rgba(18, 15, 12, 0.18) 1.5%,
    rgba(24, 20, 16, 0.09) 4.5%,
    rgba(255, 255, 255, 0.12) 14%,
    rgba(255, 255, 255, 0) 20%
  );
}
</style>

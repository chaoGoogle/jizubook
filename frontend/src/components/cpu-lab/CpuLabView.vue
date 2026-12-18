<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue';
import {
  LAYER_CALLOUTS,
  MOTHERBOARD_MODAL_DATA,
  SIDEBAR_MODULES,
  SIDEBAR_ORDER,
  type LayerId,
  type ModuleId,
} from '@/cpu-lab/cpuContent';
import { CpuSceneManager } from '@/cpu-lab/CpuSceneManager';
import CpuCalloutOverlay from './CpuCalloutOverlay.vue';
import CpuDetailModal, { type DetailTabId } from './CpuDetailModal.vue';
import CpuLabIcon from './CpuLabIcon.vue';

const emit = defineEmits<{
  back: [];
  home: [];
}>();

const viewportRef = useTemplateRef<HTMLDivElement>('viewportEl');
const calloutRef = useTemplateRef<InstanceType<typeof CpuCalloutOverlay>>('calloutEl');

let sceneManager: CpuSceneManager | null = null;

const activeModule = shallowRef<ModuleId | null>('overview');
const activeLayer = shallowRef<LayerId | null>(null);

const autoRotate = shallowRef(false);
const zoomedIn = shallowRef(false);
const panMode = shallowRef(false);
const explodeFactor = shallowRef(1);
const showExplodeSlider = shallowRef(false);

const mbImgError = shallowRef(false);
const mbModalOpen = shallowRef(false);
const detailModalOpen = shallowRef(false);
const detailTab = shallowRef<DetailTabId>('overview');

const currentInfo = computed(() => {
  if (activeLayer.value) {
    const layerMeta = LAYER_CALLOUTS.find((l) => l.id === activeLayer.value);
    if (layerMeta) return layerMeta.info;
  }
  return SIDEBAR_MODULES[activeModule.value ?? 'overview'];
});

const activeBreadcrumbSubLabel = computed(() => {
  if (activeLayer.value) {
    return LAYER_CALLOUTS.find((l) => l.id === activeLayer.value)?.label ?? null;
  }
  if (activeModule.value && activeModule.value !== 'overview') {
    return SIDEBAR_MODULES[activeModule.value].navLabel;
  }
  return null;
});

const isExploded = computed(() => explodeFactor.value > 0.1);
const explodePercent = computed(() => Math.round(explodeFactor.value * 100));

function handleSelectModule(id: ModuleId) {
  activeLayer.value = null;
  activeModule.value = id;
  zoomedIn.value = false;

  const mod = SIDEBAR_MODULES[id];
  sceneManager?.setHighlightLayers(mod.highlightLayers);
  sceneManager?.focusCamera(mod.camera);
}

function handleSelectLayer(layerId: LayerId) {
  activeModule.value = null;
  activeLayer.value = layerId;
  zoomedIn.value = false;

  const meta = LAYER_CALLOUTS.find((l) => l.id === layerId);
  if (meta) {
    sceneManager?.setHighlightLayers(meta.info.highlightLayers);
    sceneManager?.focusCamera(meta.info.camera);
  }
}

function handleInspectLayer(layerId: LayerId) {
  if (activeModule.value && activeModule.value !== 'overview') {
    detailTab.value = activeModule.value;
  } else {
    detailTab.value = layerId;
  }
  detailModalOpen.value = true;
}

function handleToggleAutoRotate() {
  const next = !autoRotate.value;
  autoRotate.value = next;
  sceneManager?.setAutoRotate(next);
  if (next) {
    panMode.value = false;
    sceneManager?.setPanMode(false);
  }
}

function handleToggleZoom() {
  const next = !zoomedIn.value;
  zoomedIn.value = next;
  sceneManager?.toggleZoom(next);
}

function handleTogglePanMode() {
  const next = !panMode.value;
  panMode.value = next;
  sceneManager?.setPanMode(next);
  if (next) {
    autoRotate.value = false;
    sceneManager?.setAutoRotate(false);
  }
}

function handleToggleExplode() {
  const next = explodeFactor.value > 0.5 ? 0 : 1;
  explodeFactor.value = next;
  sceneManager?.setExplodeTarget(next);
}

function handleExplodeInput(e: Event) {
  const target = e.target as HTMLInputElement;
  const val = Number(target.value) / 100;
  explodeFactor.value = val;
  sceneManager?.setExplodeTarget(val);
}

function handleReset() {
  activeLayer.value = null;
  activeModule.value = 'overview';
  autoRotate.value = false;
  zoomedIn.value = false;
  panMode.value = false;
  explodeFactor.value = 1;
  sceneManager?.resetView();
}

function handleGoHome() {
  emit('home');
  emit('back');
}

function handleBack() {
  emit('back');
}

function onWindowKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (detailModalOpen.value) {
      detailModalOpen.value = false;
    } else if (mbModalOpen.value) {
      mbModalOpen.value = false;
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', onWindowKeydown);
  const container = viewportRef.value;
  if (!container) return;

  sceneManager = new CpuSceneManager(container, {
    onProjectionUpdate: (frame) => {
      calloutRef.value?.updateFrame(frame);
    },
  });
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onWindowKeydown);
  sceneManager?.dispose();
  sceneManager = null;
});
</script>

<template>
  <div class="lab-root">
    <!-- Full-screen Three.js 3D Stage -->
    <div
      ref="viewportEl"
      class="three-viewport"
      aria-label="CPU 三维拆解交互视图"
    />

    <!-- Subtle edge vignette + ambient cyan radial aura -->
    <div class="viewport-vignette" aria-hidden="true" />

    <!-- Dynamic 3D-projected Callout Leader Lines & Corner Guides -->
    <CpuCalloutOverlay
      ref="calloutEl"
      :active-layer-id="activeLayer"
      :highlighted-layers="currentInfo.highlightLayers"
      @select-layer="handleSelectLayer"
      @inspect-layer="handleInspectLayer"
    />

    <!-- Sci-Fi HUD Overlay -->
    <div class="hud-layer">
      <!-- Top Bar -->
      <header class="top-bar">
        <!-- Top-Left Angled Sci-Fi Brand Banner -->
        <div
          class="brand-banner"
          role="button"
          tabindex="0"
          title="返回 CPU 总览"
          @click="handleReset"
          @keydown.enter.prevent="handleReset"
          @keydown.space.prevent="handleReset"
        >
          <div class="brand-icon-wrap" aria-hidden="true">
            <svg
              width="40"
              height="40"
              viewBox="0 0 48 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              class="brand-cpu-svg"
            >
              <!-- Outer pins -->
              <g stroke="#4de0ff" stroke-width="2.2" stroke-linecap="round">
                <line x1="16" y1="4" x2="16" y2="10" />
                <line x1="24" y1="4" x2="24" y2="10" />
                <line x1="32" y1="4" x2="32" y2="10" />

                <line x1="16" y1="38" x2="16" y2="44" />
                <line x1="24" y1="38" x2="24" y2="44" />
                <line x1="32" y1="38" x2="32" y2="44" />

                <line x1="4" y1="16" x2="10" y2="16" />
                <line x1="4" y1="24" x2="10" y2="24" />
                <line x1="4" y1="32" x2="10" y2="32" />

                <line x1="38" y1="16" x2="44" y2="16" />
                <line x1="38" y1="24" x2="44" y2="24" />
                <line x1="38" y1="32" x2="44" y2="32" />
              </g>

              <!-- Outer chip package -->
              <rect
                x="11"
                y="11"
                width="26"
                height="26"
                rx="4.5"
                fill="rgba(18, 56, 112, 0.7)"
                stroke="#5eead4"
                stroke-width="2.2"
              />
              <!-- Inner core -->
              <rect
                x="17"
                y="17"
                width="14"
                height="14"
                rx="2.5"
                fill="rgba(56, 189, 248, 0.2)"
                stroke="#7dd3fc"
                stroke-width="1.8"
              />
              <!-- Core circuit dot -->
              <circle cx="21.5" cy="21.5" r="1.5" fill="#7dd3fc" />
              <circle cx="26.5" cy="26.5" r="1.5" fill="#7dd3fc" />
              <path
                d="M21.5 26.5H24V21.5H26.5"
                stroke="#7dd3fc"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </div>

          <div class="brand-text">
            <h1 class="brand-title">计算机组成原理</h1>
            <p class="brand-subtitle">3D 虚拟实验室</p>
          </div>
        </div>

        <!-- Top-Right Breadcrumb + Return Button -->
        <div class="top-right-controls">
          <nav class="breadcrumb-pill glass-panel" aria-label="面包屑导航">
            <button
              type="button"
              class="breadcrumb-link"
              title="返回书架首页"
              @click="handleGoHome"
            >
              <CpuLabIcon name="home" :size="15" class="breadcrumb-home-icon" />
              <span>首页</span>
            </button>
            <CpuLabIcon name="chevron-right" :size="14" class="breadcrumb-sep" />
            <button
              type="button"
              class="breadcrumb-link"
              @click="handleReset"
            >
              <span>CPU结构</span>
            </button>
            <CpuLabIcon name="chevron-right" :size="14" class="breadcrumb-sep" />
            <span
              :class="activeBreadcrumbSubLabel ? 'breadcrumb-link' : 'breadcrumb-current'"
              @click="activeBreadcrumbSubLabel ? handleReset() : undefined"
            >
              三维拆解展示
            </span>
            <template v-if="activeBreadcrumbSubLabel">
              <CpuLabIcon name="chevron-right" :size="14" class="breadcrumb-sep" />
              <span class="breadcrumb-current">{{ activeBreadcrumbSubLabel }}</span>
            </template>
          </nav>

          <button
            type="button"
            class="return-btn glass-panel"
            title="返回电子书"
            @click="handleBack"
          >
            <CpuLabIcon name="arrow-left" :size="16" />
            <span>返回</span>
          </button>
        </div>
      </header>

      <!-- Left Sidebar -->
      <aside class="left-sidebar glass-panel" aria-label="CPU 结构模块导航">
        <ul class="sidebar-list">
          <li
            v-for="id in SIDEBAR_ORDER"
            :key="id"
            class="sidebar-item-wrap"
          >
            <button
              type="button"
              class="sidebar-item"
              :class="{ 'is-active': activeModule === id }"
              :aria-current="activeModule === id ? 'page' : undefined"
              @click="handleSelectModule(id)"
            >
              <span class="sidebar-dot" aria-hidden="true" />
              <span class="sidebar-label">{{ SIDEBAR_MODULES[id].navLabel }}</span>
            </button>
          </li>
        </ul>
      </aside>

      <!-- Right Info Panel -->
      <aside class="right-info-panel glass-panel" aria-live="polite">
        <div class="info-panel-top-glow" aria-hidden="true" />

        <h2 class="info-title">{{ currentInfo.title }}</h2>
        <p class="info-desc">{{ currentInfo.description }}</p>

        <div class="info-section">
          <h3 class="info-subheading">{{ currentInfo.componentsHeading }}</h3>
          <ul class="info-feature-list">
            <li
              v-for="feat in currentInfo.components"
              :key="feat.label"
              class="info-feature-row"
            >
              <span
                class="info-badge"
                :class="`badge-${feat.color}`"
                aria-hidden="true"
              >
                <CpuLabIcon :name="feat.icon" :size="15" :stroke-width="2.1" />
              </span>
              <span class="info-feature-text">
                <strong class="info-feature-label">{{ feat.label }}</strong>：
                <span class="info-feature-desc">{{ feat.desc }}</span>
              </span>
            </li>
          </ul>
        </div>

        <div class="info-section">
          <h3 class="info-subheading">{{ currentInfo.principleHeading }}</h3>
          <p class="info-principle">{{ currentInfo.principle }}</p>
        </div>
      </aside>

      <!-- Bottom-Left Motherboard Position Card -->
      <button
        type="button"
        class="motherboard-card glass-panel"
        title="点击查看 CPU 在主板中的插槽安装与总线互联说明"
        @click="mbModalOpen = true"
      >
        <div class="motherboard-preview">
          <img
            v-if="!mbImgError"
            src="/images/motherboard-thumb.png?v=2"
            alt="CPU 在主板中的安装位置"
            class="motherboard-thumb-img"
            @error="mbImgError = true"
          />
          <svg
            v-else
            viewBox="0 0 240 140"
            class="motherboard-fallback-svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="cpuLabMbBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#162236" />
                <stop offset="100%" stop-color="#09111e" />
              </linearGradient>
              <linearGradient id="cpuLabVrmGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#334155" />
                <stop offset="100%" stop-color="#1e293b" />
              </linearGradient>
            </defs>
            <polygon
              points="28,16 218,32 232,126 12,118"
              fill="url(#cpuLabMbBg)"
              stroke="#335c8a"
              stroke-width="1.5"
            />
            <g stroke="rgba(56,168,255,0.22)" stroke-width="1">
              <line x1="40" y1="42" x2="195" y2="54" />
              <line x1="36" y1="68" x2="205" y2="82" />
              <line x1="32" y1="94" x2="210" y2="106" />
            </g>
            <polygon
              points="46,24 122,30 116,44 40,38"
              fill="url(#cpuLabVrmGrad)"
              stroke="#64748b"
              stroke-width="0.9"
            />
            <polygon
              points="32,44 50,46 42,96 24,94"
              fill="url(#cpuLabVrmGrad)"
              stroke="#64748b"
              stroke-width="0.9"
            />
            <g fill="#0f172a" stroke="#475569" stroke-width="1">
              <polygon points="154,38 162,39 156,94 148,93" />
              <polygon points="168,39 176,40 170,95 162,94" />
              <polygon points="182,40 190,41 184,96 176,95" />
              <polygon points="196,41 204,42 198,97 190,96" />
            </g>
            <polygon
              points="52,102 152,110 150,117 50,109"
              fill="#0f172a"
              stroke="#60a5fa"
              stroke-width="1"
            />
            <polygon
              points="74,48 134,53 128,96 68,91"
              fill="#94a3b8"
              fill-opacity="0.28"
              stroke="#cbd5e1"
              stroke-width="1.2"
            />
          </svg>

          <!-- Animated 3D-perspective holographic reticle over CPU socket -->
          <div class="socket-holo-overlay" aria-hidden="true">
            <div class="socket-holo-frame">
              <span class="holo-corner tl" />
              <span class="holo-corner tr" />
              <span class="holo-corner bl" />
              <span class="holo-corner br" />
              <div class="holo-chip-core">
                <CpuLabIcon name="cpu" :size="18" :stroke-width="2.2" />
              </div>
            </div>
          </div>
        </div>

        <div class="motherboard-caption">在主板中的位置</div>
      </button>

      <!-- Bottom Center Floating Control Pill -->
      <div class="bottom-control-wrap">
        <div
          class="bottom-control-pill glass-panel"
          role="toolbar"
          aria-label="3D 视图交互控制"
        >
          <button
            type="button"
            class="ctrl-btn"
            :class="{ 'is-active': autoRotate }"
            title="切换自动旋转（左键拖拽可自由旋转）"
            @click="handleToggleAutoRotate"
          >
            <CpuLabIcon
              name="rotate-cw"
              :size="17"
              :class="{ 'spin-slow': autoRotate }"
            />
            <span>旋转</span>
          </button>

          <button
            type="button"
            class="ctrl-btn"
            :class="{ 'is-active': zoomedIn }"
            title="切换近景特写 / 标准视角（滚轮可随时缩放）"
            @click="handleToggleZoom"
          >
            <CpuLabIcon name="zoom-in" :size="17" />
            <span>缩放</span>
          </button>

          <button
            type="button"
            class="ctrl-btn"
            :class="{ 'is-active': panMode }"
            title="切换左键平移视角模式"
            @click="handleTogglePanMode"
          >
            <CpuLabIcon name="move" :size="17" />
            <span>平移</span>
          </button>

          <div
            class="ctrl-explode-group"
            @mouseenter="showExplodeSlider = true"
            @mouseleave="showExplodeSlider = false"
          >
            <div
              v-if="showExplodeSlider"
              class="explode-slider-popover glass-panel"
            >
              <span class="explode-slider-label">
                拆解度 {{ explodePercent }}%
              </span>
              <input
                type="range"
                min="0"
                max="100"
                :value="explodePercent"
                class="explode-range-input"
                aria-label="CPU 拆解展开比例"
                @input="handleExplodeInput"
              />
            </div>

            <button
              type="button"
              class="ctrl-btn"
              :class="{ 'is-active': isExploded }"
              title="切换五层拆解视图 / 完整组装视图"
              @click="handleToggleExplode"
            >
              <CpuLabIcon name="layers" :size="17" />
              <span>拆解</span>
            </button>
          </div>

          <button
            type="button"
            class="ctrl-btn"
            title="重置视角、拆解状态与模块选择"
            @click="handleReset"
          >
            <CpuLabIcon name="rotate-ccw" :size="17" />
            <span>重置</span>
          </button>
        </div>
      </div>

      <!-- Motherboard Socket & Bus Topology Detail Modal -->
      <div
        v-if="mbModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mb-modal-title"
        @click="mbModalOpen = false"
      >
        <div class="modal-card glass-panel" @click.stop>
          <div class="modal-header">
            <div>
              <h2 id="mb-modal-title" class="modal-title">
                {{ MOTHERBOARD_MODAL_DATA.title }}
              </h2>
              <p class="modal-subtitle">
                {{ MOTHERBOARD_MODAL_DATA.subtitle }}
              </p>
            </div>
            <button
              type="button"
              class="modal-close-btn"
              aria-label="关闭弹窗"
              @click="mbModalOpen = false"
            >
              <CpuLabIcon name="x" :size="18" />
            </button>
          </div>

          <div class="modal-grid">
            <div
              v-for="sec in MOTHERBOARD_MODAL_DATA.sections"
              :key="sec.title"
              class="modal-section-card"
            >
              <div class="modal-section-head">
                <span class="modal-badge" :class="`badge-${sec.color}`">
                  {{ sec.badge }}
                </span>
                <h3 class="modal-section-title">{{ sec.title }}</h3>
              </div>
              <p class="modal-section-text">{{ sec.text }}</p>
            </div>
          </div>
        </div>
      </div>
      <!-- Exploded Structural Detail & Explanation Modal -->
      <CpuDetailModal
        :open="detailModalOpen"
        :active-tab="detailTab"
        @close="detailModalOpen = false"
        @update:active-tab="(tab) => (detailTab = tab)"
      />
    </div>
  </div>
</template>

<style scoped>
.lab-root {
  --cpu-font-sans: 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui,
    -apple-system, BlinkMacSystemFont, sans-serif;
  --glass-bg: rgba(10, 22, 46, 0.72);
  --glass-bg-strong: rgba(9, 20, 42, 0.84);
  --glass-border: rgba(56, 168, 255, 0.45);
  --glass-border-bright: rgba(96, 204, 255, 0.78);
  --text-primary: #f2f7ff;
  --text-secondary: #c6ddf6;
  --text-muted: #8ab4de;
  --cyan-glow: #38c0ff;

  position: fixed;
  inset: 0;
  z-index: 60;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  font-family: var(--cpu-font-sans);
  color: var(--text-primary);
  -webkit-font-smoothing: antialiased;
  user-select: none;
  background: radial-gradient(
    ellipse at 50% 56%,
    #0e264d 0%,
    #061226 48%,
    #020712 100%
  );
}

.lab-root *,
.lab-root *::before,
.lab-root *::after {
  box-sizing: border-box;
}

/* Three.js Canvas */
.three-viewport {
  position: absolute;
  inset: 0;
  z-index: 1;
  cursor: grab;
}

.three-viewport:active {
  cursor: grabbing;
}

.three-viewport :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}

/* Ambient edge vignette & blue floor glow */
.viewport-vignette {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background:
    radial-gradient(
      circle at 50% 54%,
      rgba(20, 118, 255, 0.04) 0%,
      rgba(4, 12, 28, 0.25) 60%,
      rgba(2, 6, 16, 0.72) 100%
    ),
    linear-gradient(
      180deg,
      rgba(3, 10, 24, 0.48) 0%,
      rgba(3, 10, 24, 0) 18%,
      rgba(3, 10, 24, 0) 82%,
      rgba(2, 8, 20, 0.55) 100%
    );
}

/* Shared Glassmorphism Surface */
.glass-panel {
  background: var(--glass-bg);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid var(--glass-border);
  box-shadow:
    inset 0 1px 0 rgba(135, 215, 255, 0.26),
    0 0 22px rgba(20, 124, 255, 0.2),
    0 12px 32px rgba(0, 6, 18, 0.55);
}

/* HUD Layer Container */
.hud-layer {
  position: absolute;
  inset: 0;
  z-index: 10;
  pointer-events: none;
}

/* ==================== TOP BAR ==================== */
.top-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  pointer-events: none;
}

/* Top-Left Angled Sci-Fi Brand Banner */
.brand-banner {
  position: relative;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 13px 46px 14px 20px;
  min-width: 315px;
  background: linear-gradient(
    115deg,
    rgba(11, 31, 68, 0.94) 0%,
    rgba(10, 26, 58, 0.86) 68%,
    rgba(8, 22, 48, 0.45) 100%
  );
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1.5px solid rgba(58, 178, 255, 0.58);
  border-right: 1px solid rgba(58, 178, 255, 0.35);
  border-bottom-right-radius: 34px;
  box-shadow:
    0 6px 26px rgba(10, 96, 220, 0.28),
    inset 0 -1px 12px rgba(48, 176, 255, 0.16);
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.brand-banner:hover {
  border-bottom-color: rgba(98, 212, 255, 0.85);
  box-shadow:
    0 6px 30px rgba(24, 145, 255, 0.38),
    inset 0 -1px 14px rgba(72, 198, 255, 0.24);
}

.brand-icon-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: radial-gradient(
    circle,
    rgba(40, 176, 255, 0.22) 0%,
    rgba(10, 32, 72, 0.1) 70%
  );
  filter: drop-shadow(0 0 8px rgba(64, 210, 255, 0.65));
}

.brand-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 1.4px;
  line-height: 1.22;
  color: #f5faff;
  text-shadow: 0 0 14px rgba(56, 168, 255, 0.4);
}

.brand-subtitle {
  margin: 2px 0 0;
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: 1.1px;
  color: #8cc2f2;
}

/* Top-Right Breadcrumb & Return Button */
.top-right-controls {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 20px 0 0;
}

.breadcrumb-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb-home-icon {
  color: #53c3ff;
  filter: drop-shadow(0 0 6px rgba(83, 195, 255, 0.65));
}

.breadcrumb-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: transparent;
  border: none;
  padding: 0;
  color: var(--text-secondary);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: color 0.18s ease;
}

.breadcrumb-link:hover {
  color: #ffffff;
}

.breadcrumb-sep {
  color: rgba(140, 188, 236, 0.6);
  flex-shrink: 0;
}

.breadcrumb-current {
  color: #f5faff;
  font-weight: 500;
}

.return-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  color: #eef6ff;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  border-color: rgba(66, 178, 255, 0.58);
  transition: all 0.2s ease;
}

.return-btn:hover {
  background: rgba(24, 72, 152, 0.78);
  border-color: rgba(108, 212, 255, 0.9);
  box-shadow: 0 0 18px rgba(42, 162, 255, 0.45);
}

/* ==================== LEFT SIDEBAR ==================== */
.left-sidebar {
  position: absolute;
  left: 18px;
  top: 124px;
  width: 196px;
  border-radius: 12px;
  padding: 8px 0;
  pointer-events: auto;
  overflow: hidden;
}

.sidebar-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sidebar-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 12px 18px;
  background: transparent;
  border: none;
  border-left: 3px solid transparent;
  color: #cfe3fa;
  font-family: inherit;
  font-size: 14.5px;
  font-weight: 400;
  letter-spacing: 0.4px;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
}

.sidebar-item:hover {
  background: rgba(34, 108, 224, 0.24);
  color: #ffffff;
}

.sidebar-item.is-active {
  background: linear-gradient(
    90deg,
    rgba(29, 111, 242, 0.95) 0%,
    rgba(29, 111, 242, 0.34) 100%
  );
  border-left-color: #5eeeff;
  color: #ffffff;
  font-weight: 600;
  box-shadow:
    inset 0 1px 0 rgba(160, 228, 255, 0.35),
    inset 0 -1px 0 rgba(36, 130, 255, 0.35);
}

.sidebar-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #3aa8ff;
  box-shadow: 0 0 8px rgba(58, 168, 255, 0.85);
  transition:
    transform 0.2s ease,
    background 0.2s ease,
    box-shadow 0.2s ease;
}

.sidebar-item.is-active .sidebar-dot {
  background: #6bf6ff;
  box-shadow:
    0 0 10px #6bf6ff,
    0 0 18px rgba(56, 224, 255, 0.9);
  transform: scale(1.18);
}

/* ==================== RIGHT INFO PANEL ==================== */
.right-info-panel {
  position: absolute;
  right: 20px;
  top: 98px;
  width: 298px;
  padding: 24px 22px 26px;
  border-radius: 14px;
  pointer-events: auto;
  overflow: hidden;
  border-color: rgba(66, 178, 255, 0.56);
}

.info-panel-top-glow {
  position: absolute;
  top: 0;
  left: 14%;
  right: 14%;
  height: 2px;
  background: linear-gradient(
    90deg,
    transparent,
    #63d8ff 50%,
    transparent
  );
  box-shadow: 0 0 14px rgba(84, 208, 255, 0.85);
}

.info-title {
  margin: 0 0 14px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.6px;
  color: #f7fbff;
  text-shadow: 0 0 12px rgba(56, 168, 255, 0.32);
}

.info-desc {
  margin: 0 0 22px;
  font-size: 13.8px;
  line-height: 1.72;
  color: #d6e7fa;
}

.info-section {
  margin-top: 18px;
}

.info-subheading {
  margin: 0 0 12px;
  font-size: 14.5px;
  font-weight: 700;
  color: #f2f8ff;
  letter-spacing: 0.4px;
}

.info-feature-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.info-feature-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13.4px;
  line-height: 1.48;
  color: #d4e6fa;
}

.info-badge {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.badge-teal {
  background: rgba(20, 184, 166, 0.22);
  border: 1px solid rgba(45, 212, 191, 0.65);
  color: #5eead4;
  box-shadow: 0 0 10px rgba(20, 184, 166, 0.25);
}

.badge-lime {
  background: rgba(132, 204, 22, 0.2);
  border: 1px solid rgba(163, 230, 53, 0.65);
  color: #bef264;
  box-shadow: 0 0 10px rgba(132, 204, 22, 0.22);
}

.badge-amber {
  background: rgba(245, 158, 11, 0.22);
  border: 1px solid rgba(251, 191, 36, 0.65);
  color: #fcd34d;
  box-shadow: 0 0 10px rgba(245, 158, 11, 0.24);
}

.badge-purple {
  background: rgba(139, 92, 246, 0.24);
  border: 1px solid rgba(167, 139, 250, 0.68);
  color: #c4b5fd;
  box-shadow: 0 0 10px rgba(139, 92, 246, 0.26);
}

.info-feature-label {
  color: #f3f9ff;
  font-weight: 600;
}

.info-feature-desc {
  color: #c9def6;
}

.info-principle {
  margin: 0;
  font-size: 13.6px;
  line-height: 1.72;
  color: #d6e7fa;
}

/* ==================== BOTTOM-LEFT MOTHERBOARD CARD ==================== */
.motherboard-card {
  position: absolute;
  left: 18px;
  bottom: 18px;
  width: 224px;
  border-radius: 10px;
  padding: 6px 6px 0;
  pointer-events: auto;
  cursor: pointer;
  overflow: hidden;
  border-color: rgba(66, 178, 255, 0.56);
  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
  text-align: center;
}

.motherboard-card:hover {
  transform: translateY(-2px);
  border-color: rgba(108, 214, 255, 0.9);
  box-shadow:
    0 0 24px rgba(42, 168, 255, 0.42),
    0 12px 28px rgba(0, 8, 22, 0.65);
}

.motherboard-preview {
  position: relative;
  width: 100%;
  height: 122px;
  border-radius: 6px;
  overflow: hidden;
  background: #081224;
}

.motherboard-thumb-img,
.motherboard-fallback-svg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.socket-holo-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.socket-holo-frame {
  position: relative;
  width: 54px;
  height: 44px;
  transform: translate(-6px, 2px) perspective(160px) rotateX(26deg) rotateZ(-8deg);
  border: 1.5px solid rgba(72, 220, 255, 0.85);
  border-radius: 5px;
  background: rgba(24, 152, 255, 0.18);
  box-shadow:
    0 0 16px rgba(56, 200, 255, 0.72),
    inset 0 0 12px rgba(72, 220, 255, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: holoPulse 2.4s ease-in-out infinite;
}

.holo-chip-core {
  color: #8ef2ff;
  filter: drop-shadow(0 0 6px #38d9ff);
  display: flex;
}

.holo-corner {
  position: absolute;
  width: 8px;
  height: 8px;
  border-color: #8af4ff;
  border-style: solid;
}

.holo-corner.tl {
  top: -3px;
  left: -3px;
  border-width: 2px 0 0 2px;
}
.holo-corner.tr {
  top: -3px;
  right: -3px;
  border-width: 2px 2px 0 0;
}
.holo-corner.bl {
  bottom: -3px;
  left: -3px;
  border-width: 0 0 2px 2px;
}
.holo-corner.br {
  bottom: -3px;
  right: -3px;
  border-width: 0 2px 2px 0;
}

@keyframes holoPulse {
  0%,
  100% {
    box-shadow:
      0 0 12px rgba(56, 200, 255, 0.6),
      inset 0 0 10px rgba(72, 220, 255, 0.35);
    opacity: 0.92;
  }
  50% {
    box-shadow:
      0 0 22px rgba(82, 232, 255, 0.95),
      inset 0 0 16px rgba(96, 236, 255, 0.65);
    opacity: 1;
  }
}

.motherboard-caption {
  padding: 8px 10px 9px;
  font-size: 13px;
  font-weight: 500;
  color: #e6f2ff;
  letter-spacing: 0.6px;
}

/* ==================== BOTTOM CENTER CONTROL PILL ==================== */
.bottom-control-wrap {
  position: absolute;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  pointer-events: auto;
}

.bottom-control-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(9, 22, 46, 0.8);
  border-color: rgba(66, 178, 255, 0.5);
}

.ctrl-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: #dcecff;
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.18s ease;
}

.ctrl-btn :deep(svg) {
  color: #6cc9ff;
}

.ctrl-btn:hover {
  background: rgba(34, 114, 236, 0.28);
  color: #ffffff;
}

.ctrl-btn.is-active {
  background: linear-gradient(
    180deg,
    rgba(32, 126, 255, 0.52) 0%,
    rgba(22, 86, 196, 0.42) 100%
  );
  border-color: rgba(98, 208, 255, 0.72);
  color: #ffffff;
  box-shadow: 0 0 14px rgba(42, 166, 255, 0.35);
}

.ctrl-btn.is-active :deep(svg) {
  color: #7df2ff;
}

.spin-slow {
  animation: spinSlow 3.6s linear infinite;
}

@keyframes spinSlow {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.ctrl-explode-group {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.explode-slider-popover {
  position: absolute;
  bottom: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
  padding: 9px 14px;
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 148px;
  background: var(--glass-bg-strong);
}

.explode-slider-label {
  font-size: 12px;
  color: #bde2ff;
  white-space: nowrap;
}

.explode-range-input {
  width: 124px;
  accent-color: #38c0ff;
  cursor: pointer;
}

/* ==================== MOTHERBOARD MODAL ==================== */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  pointer-events: auto;
  background: rgba(2, 8, 20, 0.72);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.modal-card {
  width: min(760px, 94vw);
  border-radius: 16px;
  padding: 24px 26px 26px;
  background: rgba(9, 20, 42, 0.92);
  border-color: rgba(78, 190, 255, 0.65);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(72, 168, 255, 0.25);
}

.modal-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #f5faff;
}

.modal-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: #8cbce8;
}

.modal-close-btn {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid rgba(76, 176, 255, 0.4);
  background: rgba(18, 44, 92, 0.5);
  color: #d8ecff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.18s ease;
}

.modal-close-btn:hover {
  background: rgba(42, 122, 232, 0.6);
  color: #ffffff;
}

.modal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.modal-section-card {
  padding: 15px 16px;
  border-radius: 10px;
  background: rgba(14, 32, 66, 0.65);
  border: 1px solid rgba(64, 162, 255, 0.26);
}

.modal-section-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.modal-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 5px;
}

.modal-section-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  color: #f0f7ff;
}

.modal-section-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: #c5dcf5;
}

@media (max-width: 960px) {
  .right-info-panel {
    width: 260px;
    padding: 18px 16px;
  }
  .left-sidebar {
    width: 172px;
  }
  .modal-grid {
    grid-template-columns: 1fr;
  }
}
</style>

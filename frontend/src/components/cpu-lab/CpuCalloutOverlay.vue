<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue';
import { LAYER_CALLOUTS, type LayerId } from '@/cpu-lab/cpuContent';
import type { ProjectionFrame } from '@/cpu-lab/CpuSceneManager';

const { activeLayerId, highlightedLayers } = defineProps<{
  activeLayerId: LayerId | null;
  highlightedLayers: LayerId[];
}>();

const emit = defineEmits<{
  selectLayer: [layerId: LayerId];
  inspectLayer: [layerId: LayerId];
}>();

const guideRefs: (SVGLineElement | null)[] = [null, null, null, null];
const lineRefs: Record<string, SVGLineElement | null> = {};
const startDotRefs: Record<string, SVGCircleElement | null> = {};
const endDotRefs: Record<string, SVGCircleElement | null> = {};
const labelRefs: Record<string, HTMLButtonElement | null> = {};
const hotspotRefs: Record<string, HTMLButtonElement | null> = {};

function setGuideRef(idx: number, el: Element | ComponentPublicInstance | null) {
  guideRefs[idx] = el as SVGLineElement | null;
}

function setLineRef(id: string, el: Element | ComponentPublicInstance | null) {
  lineRefs[id] = el as SVGLineElement | null;
}

function setStartDotRef(id: string, el: Element | ComponentPublicInstance | null) {
  startDotRefs[id] = el as SVGCircleElement | null;
}

function setEndDotRef(id: string, el: Element | ComponentPublicInstance | null) {
  endDotRefs[id] = el as SVGCircleElement | null;
}

function setLabelRef(id: string, el: Element | ComponentPublicInstance | null) {
  labelRefs[id] = el as HTMLButtonElement | null;
}

function setHotspotRef(id: string, el: Element | ComponentPublicInstance | null) {
  hotspotRefs[id] = el as HTMLButtonElement | null;
}

function hasFocusSelection(): boolean {
  return activeLayerId !== null || highlightedLayers.length > 0;
}

function isEmphasized(id: LayerId): boolean {
  return activeLayerId === id || highlightedLayers.includes(id);
}

function updateFrame(frame: ProjectionFrame): void {
  const vw = window.innerWidth;
  const guideOpacity = Math.max(0, (frame.explodeFactor - 0.08) / 0.92) * 0.36;

  // Update 4 corner vertical dashed alignment guides
  for (let i = 0; i < 4; i++) {
    const el = guideRefs[i];
    const g = frame.guides[i];
    if (!el) continue;
    if (!g || !g.visible || guideOpacity < 0.01) {
      el.setAttribute('opacity', '0');
    } else {
      el.setAttribute('x1', g.x1.toFixed(1));
      el.setAttribute('y1', g.y1.toFixed(1));
      el.setAttribute('x2', g.x2.toFixed(1));
      el.setAttribute('y2', g.y2.toFixed(1));
      el.setAttribute('opacity', guideOpacity.toFixed(3));
    }
  }

  // Compute clean aligned left column X for callout labels
  const minAnchorX = frame.callouts.reduce(
    (acc, c) => (c.visible ? Math.min(acc, c.x) : acc),
    vw * 0.42
  );
  const labelRightX = Math.max(252, Math.min(minAnchorX - 68, vw * 0.3));
  const calloutOpacity = Math.max(0, (frame.explodeFactor - 0.05) / 0.45);
  const clampedOpacity = Math.min(1, calloutOpacity);

  for (const c of frame.callouts) {
    const line = lineRefs[c.id];
    const startDot = startDotRefs[c.id];
    const endDot = endDotRefs[c.id];
    const btn = labelRefs[c.id];

    const show = c.visible && clampedOpacity > 0.02 && c.x > labelRightX + 24;
    if (!show) {
      if (line) line.setAttribute('opacity', '0');
      if (startDot) startDot.setAttribute('opacity', '0');
      if (endDot) endDot.setAttribute('opacity', '0');
      if (btn) {
        btn.style.opacity = '0';
        btn.style.pointerEvents = 'none';
      }
      continue;
    }

    const startX = labelRightX + 10;
    const endX = c.x - 4;
    const y = c.y;

    if (line) {
      line.setAttribute('x1', startX.toFixed(1));
      line.setAttribute('y1', y.toFixed(1));
      line.setAttribute('x2', endX.toFixed(1));
      line.setAttribute('y2', y.toFixed(1));
      line.setAttribute('opacity', (clampedOpacity * 0.85).toFixed(3));
    }
    if (startDot) {
      startDot.setAttribute('cx', startX.toFixed(1));
      startDot.setAttribute('cy', y.toFixed(1));
      startDot.setAttribute('opacity', clampedOpacity.toFixed(3));
    }
    if (endDot) {
      endDot.setAttribute('cx', endX.toFixed(1));
      endDot.setAttribute('cy', y.toFixed(1));
      endDot.setAttribute('opacity', clampedOpacity.toFixed(3));
    }
    if (btn) {
      btn.style.opacity = clampedOpacity.toFixed(3);
      btn.style.pointerEvents = clampedOpacity > 0.35 ? 'auto' : 'none';
      btn.style.transform = `translate3d(${(labelRightX - 110).toFixed(1)}px, ${(y - 14).toFixed(1)}px, 0)`;
    }
  }

  // Update pulsing bright-white 3D hotspot buttons on each CPU layer
  const focusMode = hasFocusSelection();
  for (const h of frame.hotspots) {
    const btn = hotspotRefs[h.id];
    if (!btn) continue;

    const layerAllowed = !focusMode || isEmphasized(h.id);
    const show = h.visible && layerAllowed && clampedOpacity > 0.12;
    if (!show) {
      btn.style.opacity = '0';
      btn.style.pointerEvents = 'none';
      continue;
    }

    btn.style.opacity = clampedOpacity.toFixed(3);
    btn.style.pointerEvents = clampedOpacity > 0.3 ? 'auto' : 'none';
    btn.style.transform = `translate3d(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px, 0)`;
  }
}

defineExpose({
  updateFrame,
});
</script>

<template>
  <div class="callout-overlay-layer" aria-label="CPU 物理结构标注">
    <svg class="callout-svg" width="100%" height="100%">
      <defs>
        <filter id="cpuLabDotGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <!-- 4 translucent vertical dashed corner alignment guides -->
      <line
        v-for="idx in 4"
        :key="`guide-${idx - 1}`"
        :ref="(el) => setGuideRef(idx - 1, el)"
        stroke="rgba(98, 202, 255, 0.85)"
        stroke-width="1"
        stroke-dasharray="4 4"
        opacity="0"
      />

      <!-- 5 horizontal callout leader lines + glowing anchor dots -->
      <g v-for="item in LAYER_CALLOUTS" :key="item.id">
        <line
          :ref="(el) => setLineRef(item.id, el)"
          :stroke="
            isEmphasized(item.id)
              ? 'rgba(92, 225, 255, 0.95)'
              : 'rgba(218, 236, 255, 0.78)'
          "
          :stroke-width="isEmphasized(item.id) ? '1.6' : '1.15'"
          opacity="0"
        />
        <circle
          :ref="(el) => setStartDotRef(item.id, el)"
          :r="isEmphasized(item.id) ? '3.4' : '2.7'"
          :fill="isEmphasized(item.id) ? '#5ce1ff' : '#ffffff'"
          filter="url(#cpuLabDotGlow)"
          opacity="0"
        />
        <circle
          :ref="(el) => setEndDotRef(item.id, el)"
          :r="isEmphasized(item.id) ? '3.6' : '2.9'"
          :fill="isEmphasized(item.id) ? '#5ce1ff' : '#ffffff'"
          filter="url(#cpuLabDotGlow)"
          opacity="0"
        />
      </g>
    </svg>

    <!-- Clickable crisp white callout labels -->
    <button
      v-for="item in LAYER_CALLOUTS"
      :key="item.id"
      :ref="(el) => setLabelRef(item.id, el)"
      type="button"
      class="callout-label-btn"
      :class="{ 'is-active': isEmphasized(item.id) }"
      style="opacity: 0; pointer-events: none"
      @click="emit('selectLayer', item.id)"
    >
      {{ item.label }}
    </button>

    <!-- Continuous pulsing bright-white 3D hotspot buttons -->
    <button
      v-for="item in LAYER_CALLOUTS"
      :key="`hotspot-${item.id}`"
      :ref="(el) => setHotspotRef(item.id, el)"
      type="button"
      class="hotspot-btn"
      :class="{
        'is-focused': hasFocusSelection() && isEmphasized(item.id),
        'is-overview': !hasFocusSelection(),
      }"
      :aria-label="`查看 ${item.label} 内部拆解讲解`"
      :title="`点击查看「${item.label}」拆解讲解`"
      style="opacity: 0; pointer-events: none"
      @click.stop="emit('inspectLayer', item.id)"
    >
      <span class="hotspot-ring hotspot-ring-outer" aria-hidden="true" />
      <span class="hotspot-ring hotspot-ring-inner" aria-hidden="true" />
      <span class="hotspot-core" aria-hidden="true">
        <svg
          width="11"
          height="11"
          viewBox="0 0 12 12"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          class="hotspot-plus"
        >
          <path
            d="M6 2.2V9.8M2.2 6H9.8"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
          />
        </svg>
      </span>
      <span class="hotspot-tag">
        <span class="hotspot-tag-dot" aria-hidden="true" />
        <span>查看拆解讲解</span>
      </span>
    </button>
  </div>
</template>

<style scoped>
.callout-overlay-layer {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  overflow: hidden;
}

.callout-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.callout-label-btn {
  position: absolute;
  top: 0;
  left: 0;
  width: 108px;
  text-align: right;
  background: transparent;
  border: none;
  color: #f4f9ff;
  font-family: var(--cpu-font-sans);
  font-size: 14.5px;
  font-weight: 500;
  letter-spacing: 0.4px;
  line-height: 28px;
  padding: 0 2px;
  cursor: pointer;
  text-shadow:
    0 1px 8px rgba(0, 10, 28, 0.95),
    0 0 14px rgba(32, 160, 255, 0.45);
  transition:
    color 0.18s ease,
    text-shadow 0.18s ease;
  will-change: transform, opacity;
}

.callout-label-btn:hover,
.callout-label-btn.is-active {
  color: #63e6ff;
  text-shadow:
    0 0 12px rgba(72, 215, 255, 0.9),
    0 1px 6px rgba(0, 10, 28, 0.95);
}

/* ==================== PULSING BRIGHT-WHITE 3D HOTSPOT BUTTONS ==================== */
.hotspot-btn {
  position: absolute;
  top: 0;
  left: 0;
  margin-left: -14px;
  margin-top: -14px;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  background: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 8;
  will-change: transform, opacity;
}

.hotspot-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1.6px solid rgba(255, 255, 255, 0.95);
  box-shadow:
    0 0 12px rgba(255, 255, 255, 0.9),
    inset 0 0 8px rgba(255, 255, 255, 0.45);
  pointer-events: none;
}

.hotspot-ring-outer {
  animation: whitePulseOuter 2.1s cubic-bezier(0.22, 0.61, 0.36, 1) infinite;
}

.hotspot-ring-inner {
  animation: whitePulseInner 2.1s cubic-bezier(0.22, 0.61, 0.36, 1) 0.7s infinite;
}

.hotspot-core {
  position: relative;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  color: #0b1b36;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow:
    0 0 10px #ffffff,
    0 0 22px rgba(255, 255, 255, 0.9),
    0 0 38px rgba(210, 235, 255, 0.6);
  animation: whiteCoreBreathe 1.8s ease-in-out infinite;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.hotspot-plus {
  display: block;
}

.hotspot-btn.is-overview .hotspot-core {
  width: 14px;
  height: 14px;
  box-shadow:
    0 0 8px #ffffff,
    0 0 16px rgba(255, 255, 255, 0.78),
    0 0 28px rgba(210, 235, 255, 0.48);
}

.hotspot-btn.is-overview .hotspot-plus {
  width: 9px;
  height: 9px;
}

.hotspot-btn.is-focused .hotspot-core {
  width: 22px;
  height: 22px;
  box-shadow:
    0 0 12px #ffffff,
    0 0 26px rgba(255, 255, 255, 0.95),
    0 0 44px rgba(210, 235, 255, 0.72);
}

.hotspot-btn:hover .hotspot-core {
  transform: scale(1.18);
  box-shadow:
    0 0 14px #ffffff,
    0 0 30px rgba(255, 255, 255, 1),
    0 0 50px rgba(220, 240, 255, 0.85);
}

.hotspot-tag {
  position: absolute;
  left: calc(100% + 10px);
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(10, 20, 38, 0.82);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.82);
  color: #ffffff;
  font-family: var(--cpu-font-sans);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
  white-space: nowrap;
  box-shadow:
    0 0 14px rgba(255, 255, 255, 0.45),
    0 4px 16px rgba(0, 8, 22, 0.6);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.2s ease, background-color 0.2s ease;
}

.hotspot-btn.is-focused .hotspot-tag {
  opacity: 1;
  pointer-events: auto;
  animation: tagGlowPulse 2.2s ease-in-out infinite;
}

.hotspot-btn.is-overview:hover .hotspot-tag,
.hotspot-btn.is-focused:hover .hotspot-tag {
  opacity: 1;
  background: rgba(20, 36, 66, 0.94);
  border-color: #ffffff;
  box-shadow:
    0 0 20px rgba(255, 255, 255, 0.72),
    0 4px 18px rgba(0, 8, 22, 0.7);
}

.hotspot-tag-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 0 8px #ffffff;
  flex-shrink: 0;
}

@keyframes whitePulseOuter {
  0% {
    transform: scale(0.72);
    opacity: 0.95;
  }
  70% {
    transform: scale(2.15);
    opacity: 0.18;
  }
  100% {
    transform: scale(2.45);
    opacity: 0;
  }
}

@keyframes whitePulseInner {
  0% {
    transform: scale(0.65);
    opacity: 0.85;
  }
  70% {
    transform: scale(1.75);
    opacity: 0.2;
  }
  100% {
    transform: scale(2.05);
    opacity: 0;
  }
}

@keyframes whiteCoreBreathe {
  0%,
  100% {
    opacity: 0.92;
    filter: brightness(1);
  }
  50% {
    opacity: 1;
    filter: brightness(1.15);
  }
}

@keyframes tagGlowPulse {
  0%,
  100% {
    box-shadow:
      0 0 12px rgba(255, 255, 255, 0.42),
      0 4px 16px rgba(0, 8, 22, 0.6);
  }
  50% {
    box-shadow:
      0 0 22px rgba(255, 255, 255, 0.78),
      0 4px 18px rgba(0, 8, 22, 0.65);
  }
}
</style>

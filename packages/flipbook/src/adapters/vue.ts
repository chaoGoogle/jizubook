import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  type PropType,
  type Ref,
} from 'vue';
import { FlipBook } from '../core/FlipBook';
import { bindControllerMethods, DEFAULT_FLIP_BOOK_OPTIONS } from '../defaults';
import type {
  FlipBookController,
  FlipBookEventMap,
  FlipBookOptions,
  FlipOrientation,
  FlipSizeMode,
  FlipState,
} from '../types';

export interface VueFlipBookExposed extends FlipBookController {
  getInstance: () => FlipBook | null;
}

function sameStringArray(a: string[] | null, b: string[] | undefined): boolean {
  if (!a || !b) return a === null && b === undefined;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

const d = DEFAULT_FLIP_BOOK_OPTIONS;

export const VueFlipBook = defineComponent({
  name: 'OpenLeafFlipBook',
  props: {
    modelValue: { type: Number, default: undefined },
    images: { type: Array as PropType<string[]>, default: undefined },
    width: { type: Number, default: d.width },
    height: { type: Number, default: d.height },
    size: { type: String as PropType<FlipSizeMode>, default: d.size },
    minWidth: { type: Number, default: d.minWidth },
    maxWidth: { type: Number, default: d.maxWidth },
    minHeight: { type: Number, default: d.minHeight },
    maxHeight: { type: Number, default: d.maxHeight },
    showCover: { type: Boolean, default: d.showCover },
    softCover: { type: Boolean, default: d.softCover },
    autoCenter: { type: Boolean, default: d.autoCenter },
    fitToContainer: { type: Boolean, default: d.fitToContainer },
    peelCorner: { type: Boolean, default: d.peelCorner },
    peelDelay: { type: Number, default: d.peelDelay },
    drawShadow: { type: Boolean, default: d.drawShadow },
    maxShadowOpacity: { type: Number, default: d.maxShadowOpacity },
    flippingTime: { type: Number, default: d.flippingTime },
    flipThreshold: { type: Number, default: d.flipThreshold },
    clickTolerance: { type: Number, default: d.clickTolerance },
    swipeDistance: { type: Number, default: d.swipeDistance },
    usePortrait: { type: Boolean, default: d.usePortrait },
    useMouseEvents: { type: Boolean, default: d.useMouseEvents },
    showPageCorners: { type: Boolean, default: d.showPageCorners },
    disableFlipByClick: { type: Boolean, default: d.disableFlipByClick },
    clickEventForward: { type: Boolean, default: d.clickEventForward },
    mobileScrollSupport: { type: Boolean, default: d.mobileScrollSupport },
    keyboard: { type: Boolean, default: d.keyboard },
    wheel: { type: Boolean, default: d.wheel },
    wheelThrottle: { type: Number, default: d.wheelThrottle },
    hashSync: { type: Boolean, default: d.hashSync },
    fadeIn: { type: Boolean, default: d.fadeIn },
    respectReducedMotion: { type: Boolean, default: d.respectReducedMotion },
    bookShell: { type: Boolean, default: d.bookShell },
    maxZoom: { type: Number, default: d.maxZoom },
  },
  emits: {
    'update:modelValue': (_page: number) => true,
    ready: (_payload: FlipBookEventMap['ready']) => true,
    flip: (_payload: FlipBookEventMap['flip']) => true,
    changeState: (_payload: FlipBookEventMap['changeState']) => true,
    changeOrientation: (_payload: FlipBookEventMap['changeOrientation']) => true,
  },
  setup(props, { slots, emit, expose }) {
    const containerRef = ref<HTMLElement | null>(null);
    const instance = shallowRef<FlipBook | null>(null);
    let prevImages: string[] | null = props.images ? [...props.images] : null;

    onMounted(() => {
      if (!containerRef.value) return;
      const book = new FlipBook(containerRef.value, {
        width: props.width,
        height: props.height,
        size: props.size,
        minWidth: props.minWidth,
        maxWidth: props.maxWidth,
        minHeight: props.minHeight,
        maxHeight: props.maxHeight,
        startPage: props.modelValue,
        showCover: props.showCover,
        softCover: props.softCover,
        autoCenter: props.autoCenter,
        fitToContainer: props.fitToContainer,
        peelCorner: props.peelCorner,
        peelDelay: props.peelDelay,
        drawShadow: props.drawShadow,
        maxShadowOpacity: props.maxShadowOpacity,
        flippingTime: props.flippingTime,
        flipThreshold: props.flipThreshold,
        clickTolerance: props.clickTolerance,
        swipeDistance: props.swipeDistance,
        usePortrait: props.usePortrait,
        useMouseEvents: props.useMouseEvents,
        showPageCorners: props.showPageCorners,
        disableFlipByClick: props.disableFlipByClick,
        clickEventForward: props.clickEventForward,
        mobileScrollSupport: props.mobileScrollSupport,
        keyboard: props.keyboard,
        wheel: props.wheel,
        wheelThrottle: props.wheelThrottle,
        hashSync: props.hashSync,
        fadeIn: props.fadeIn,
        respectReducedMotion: props.respectReducedMotion,
        bookShell: props.bookShell,
        maxZoom: props.maxZoom,
        images: props.images,
      });

      book.on('ready', (payload) => {
        emit('ready', payload);
        emit('update:modelValue', payload.page);
      });
      book.on('flip', (payload) => {
        emit('update:modelValue', payload.page);
        emit('flip', payload);
      });
      book.on('changeState', (payload) => emit('changeState', payload));
      book.on('changeOrientation', (payload) => emit('changeOrientation', payload));

      instance.value = book;
    });

    watch(
      () => props.modelValue,
      (val) => {
        if (val === undefined || !instance.value) return;
        if (val !== instance.value.getPage()) {
          instance.value.flip(val);
        }
      }
    );

    watch(
      () => props.images,
      (imgs) => {
        if (!instance.value || sameStringArray(prevImages, imgs)) return;
        prevImages = imgs ? [...imgs] : null;
        if (imgs) {
          instance.value.updatePages(imgs);
        }
      }
    );

    onBeforeUnmount(() => {
      instance.value?.destroy();
      instance.value = null;
    });

    const exposed: VueFlipBookExposed = {
      ...bindControllerMethods(() => instance.value),
      getInstance: () => instance.value,
    };
    expose(exposed);

    return () =>
      h(
        'div',
        { ref: containerRef, class: 'ol-vue-container' },
        props.images ? undefined : slots.default?.()
      );
  },
});

/** Vue 3 Composable：把任意容器 ref 变成仿真翻页书 */
export function useFlipBook(
  containerRef: Ref<HTMLElement | null>,
  options: FlipBookOptions = {}
) {
  const instance = shallowRef<FlipBook | null>(null);
  const page = ref(options.startPage ?? 0);
  const pageCount = ref(0);
  const orientation = ref<FlipOrientation>('landscape');
  const state = ref<FlipState>('read');

  onMounted(() => {
    if (!containerRef.value) return;
    const book = new FlipBook(containerRef.value, options);
    book.on('ready', (p) => {
      page.value = p.page;
      pageCount.value = p.pageCount;
      orientation.value = p.orientation;
    });
    book.on('flip', (p) => {
      page.value = p.page;
      pageCount.value = p.pageCount;
    });
    book.on('changeOrientation', (p) => {
      orientation.value = p.orientation;
    });
    book.on('changeState', (p) => {
      state.value = p.state;
    });
    instance.value = book;
  });

  onBeforeUnmount(() => {
    instance.value?.destroy();
    instance.value = null;
  });

  return {
    instance,
    page,
    pageCount,
    orientation,
    state,
    ...bindControllerMethods(() => instance.value),
  };
}

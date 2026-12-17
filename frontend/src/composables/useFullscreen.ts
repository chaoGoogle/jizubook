import { onBeforeUnmount, onMounted, readonly, shallowRef } from 'vue';

export function useFullscreen(onChange?: (isFullscreen: boolean) => void) {
  const _isFullscreen = shallowRef(false);

  function sync() {
    const active = Boolean(document.fullscreenElement);
    _isFullscreen.value = active;
    onChange?.(active);
  }

  async function toggle() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // 忽略浏览器拒绝全屏的异常
    }
  }

  onMounted(() => {
    sync();
    document.addEventListener('fullscreenchange', sync);
  });

  onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', sync);
  });

  return {
    isFullscreen: readonly(_isFullscreen),
    toggle,
  };
}

import { computed, onBeforeUnmount, onMounted, readonly, shallowRef } from 'vue';
import type { PdfDocumentMeta } from '@/types/pdf';

const BASE_PAGE_HEIGHT = 680;
const MIN_PAGE_WIDTH = 260;

export function usePdfBook(metaUrl = '/api/pdf/meta') {
  const _meta = shallowRef<PdfDocumentMeta | null>(null);
  const _loading = shallowRef(true);
  const _error = shallowRef<string | null>(null);
  let controller: AbortController | null = null;

  const pageHeight = computed(() => BASE_PAGE_HEIGHT);
  const pageWidth = computed(() => {
    const m = _meta.value;
    if (!m || m.defaultWidth <= 0 || m.defaultHeight <= 0) return 480;
    const aspect = m.defaultWidth / m.defaultHeight;
    return Math.max(MIN_PAGE_WIDTH, Math.round(BASE_PAGE_HEIGHT * aspect));
  });

  async function load() {
    controller?.abort();
    controller = new AbortController();
    _loading.value = true;
    _error.value = null;

    try {
      const res = await fetch(metaUrl, {
        cache: 'no-cache',
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`加载 PDF 元数据失败（HTTP ${res.status}）`);
      }
      const data = (await res.json()) as PdfDocumentMeta;
      if (!data || typeof data.pageCount !== 'number' || data.pageCount <= 0) {
        throw new Error('PDF 元数据无效或页数为 0');
      }
      _meta.value = data;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      _error.value = err instanceof Error ? err.message : String(err);
    } finally {
      _loading.value = false;
    }
  }

  onMounted(() => {
    void load();
  });

  onBeforeUnmount(() => {
    controller?.abort();
    controller = null;
  });

  return {
    meta: readonly(_meta),
    loading: readonly(_loading),
    error: readonly(_error),
    pageWidth,
    pageHeight,
    reload: load,
  };
}

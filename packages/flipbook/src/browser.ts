import { FlipBook, createFlipBook } from './core/FlipBook';
import { OpenLeafElement, defineFlipBookElement } from './adapters/element';

const api = {
  FlipBook,
  createFlipBook,
  OpenLeafElement,
  defineFlipBookElement,
};

declare global {
  interface Window {
    OpenLeaf?: typeof api;
  }
}

if (typeof window !== 'undefined') {
  window.OpenLeaf = api;
}

export default api;

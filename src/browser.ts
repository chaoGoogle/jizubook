import { FlipBook, createFlipBook } from './core/FlipBook';
import { JizuBookElement, defineFlipBookElement } from './adapters/element';

const api = {
  FlipBook,
  createFlipBook,
  JizuBookElement,
  defineFlipBookElement,
};

declare global {
  interface Window {
    JizuBook?: typeof api;
  }
}

if (typeof window !== 'undefined') {
  window.JizuBook = api;
}

export default api;

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { FlipBook } from '../core/FlipBook';
import { bindControllerMethods } from '../defaults';
import type {
  FlipBookController,
  FlipBookEventMap,
  FlipBookOptions,
  FlipOrientation,
  FlipState,
} from '../types';

export interface ReactFlipBookProps extends FlipBookOptions {
  /** 受控或初始页码（0-based） */
  page?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  onReady?: (payload: FlipBookEventMap['ready']) => void;
  onFlip?: (payload: FlipBookEventMap['flip']) => void;
  onChangeState?: (payload: FlipBookEventMap['changeState']) => void;
  onChangeOrientation?: (payload: FlipBookEventMap['changeOrientation']) => void;
}

export interface ReactFlipBookRef extends FlipBookController {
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

export const ReactFlipBook = forwardRef<ReactFlipBookRef, ReactFlipBookProps>(
  function ReactFlipBook(props, ref) {
    const {
      page,
      images,
      className,
      style,
      children,
      onReady,
      onFlip,
      onChangeState,
      onChangeOrientation,
      ...options
    } = props;

    const containerRef = useRef<HTMLDivElement | null>(null);
    const instanceRef = useRef<FlipBook | null>(null);
    const prevImagesRef = useRef<string[] | null>(images ? [...images] : null);
    const initOptionsRef = useRef({ ...options, images, startPage: page ?? options.startPage });
    initOptionsRef.current = { ...options, images, startPage: page ?? options.startPage };

    const callbacksRef = useRef({
      onReady,
      onFlip,
      onChangeState,
      onChangeOrientation,
    });
    callbacksRef.current = {
      onReady,
      onFlip,
      onChangeState,
      onChangeOrientation,
    };

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const book = new FlipBook(el, initOptionsRef.current);

      book.on('ready', (payload) => callbacksRef.current.onReady?.(payload));
      book.on('flip', (payload) => callbacksRef.current.onFlip?.(payload));
      book.on('changeState', (payload) =>
        callbacksRef.current.onChangeState?.(payload)
      );
      book.on('changeOrientation', (payload) =>
        callbacksRef.current.onChangeOrientation?.(payload)
      );

      instanceRef.current = book;
      prevImagesRef.current = initOptionsRef.current.images
        ? [...initOptionsRef.current.images]
        : null;

      return () => {
        book.destroy();
        if (instanceRef.current === book) {
          instanceRef.current = null;
        }
      };
    }, [
      options.width,
      options.height,
      options.size,
      options.showCover,
      options.softCover,
      options.autoCenter,
      options.fitToContainer,
      options.peelCorner,
      options.flippingTime,
      options.keyboard,
      options.wheel,
      options.hashSync,
      options.respectReducedMotion,
    ]);

    useEffect(() => {
      const book = instanceRef.current;
      if (!book || sameStringArray(prevImagesRef.current, images)) return;
      prevImagesRef.current = images ? [...images] : null;
      if (images) {
        book.updatePages(images);
      }
    }, [images]);

    useEffect(() => {
      if (page === undefined || !instanceRef.current) return;
      if (page !== instanceRef.current.getPage()) {
        instanceRef.current.flip(page);
      }
    }, [page]);

    useImperativeHandle(
      ref,
      () => ({
        ...bindControllerMethods(() => instanceRef.current),
        getInstance: () => instanceRef.current,
      }),
      []
    );

    const rootClass = className ? `ol-react-container ${className}` : 'ol-react-container';
    return React.createElement(
      'div',
      { ref: containerRef, className: rootClass, style },
      images ? null : children
    );
  }
);

/** React Hook：把任意 ref 容器变成仿真翻页书 */
export function useFlipBook(
  containerRef: RefObject<HTMLElement | null>,
  options: FlipBookOptions = {}
) {
  const instanceRef = useRef<FlipBook | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const [page, setPage] = useState(options.startPage ?? 0);
  const [pageCount, setPageCount] = useState(0);
  const [orientation, setOrientation] = useState<FlipOrientation>('landscape');
  const [state, setState] = useState<FlipState>('read');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const book = new FlipBook(el, optionsRef.current);
    book.on('ready', (p) => {
      setPage(p.page);
      setPageCount(p.pageCount);
      setOrientation(p.orientation);
    });
    book.on('flip', (p) => {
      setPage(p.page);
      setPageCount(p.pageCount);
    });
    book.on('changeOrientation', (p) => setOrientation(p.orientation));
    book.on('changeState', (p) => setState(p.state));
    instanceRef.current = book;
    return () => {
      book.destroy();
      if (instanceRef.current === book) instanceRef.current = null;
    };
  }, [containerRef]);

  const controls = useMemo(
    () => bindControllerMethods(() => instanceRef.current),
    []
  );

  return {
    instanceRef,
    page,
    pageCount,
    orientation,
    state,
    ...controls,
  };
}

export {
  FlipBook,
  createFlipBook,
  DEFAULT_FLIP_BOOK_OPTIONS,
  computeContainerFit,
  isFlipState,
  isFlipOrientation,
  type ContainerFitResult,
} from './core/FlipBook';
export { bindControllerMethods, type ResolvedFlipBookOptions } from './defaults';
export type {
  FlipBookController,
  FlipBookEventMap,
  FlipBookEventName,
  FlipBookListener,
  FlipBookOptions,
  FlipCorner,
  FlipOrientation,
  FlipSizeMode,
  FlipState,
  RawPageFlip,
  RawPageFlipBounds,
  RawPageFlipCalc,
  RawPageFlipCollection,
  RawPageFlipController,
  RawPageFlipPage,
} from './types';

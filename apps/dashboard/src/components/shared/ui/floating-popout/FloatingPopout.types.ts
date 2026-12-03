import type { ResizeDirection } from '@/types/resize-direction.model';

export interface FloatingPopoutProps {
  /**
   * Bare mode: hide the resize grid and strip the popup frame, so the same
   * media stays mounted while the window docks inline over its source.
   */
  docked?: boolean;
}

export interface FloatingPopoutEmits {
  /** A resize-handle drag started. */
  resize: [direction: ResizeDirection, event: PointerEvent];
}

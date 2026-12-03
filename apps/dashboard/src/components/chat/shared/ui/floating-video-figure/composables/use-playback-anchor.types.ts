import type { ComponentPublicInstance } from 'vue';

export type TemplateRefTarget = Element | ComponentPublicInstance | null;

/** Video facts retained when a figure launches the app-level player. */
export interface PlaybackAnchorItem {
  /** Source URL used to resolve and identify the launched player. */
  videoUrl: string;
  /** Raw Markdown-capable title shown by the player overlay. */
  title?: string;
  /** Optional secondary line shown below the title. */
  caption?: string;
  /** Optional long-form description exposed through the info action. */
  description?: string;
}

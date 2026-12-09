import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';

/** Mutable parent-merge values derived from server-only domain effects. */
export interface DomainEffectsMergeState {
  /** Current parent image bytes. */
  readonly buffers: Buffer[];
  /** Current parent processed-media metadata. */
  readonly processedMeta: FastifyMultipartMeta[];
  /** Validated terminal Vision JSON, if an image task produced one. */
  readonly visionContent?: string;
  /** Parsed terminal Vision data guarded by the parent response step. */
  readonly visionData?: Record<string, unknown>;
  /** Explicit Obsidian working-note update or clearing. */
  readonly obsidianWorkingNotePath?: string | null;
  /** Newly confirmed Obsidian conversation root. */
  readonly obsidianConversationFolder?: string;
  /** Bounded Obsidian no-write clarification. */
  readonly obsidianClarification?: string;
}

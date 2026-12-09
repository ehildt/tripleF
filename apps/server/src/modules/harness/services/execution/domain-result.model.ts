import type { DomainExecutionUnit, DomainUsage } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';
import type { AssistantId } from '../engine/harness-step.types.js';

/** Request-local side effects retained by the parent outside public domain payloads. */
export interface HarnessDomainEffects {
  /** Fresh processed image bytes produced by Vision, never serialized into events. */
  readonly buffers?: Buffer[];
  /** Fresh processed-media metadata produced by Vision. */
  readonly processedMeta?: FastifyMultipartMeta[];
  /** Explicit working-note change or confirmed clearing. */
  readonly obsidianWorkingNotePath?: string | null;
  /** Newly confirmed Obsidian conversation root. */
  readonly obsidianConversationFolder?: string;
  /** Bounded no-write target clarification. */
  readonly obsidianClarification?: string;
  /** Validated Vision JSON retained for the single parent terminal response. */
  readonly visionContent?: string;
  /** Guarded Vision data retained for the single parent terminal response. */
  readonly visionData?: Record<string, unknown>;
}

/** Fields shared by every request-local domain execution result. */
interface HarnessDomainResultBase {
  /** Request-local unit identity from the selected execution plan. */
  unitId: DomainExecutionUnit['id'];
  /** Stable application-owned domain that produced this result. */
  domain: AssistantId;
  /** Raw tool results retained for one parent-owned sanitization pass. */
  toolResults: ToolResult[];
  /** Provider-neutral model-token usage reported by this unit. */
  usage: DomainUsage;
  /** Server-only request effects collected by the parent; never a queue payload. */
  effects?: HarnessDomainEffects;
}

/** Serializable error metadata recorded at the server execution boundary. */
interface HarnessDomainError {
  /** Safe server-recorded diagnostic; original worker failures still throw. */
  message: string;
  /** Optional stable application/provider error code. */
  code?: string;
}

/** Successful domain output with its validated value and logical reference. */
interface HarnessDomainSuccess<TOutput> extends HarnessDomainResultBase {
  /** Successful terminal execution state. */
  status: 'done';
  /** Stable logical reference used by correlation and later durable handoffs. */
  outputRef: string;
  /** Output validated against the producer's exact-version descriptor. */
  output: TOutput;
  /** Successful results never carry execution error metadata. */
  error?: never;
}

/** Domain unit deliberately excluded by server-owned activation policy. */
interface HarnessDomainSkipped extends HarnessDomainResultBase {
  /** Terminal skipped state; no required output was produced. */
  status: 'skipped';
  /** Skipped units have no output reference. */
  outputRef?: never;
  /** Skipped units have no output value. */
  output?: never;
  /** Skipped units have no error metadata. */
  error?: never;
}

/** Domain unit stopped by cooperative cancellation. */
interface HarnessDomainCancelled extends HarnessDomainResultBase {
  /** Terminal cancellation state; cancellation is not an execution error. */
  status: 'cancelled';
  /** Cancelled units have no output reference. */
  outputRef?: never;
  /** Cancelled units have no output value. */
  output?: never;
  /** Cancellation is not recorded as an execution error. */
  error?: never;
}

/** Failed domain unit with server-recorded, serializable error information. */
interface HarnessDomainFailure extends HarnessDomainResultBase {
  /** Terminal failed execution state. */
  status: 'error';
  /** Failed units have no successful output reference. */
  outputRef?: never;
  /** Failed units have no successful output value. */
  output?: never;
  /** Serializable diagnostic recorded without replacing the original throw. */
  error: HarnessDomainError;
}

/**
 * Request-local result produced by one domain execution unit. The generic
 * output is typed by the consumer after exact-version descriptor validation;
 * this envelope is never serialized directly as a BullMQ payload.
 */
export type HarnessDomainResult<TOutput = unknown> =
  | HarnessDomainSuccess<TOutput>
  | HarnessDomainSkipped
  | HarnessDomainCancelled
  | HarnessDomainFailure;

import type {
  CompareResult,
  DescribeResult,
  DomainUsage,
  OcrResult,
} from '@triplef/agent/schemas';

import type { DomainUnitContext } from '../registry/domain-unit-context.model.js';

import type { VisionImageTask } from './image-plan-execution.service.types.js';

/** Input for one non-streaming, validated Vision image operation. */
export interface VisionImageResponseParams {
  /** Isolated Vision unit context. */
  readonly ctx: DomainUnitContext;
  /** Validated image operation. */
  readonly task: VisionImageTask;
  /** Fresh processed image buffers. */
  readonly buffers: Buffer[];
}

/** Fields shared by every successful structured Vision image response. */
interface VisionImageResponseBase {
  /** Validated serialized JSON retained for the parent terminal response. */
  readonly content: string;
  /** Guarded response data retained for the parent terminal response. */
  readonly data: Record<string, unknown>;
  /** Usage accumulated across validation retries. */
  readonly usage: DomainUsage;
}

/** Successful typed image response discriminated by Vision operation. */
export type VisionImageResponseResult =
  | (VisionImageResponseBase & {
      readonly operation: 'describe';
      readonly result: DescribeResult;
    })
  | (VisionImageResponseBase & {
      readonly operation: 'compare';
      readonly result: CompareResult;
    })
  | (VisionImageResponseBase & {
      readonly operation: 'ocr';
      readonly result: OcrResult;
    });

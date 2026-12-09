import type {
  DomainDataType,
  DomainName,
  DomainSchemaVersion,
  IntentResult,
} from '@triplef/agent/schemas';
import type { InputMessage, ToolResult } from '@triplef/ai-sdk';

import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';

/** Validated task data supplied directly by one compiled execution unit. */
export interface DomainUnitTaskInput<TData = unknown> {
  /** Stable data type matched against the receiving domain definition. */
  readonly dataType: DomainDataType;
  /** Exact schema version matched against the receiving domain definition. */
  readonly schemaVersion: DomainSchemaVersion;
  /** Data parsed by the domain-owned task schema. */
  readonly data: TData;
}

/** One validated producer output supplied through an explicit dependency. */
export interface DomainResolvedInput<
  TData = unknown,
> extends DomainUnitTaskInput<TData> {
  /** Upstream unit that produced this input. */
  readonly producerUnitId: string;
  /** Upstream domain that produced this input. */
  readonly producerDomain: DomainName;
  /** Logical reference retained for correlation and later durable retrieval. */
  readonly outputRef: string;
  /** Stable request-local event identity associated with the producer output. */
  readonly eventId: string;
}

/**
 * Isolated execution state for one request-local unit. Parent settings and
 * attachment references are copied into this boundary; mutable tool results,
 * messages, buffers, and processed media are never shared across units.
 */
export interface DomainUnitContext {
  /** Root harness request identity used for logs, references, and cancellation. */
  readonly requestId: HarnessContext['requestId'];
  /** Request-local execution-unit identity used in every domain diagnostic. */
  readonly unitId: string;
  /** Stable public domain executing this unit. */
  readonly domain: DomainName;
  /** Harness session used for object storage and scoped tools. */
  readonly sessionId?: string;
  /** User-selected memory partition, with request fallback applied by tools. */
  readonly memoryPartition?: string;
  /** User-selected cognition partition, with request fallback applied by tools. */
  readonly memoryCognition?: string;
  /** Cloned request settings used by domain-owned policy and tool providers. */
  readonly filters: HarnessContext['filters'];
  /** Parent-selected model identifier. */
  readonly model: string;
  /** Isolated model request options and unit-local conversation messages. */
  readonly request: Omit<HarnessContext['request'], 'messages'> & {
    /** Fresh messages; raw images are present only for the Vision domain. */
    messages: InputMessage[];
  };
  /** Parent-owned cooperative cancellation signal. */
  readonly abortSignal: HarnessContext['abortSignal'];
  /** Interpreted response language used as a tool locale fallback. */
  readonly language?: string;
  /** Parent-selected response template; only image tasks make Vision terminal. */
  readonly responseTemplate?: IntentResult['template'];
  /** Parent-selected response style retained for Vision's operation prompt. */
  readonly responsePrompt?: string;
  /** Whether domain search tools should apply the interpreted recency policy. */
  readonly getDate: boolean;
  /** Validated direct task input, when supplied by the compiled unit. */
  readonly input?: DomainUnitTaskInput;
  /** Validated outputs from explicitly declared producer dependencies. */
  readonly inputs: readonly DomainResolvedInput[];
  /** Cloned serializable attachment metadata; raw bytes stay unit-local. */
  readonly attachments: FastifyMultipartMeta[];
  /** Original document metadata available only to deferred Vision PDF work. */
  readonly documents: FastifyMultipartMeta[];
  /** Fresh image bytes supplied only to Vision; empty for every other domain. */
  readonly buffers: Buffer[];
  /** Fresh processed-media metadata mutated only by Vision. */
  readonly processedMeta: FastifyMultipartMeta[];
  /** Fresh raw application tool results collected by this unit. */
  readonly toolResults: ToolResult[];
}

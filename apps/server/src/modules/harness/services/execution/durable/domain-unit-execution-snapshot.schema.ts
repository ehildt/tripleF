import {
  DomainExecutionIdSchema,
  DomainNameSchema,
  DomainOutputEventSchema,
  DomainUsageSchema,
} from '@triplef/agent/schemas';
import { z } from 'zod';

import { HarnessOutputRefSchema } from '../../../jobs/job-identity.schema.js';

const StoredMultipartMetaSchema = z.strictObject({
  name: z.string().min(1),
  type: z.string().min(1),
  hash: z.string().min(1),
  variant: z.string().min(1).optional(),
  size: z.int().min(0).optional(),
  source: z.enum(['local', 'cloud']).optional(),
  fingerprint: z.string().min(1).optional(),
});

const StoredDomainEffectsSchema = z.strictObject({
  processedMeta: z.array(StoredMultipartMetaSchema).max(64).optional(),
  obsidianWorkingNotePath: z.string().max(4096).nullable().optional(),
  obsidianConversationFolder: z.string().max(4096).optional(),
  obsidianClarification: z.string().max(4000).optional(),
  visionContent: z.string().optional(),
  visionData: z.record(z.string(), z.unknown()).optional(),
});

/** Internal serializable execution state; public handoff payload is separate. */
export const HarnessDomainUnitExecutionSnapshotSchema = z
  .strictObject({
    /** Successful internal result, including raw tool results and server effects. */
    result: z.strictObject({
      unitId: DomainExecutionIdSchema,
      domain: DomainNameSchema,
      status: z.literal('done'),
      outputRef: HarnessOutputRefSchema,
      output: z.unknown(),
      toolResults: z
        .array(
          z.strictObject({
            toolName: z.string().min(1),
            result: z.unknown(),
          }),
        )
        .max(64),
      usage: DomainUsageSchema,
      effects: StoredDomainEffectsSchema.optional(),
    }),
    /** Reference-only output event associated with the result. */
    event: DomainOutputEventSchema,
  })
  .refine(
    ({ result, event }) =>
      result.unitId === event.unitId &&
      result.domain === event.domain &&
      result.outputRef === event.outputRef,
    {
      message: 'Domain unit execution snapshot identity mismatch',
      path: ['result'],
    },
  );

/** Durable internal execution projection restored by the parent. */
export type HarnessDomainUnitExecutionSnapshot = z.infer<
  typeof HarnessDomainUnitExecutionSnapshotSchema
>;

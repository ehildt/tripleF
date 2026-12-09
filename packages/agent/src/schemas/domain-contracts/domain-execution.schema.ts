import { z } from 'zod';

import { DomainDataInputSchema } from './domain-data-input.schema.js';

/** Stable request-local execution-unit or dependency identifier. */
export const DomainExecutionIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9._-]*$/)
  .describe('Stable request-local identifier using lowercase letters, digits, dots, underscores, or hyphens.');

/** Stable public domain identifier validated by the server-side catalog. */
export const DomainNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z][a-z0-9-]*$/)
  .describe('Stable domain identifier. The server validates it against its enabled domain catalog.');

/** Stable public domain identifier validated by the server-side catalog. */
export type DomainName = z.infer<typeof DomainNameSchema>;

/**
 * One bounded unit of domain work proposed by the classifier.
 * Tool access, input/output compatibility, activation, and execution policy remain server-owned.
 */
export const DomainExecutionUnitSchema = z.object({
  id: DomainExecutionIdSchema,
  domain: DomainNameSchema,
  task: z
    .string()
    .trim()
    .min(1)
    .max(4000)
    .describe('Self-contained task for this domain, including only the context that domain requires.'),
  dependsOn: z
    .array(DomainExecutionIdSchema)
    .max(7)
    .default([])
    .describe('IDs of execution units whose required outputs must be available before this unit starts.'),
  input: DomainDataInputSchema.optional().describe(
    'Optional exact-version task data advertised by this domain and validated by the server before execution.',
  ),
});

/** A backward-compatible empty plan is used when older classifier output omits domain units. */
export const DomainExecutionPlanSchema = z
  .array(DomainExecutionUnitSchema)
  .max(8)
  .default([])
  .describe('Bounded list of domain execution units. Dependency IDs are validated by the server before activation.');

/** One validated unit of domain work proposed by the classifier. */
export type DomainExecutionUnit = z.infer<typeof DomainExecutionUnitSchema>;
/** Bounded, backward-compatible list of proposed domain execution units. */
export type DomainExecutionPlan = z.infer<typeof DomainExecutionPlanSchema>;

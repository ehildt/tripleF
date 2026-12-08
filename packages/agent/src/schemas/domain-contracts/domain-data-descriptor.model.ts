import { z } from 'zod';

/** Stable, namespaced identifier for one versioned domain data shape. */
export const DomainDataTypeSchema = z
  .string()
  .trim()
  .min(3)
  .max(96)
  .regex(/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/)
  .describe('Namespaced data type such as vision.describe or assistant.response.');

/** Positive schema version used for exact producer/consumer compatibility. */
export const DomainSchemaVersionSchema = z
  .int()
  .min(1)
  .describe('Positive integer schema version; consumers require an exact match.');

/** Stable public data-type identifier derived from {@link DomainDataTypeSchema}. */
export type DomainDataType = z.infer<typeof DomainDataTypeSchema>;
/** Exact positive schema version derived from {@link DomainSchemaVersionSchema}. */
export type DomainSchemaVersion = z.infer<typeof DomainSchemaVersionSchema>;

/**
 * Single source of truth for a domain data shape. Producers and consumers
 * reference this same descriptor so their type and schema version cannot drift.
 */
export interface DomainDataDescriptor<TSchema extends z.ZodType = z.ZodType> {
  /** Stable public data-type identifier used by output events and routing. */
  dataType: DomainDataType;
  /** Exact schema version accepted by consumers. */
  schemaVersion: DomainSchemaVersion;
  /** Runtime validator owned by the producing schema module. */
  schema: TSchema;
}

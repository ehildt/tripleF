import { z } from 'zod';

import { DomainDataTypeSchema, DomainSchemaVersionSchema } from './domain-data-descriptor.model.js';

/**
 * Optional descriptor-bound task input proposed for one execution unit.
 * The receiving server domain validates data against the exact descriptor;
 * this envelope never substitutes for that domain-specific validation.
 */
export const DomainDataInputSchema = z.strictObject({
  /** Stable namespaced data type expected by the receiving domain. */
  dataType: DomainDataTypeSchema,
  /** Exact schema version expected by the receiving domain. */
  schemaVersion: DomainSchemaVersionSchema,
  /** Compact JSON data bounded by the referenced domain schema. */
  data: z.json(),
});

/** Serializable domain task input requiring exact-version server validation. */
export type DomainDataInput = z.infer<typeof DomainDataInputSchema>;

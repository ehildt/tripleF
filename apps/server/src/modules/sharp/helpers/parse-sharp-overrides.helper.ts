import { z } from 'zod';

import type { SharpOverridesPatch } from '../services/sharp-overrides.service.types.js';
import { SHARP_SIZES, type SharpSize } from '../types/sharp-size.type.js';

const sizeSchema = z.custom<SharpSize>(
  (value) =>
    typeof value === 'number' && SHARP_SIZES.includes(value as SharpSize),
);
const schema = z.strictObject({
  enabled: z.boolean().optional(),
  resize: z
    .strictObject({
      maxWidth: sizeSchema.optional(),
      maxHeight: z.number().int().min(64).max(4096).nullable().optional(),
      withoutEnlargement: z.boolean().optional(),
    })
    .optional(),
  variants: z
    .strictObject({
      original: z.boolean().optional(),
      grayscale: z.boolean().optional(),
      denoised: z.boolean().optional(),
      sharpened: z.boolean().optional(),
      clahe: z.boolean().optional(),
    })
    .optional(),
  parameters: z
    .strictObject({
      blurSigma: z.number().min(0).max(10).optional(),
      sharpenSigma: z.number().min(0).max(10).optional(),
      sharpenM1: z.number().min(0).max(10).optional(),
      sharpenM2: z.number().min(0).max(10).optional(),
      contrastLevel: z.number().min(0.1).max(5).optional(),
      brightnessLevel: z.number().min(0.1).max(5).optional(),
      claheWidth: z.number().int().min(1).max(64).optional(),
      claheHeight: z.number().int().min(1).max(64).optional(),
      claheMaxSlope: z.number().min(1).max(10).optional(),
      normalizeLower: z.number().min(0).max(100).optional(),
      normalizeUpper: z.number().min(0).max(100).optional(),
    })
    .optional(),
});

/** Validate persisted preprocessing JSON before it enters runtime state. */
export function parseSharpOverrides(
  value: unknown,
): SharpOverridesPatch | null {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

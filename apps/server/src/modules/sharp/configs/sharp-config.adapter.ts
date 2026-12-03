import { getBooleanEnv } from '@triplef/helpers/get-boolean-env';
import { getNumberEnv } from '@triplef/helpers/get-number-env';

import { SharpOptions } from '../dtos/sharp-options.dto.js';
import { SHARP_SIZES, type SharpSize } from '../types/sharp-size.type.js';

export type SharpDefaults = Required<
  Pick<SharpOptions, 'enabled' | 'resize' | 'variants' | 'parameters'>
>;

export function resolveSize(
  value: number | undefined,
  fallback: SharpSize,
): SharpSize {
  if (value === undefined) return fallback;
  if (SHARP_SIZES.includes(value as SharpSize)) {
    return value as SharpSize;
  }
  return fallback;
}

export function SharpConfigAdapter(env = process.env): SharpDefaults {
  return {
    enabled: getBooleanEnv(env.IMAGE_PREPROCESSING_ENABLED, true)!,
    resize: {
      maxWidth: resolveSize(
        getNumberEnv(env.IMAGE_PREPROCESSING_RESIZE_MAX_WIDTH, 768) as number,
        768,
      ),
      maxHeight: env.IMAGE_PREPROCESSING_RESIZE_MAX_HEIGHT
        ? (getNumberEnv(env.IMAGE_PREPROCESSING_RESIZE_MAX_HEIGHT, 0) as number)
        : null,
      withoutEnlargement: getBooleanEnv(
        env.IMAGE_PREPROCESSING_RESIZE_WITHOUT_ENLARGEMENT,
        true,
      )!,
    },
    variants: {
      original: getBooleanEnv(env.IMAGE_PREPROCESSING_VARIANT_ORIGINAL, true)!,
      grayscale: getBooleanEnv(
        env.IMAGE_PREPROCESSING_VARIANT_GRAYSCALE,
        false,
      )!,
      denoised: getBooleanEnv(env.IMAGE_PREPROCESSING_VARIANT_DENOISED, false)!,
      sharpened: getBooleanEnv(
        env.IMAGE_PREPROCESSING_VARIANT_SHARPENED,
        false,
      )!,
      clahe: getBooleanEnv(env.IMAGE_PREPROCESSING_VARIANT_CLAHE, false)!,
    },
    parameters: {
      blurSigma: getNumberEnv(
        env.IMAGE_PREPROCESSING_BLUR_SIGMA,
        0.5,
      ) as number,
      sharpenSigma: getNumberEnv(
        env.IMAGE_PREPROCESSING_SHARPEN_SIGMA,
        1,
      ) as number,
      sharpenM1: getNumberEnv(env.IMAGE_PREPROCESSING_SHARPEN_M1, 1) as number,
      sharpenM2: getNumberEnv(env.IMAGE_PREPROCESSING_SHARPEN_M2, 2) as number,
      contrastLevel: getNumberEnv(
        env.IMAGE_PREPROCESSING_CONTRAST_LEVEL,
        1.3,
      ) as number,
      brightnessLevel: getNumberEnv(
        env.IMAGE_PREPROCESSING_BRIGHTNESS_LEVEL,
        1.2,
      ) as number,
      claheWidth: getNumberEnv(
        env.IMAGE_PREPROCESSING_CLAHE_WIDTH,
        8,
      ) as number,
      claheHeight: getNumberEnv(
        env.IMAGE_PREPROCESSING_CLAHE_HEIGHT,
        8,
      ) as number,
      claheMaxSlope: getNumberEnv(
        env.IMAGE_PREPROCESSING_CLAHE_MAX_SLOPE,
        3,
      ) as number,
      normalizeLower: getNumberEnv(
        env.IMAGE_PREPROCESSING_NORMALIZE_LOWER,
        1,
      ) as number,
      normalizeUpper: getNumberEnv(
        env.IMAGE_PREPROCESSING_NORMALIZE_UPPER,
        99,
      ) as number,
    },
  };
}

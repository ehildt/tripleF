import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export class PreprocessingVariantsPayload {
  @ApiPropertyOptional({
    name: 'original',
    type: Boolean,
    description: '[Variant] Include resized original image',
  })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  original?: boolean;

  @ApiPropertyOptional({
    name: 'grayscale',
    type: Boolean,
    description: '[Variant] Grayscale - removes color for luminance focus',
  })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  grayscale?: boolean;

  @ApiPropertyOptional({
    name: 'denoised',
    type: Boolean,
    description: '[Variant] Denoised - Gaussian blur for background smoothing',
  })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  denoised?: boolean;

  @ApiPropertyOptional({
    name: 'sharpened',
    type: Boolean,
    description: '[Variant] Sharpened - edge enhancement for clarity',
  })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  sharpened?: boolean;

  @ApiPropertyOptional({
    name: 'clahe',
    type: Boolean,
    description: '[Variant] CLAHE - adaptive contrast enhancement',
  })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  clahe?: boolean;
}

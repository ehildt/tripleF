import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsNumber, IsOptional } from 'class-validator';

import { SHARP_SIZES, type SharpSize } from '../../types/sharp-size.type.js';

export class PreprocessingResizePayload {
  @ApiPropertyOptional({
    name: 'maxWidth',
    type: Number,
    enum: SHARP_SIZES,
    description: 'Maximum width in pixels',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  maxWidth?: SharpSize;

  @ApiPropertyOptional({
    name: 'maxHeight',
    type: Number,
    required: false,
    description: 'Maximum height in pixels (keeps aspect ratio if not set)',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  maxHeight?: number | null;

  @ApiPropertyOptional({
    name: 'withoutEnlargement',
    type: Boolean,
    description: 'Prevent upscaling images smaller than target',
  })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  withoutEnlargement?: boolean;
}

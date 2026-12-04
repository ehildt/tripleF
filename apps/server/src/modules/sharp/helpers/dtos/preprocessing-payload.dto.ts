import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsObject,
  IsOptional,
  ValidateNested,
} from 'class-validator';

import { PreprocessingParametersPayload } from './preprocessing-parameters-payload.dto.js';
import { PreprocessingResizePayload } from './preprocessing-resize-payload.dto.js';
import { PreprocessingVariantsPayload } from './preprocessing-variants-payload.dto.js';

export class PreprocessingPayload {
  @ApiPropertyOptional({
    name: 'enabled',
    type: Boolean,
    description: 'Master toggle for preprocessing',
  })
  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  enabled?: boolean;

  @ApiPropertyOptional({
    name: 'resize',
    type: PreprocessingResizePayload,
    description: 'Resize options',
  })
  @IsObject()
  @IsOptional()
  @ValidateNested()
  @Type(() => PreprocessingResizePayload)
  resize?: PreprocessingResizePayload;

  @ApiPropertyOptional({
    name: 'variants',
    type: PreprocessingVariantsPayload,
    description: 'Variant toggles',
  })
  @IsObject()
  @IsOptional()
  @ValidateNested()
  @Type(() => PreprocessingVariantsPayload)
  variants?: PreprocessingVariantsPayload;

  @ApiPropertyOptional({
    name: 'parameters',
    type: PreprocessingParametersPayload,
    description: 'Processing parameters',
  })
  @IsObject()
  @IsOptional()
  @ValidateNested()
  @Type(() => PreprocessingParametersPayload)
  parameters?: PreprocessingParametersPayload;
}

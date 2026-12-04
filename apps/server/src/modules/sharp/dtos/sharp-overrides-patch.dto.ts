import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional, ValidateNested } from 'class-validator';

import { SharpParametersPatchDto } from './sharp-parameters-patch.dto.js';
import { SharpResizePatchDto } from './sharp-resize-patch.dto.js';
import { SharpVariantsPatchDto } from './sharp-variants-patch.dto.js';

/**
 * Partial patch for the preprocessing config. Each section merges into the
 * stored overrides independently, so a patch may touch a single parameter.
 * Mirrors the `SharpOverridesPatch` service type.
 */
export class SharpOverridesPatchDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ type: SharpResizePatchDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SharpResizePatchDto)
  resize?: SharpResizePatchDto;

  @ApiPropertyOptional({ type: SharpVariantsPatchDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SharpVariantsPatchDto)
  variants?: SharpVariantsPatchDto;

  @ApiPropertyOptional({ type: SharpParametersPatchDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SharpParametersPatchDto)
  parameters?: SharpParametersPatchDto;
}

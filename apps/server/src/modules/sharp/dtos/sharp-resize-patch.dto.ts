import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

import { SHARP_SIZES, type SharpSize } from '../types/sharp-size.type.js';

export class SharpResizePatchDto {
  @ApiPropertyOptional({ enum: SHARP_SIZES })
  @IsOptional()
  @IsIn(SHARP_SIZES)
  maxWidth?: SharpSize;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(64)
  @Max(4096)
  maxHeight?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  withoutEnlargement?: boolean;
}

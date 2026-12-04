import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class SharpVariantsPatchDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  original?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  grayscale?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  denoised?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sharpened?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  clahe?: boolean;
}

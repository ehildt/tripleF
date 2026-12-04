import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional } from 'class-validator';

export class PreprocessingParametersPayload {
  @ApiPropertyOptional({
    name: 'blurSigma',
    type: Number,
    description: '[Param] Gaussian blur sigma for denoising',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  blurSigma?: number;

  @ApiPropertyOptional({
    name: 'sharpenSigma',
    type: Number,
    description: '[Param] Sharpen sigma value',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  sharpenSigma?: number;

  @ApiPropertyOptional({
    name: 'sharpenM1',
    type: Number,
    description: '[Param] Sharpen flat area level',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  sharpenM1?: number;

  @ApiPropertyOptional({
    name: 'sharpenM2',
    type: Number,
    description: '[Param] Sharpen jagged area level',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  sharpenM2?: number;

  @ApiPropertyOptional({
    name: 'brightnessLevel',
    type: Number,
    description: '[Param] Brightness multiplier',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  brightnessLevel?: number;

  @ApiPropertyOptional({
    name: 'claheWidth',
    type: Number,
    description: '[Param] CLAHE tile width',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  claheWidth?: number;

  @ApiPropertyOptional({
    name: 'claheHeight',
    type: Number,
    description: '[Param] CLAHE tile height',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  claheHeight?: number;

  @ApiPropertyOptional({
    name: 'claheMaxSlope',
    type: Number,
    description: '[Param] CLAHE max slope/contrast limit',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  claheMaxSlope?: number;

  @ApiPropertyOptional({
    name: 'normalizeLower',
    type: Number,
    description: '[Param] Normalization lower percentile',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  normalizeLower?: number;

  @ApiPropertyOptional({
    name: 'normalizeUpper',
    type: Number,
    description: '[Param] Normalization upper percentile',
  })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  normalizeUpper?: number;
}

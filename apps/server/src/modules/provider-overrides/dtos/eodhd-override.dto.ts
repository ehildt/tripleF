import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

import { EodhdEndpointOverrideDto } from './eodhd-endpoint-override.dto.js';
import { EodhdNewsOverrideDto } from './eodhd-news-override.dto.js';

export class EodhdOverrideDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  apiKey?: string;

  @ApiPropertyOptional({ type: EodhdEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EodhdEndpointOverrideDto)
  search?: EodhdEndpointOverrideDto;

  @ApiPropertyOptional({ type: EodhdEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EodhdEndpointOverrideDto)
  quote?: EodhdEndpointOverrideDto;

  @ApiPropertyOptional({ type: EodhdEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EodhdEndpointOverrideDto)
  history?: EodhdEndpointOverrideDto;

  @ApiPropertyOptional({ type: EodhdEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EodhdEndpointOverrideDto)
  technical?: EodhdEndpointOverrideDto;

  @ApiPropertyOptional({ type: EodhdEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EodhdEndpointOverrideDto)
  intraday?: EodhdEndpointOverrideDto;

  @ApiPropertyOptional({ type: EodhdNewsOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EodhdNewsOverrideDto)
  news?: EodhdNewsOverrideDto;

  @ApiPropertyOptional({ type: EodhdEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EodhdEndpointOverrideDto)
  fundamentals?: EodhdEndpointOverrideDto;
}

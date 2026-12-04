import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

import { YoutubeEndpointOverrideDto } from './youtube-endpoint-override.dto.js';

export class YoutubeOverrideDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  apiKey?: string;

  @ApiPropertyOptional({ type: YoutubeEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => YoutubeEndpointOverrideDto)
  videos?: YoutubeEndpointOverrideDto;
}

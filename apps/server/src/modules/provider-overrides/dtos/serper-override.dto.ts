import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

import { RankedEndpointOverrideDto } from './ranked-endpoint-override.dto.js';
import { ScrapeOverrideDto } from './scrape-override.dto.js';
import { SearchEndpointOverrideDto } from './search-endpoint-override.dto.js';

export class SerperOverrideDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  apiKey?: string;

  @ApiPropertyOptional({ type: RankedEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RankedEndpointOverrideDto)
  web?: RankedEndpointOverrideDto;

  @ApiPropertyOptional({ type: SearchEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SearchEndpointOverrideDto)
  images?: SearchEndpointOverrideDto;

  @ApiPropertyOptional({ type: RankedEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RankedEndpointOverrideDto)
  news?: RankedEndpointOverrideDto;

  @ApiPropertyOptional({ type: RankedEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RankedEndpointOverrideDto)
  places?: RankedEndpointOverrideDto;

  @ApiPropertyOptional({ type: RankedEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RankedEndpointOverrideDto)
  shopping?: RankedEndpointOverrideDto;

  @ApiPropertyOptional({ type: RankedEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RankedEndpointOverrideDto)
  reviews?: RankedEndpointOverrideDto;

  @ApiPropertyOptional({ type: SearchEndpointOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SearchEndpointOverrideDto)
  videos?: SearchEndpointOverrideDto;

  @ApiPropertyOptional({ type: ScrapeOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ScrapeOverrideDto)
  scrape?: ScrapeOverrideDto;
}

import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { BrightDataOverrideDto } from './bright-data-override.dto.js';
import { EodhdOverrideDto } from './eodhd-override.dto.js';
import { ObsidianOverrideDto } from './obsidian-override.dto.js';
import { SerperOverrideDto } from './serper-override.dto.js';
import { SourcesOverrideDto } from './sources-override.dto.js';
import { YoutubeOverrideDto } from './youtube-override.dto.js';

/**
 * Runtime provider-overrides patch, keyed by provider id. Unknown provider
 * keys are rejected by the global ValidationPipe (`forbidNonWhitelisted`).
 */
export class ProviderOverridesPatchDto {
  @ApiPropertyOptional({ type: SerperOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SerperOverrideDto)
  serper?: SerperOverrideDto;

  @ApiPropertyOptional({ type: BrightDataOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => BrightDataOverrideDto)
  brightData?: BrightDataOverrideDto;

  @ApiPropertyOptional({ type: EodhdOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => EodhdOverrideDto)
  eodhd?: EodhdOverrideDto;

  @ApiPropertyOptional({ type: YoutubeOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => YoutubeOverrideDto)
  youtube?: YoutubeOverrideDto;

  @ApiPropertyOptional({ type: SourcesOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SourcesOverrideDto)
  sources?: SourcesOverrideDto;

  @ApiPropertyOptional({ type: ObsidianOverrideDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ObsidianOverrideDto)
  obsidian?: ObsidianOverrideDto;
}

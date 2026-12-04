import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

import { EncyclopediaSearchResultDto } from './encyclopedia-search-result.dto.js';
import { EncyclopediaSourceDocumentDto } from './encyclopedia-source-document.dto.js';

export class EncyclopediaSelectDto {
  @ApiProperty({
    description: 'Retrieval query the passages are selected against.',
    example: 'What is the capital of France?',
  })
  @IsString()
  query!: string;

  @ApiProperty({
    type: [EncyclopediaSourceDocumentDto],
    description: 'Fetched source documents to select from.',
  })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => EncyclopediaSourceDocumentDto)
  documents!: EncyclopediaSourceDocumentDto[];

  @ApiPropertyOptional({
    type: [EncyclopediaSearchResultDto],
    description:
      'Search results seen this turn — indexed as cheap Tier-1 snippet points.',
  })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => EncyclopediaSearchResultDto)
  @IsOptional()
  searchResults?: EncyclopediaSearchResultDto[];

  @ApiPropertyOptional({
    description:
      'Selection budget in chars; defaults to the server-side MEMORY_ENCYCLOPEDIA_BUDGET_CHARS.',
    example: 48000,
  })
  @IsInt()
  @Min(1000)
  @IsOptional()
  budgetChars?: number;

  @ApiPropertyOptional({
    description:
      'Partition that fetched the documents — provenance on stored chunks (the encyclopedia is global).',
    example: 'global',
  })
  @IsString()
  @IsOptional()
  partitionScope?: string;

  @ApiPropertyOptional({
    description:
      "The turn's chat model — threaded to the classification job when the select call crosses the classify threshold, so classification can run without a dedicated MEMORY_ENCYCLOPEDIA_CLASSIFY_MODEL.",
    example: 'qwen3:8b',
  })
  @IsString()
  @IsOptional()
  model?: string;
}

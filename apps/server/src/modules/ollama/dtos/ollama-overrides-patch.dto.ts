import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

/**
 * Partial patch for the Ollama connection override and its memory-sharing
 * preference. Each key merges into the stored overrides independently.
 * Mirrors the `OllamaOverridesPatch` service type.
 */
export class OllamaOverridesPatchDto {
  @ApiPropertyOptional({ example: 'http://127.0.0.1:11434/api' })
  @IsOptional()
  @IsString()
  host?: string;

  @ApiPropertyOptional({ example: 'sk-…' })
  @IsOptional()
  @IsString()
  apiKey?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  shareWithMemory?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  warmUpModels?: boolean;
}

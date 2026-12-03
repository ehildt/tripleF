import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

/** Partial patch for the memory app's independent Ollama connection. */
export class OllamaOverridesPatchDto {
  @ApiPropertyOptional({ example: 'http://127.0.0.1:11434/api' })
  @IsOptional()
  @IsString()
  host?: string;

  @ApiPropertyOptional({ example: 'sk-…', nullable: true, type: String })
  @IsOptional()
  @IsString()
  apiKey?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  warmUpModels?: boolean;
}

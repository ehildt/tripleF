import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class ConversationExchangeDto {
  @ApiProperty({ example: 'exchange-id-1' })
  @IsString()
  @IsNotEmpty()
  id!: string;

  @ApiProperty({ example: 'user' })
  @IsString()
  @IsNotEmpty()
  role!: 'user' | 'assistant';

  @ApiProperty({ example: 'Tell me about this image.' })
  @IsString()
  content!: string;

  @ApiPropertyOptional({ example: 'req-abc123' })
  @IsOptional()
  @IsString()
  requestId?: string;

  @ApiPropertyOptional({ example: 'done' })
  @IsOptional()
  @IsString()
  status?: 'pending' | 'streaming' | 'done' | 'error';

  @ApiPropertyOptional({ example: 1_700_000_000_000 })
  @IsOptional()
  @IsNumber()
  timestamp?: number;

  @ApiPropertyOptional({ example: 'llama3.2-vision:latest' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ example: 'harness' })
  @IsOptional()
  @IsString()
  event?: string;

  @ApiPropertyOptional({ example: 'room-1' })
  @IsOptional()
  @IsString()
  roomId?: string;

  @ApiPropertyOptional({ example: 'conv-123' })
  @IsOptional()
  @IsString()
  conversationId?: string;

  @ApiPropertyOptional({ example: 128 })
  @IsOptional()
  @IsNumber()
  promptEvalCount?: number;

  @ApiPropertyOptional({ example: 64 })
  @IsOptional()
  @IsNumber()
  evalCount?: number;

  @ApiPropertyOptional({ example: 64 })
  @IsOptional()
  @IsNumber()
  inputTokenDelta?: number;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  activity?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'Language the model chose to respond in (for activity labels).',
  })
  @IsOptional()
  @IsString()
  activityLanguage?: string;

  @ApiPropertyOptional()
  @IsOptional()
  reasoning?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  included?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mergeOrigin?: string[];

  @ApiPropertyOptional({ example: 'req-merged' })
  @IsOptional()
  @IsString()
  mergedInto?: string;

  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'object' },
    example: [{ name: 'search', category: 'web', status: 'start' }],
  })
  @IsOptional()
  @IsArray()
  toolCalls?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ example: 'news' })
  @IsOptional()
  @IsString()
  harnessTemplate?: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  harnessData?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 'streamed text' })
  @IsOptional()
  @IsString()
  text?: string;

  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'object' },
    example: [{ name: 'a.png', hash: 'abc123' }],
  })
  @IsOptional()
  @IsArray()
  images?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'object' },
    example: [{ name: 'notes.txt', hash: 'doc123' }],
  })
  @IsOptional()
  @IsArray()
  documents?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({
    description:
      'Chart series streamed from EODHD tools, keyed by tool name:ticker.',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  chartData?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Whether the buffered charts have been revealed.',
  })
  @IsOptional()
  revealCharts?: boolean;
}

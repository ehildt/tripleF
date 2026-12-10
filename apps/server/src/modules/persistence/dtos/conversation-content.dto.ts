import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

import { ConversationExchangeDto } from './conversation-exchange.dto.js';

export class ConversationContentDto {
  @ApiProperty({ example: 'conversation-id-1' })
  @IsString()
  @IsNotEmpty()
  id!: string;

  @ApiProperty({ example: 'conv-123' })
  @IsString()
  @IsNotEmpty()
  conversationId!: string;

  @ApiPropertyOptional({ example: 'New Conversation' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ example: 'llama3.2-vision:latest' })
  @IsOptional()
  @IsString()
  model?: string;

  @ApiPropertyOptional({ example: '65536' })
  @IsOptional()
  @IsString()
  numCtx?: string;

  @ApiPropertyOptional({ example: 'medium' })
  @IsOptional()
  @IsString()
  think?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  stream?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  obsidianAutoSave?: boolean;

  @ApiPropertyOptional({ example: 'tripleF/Combat Design.md' })
  @IsOptional()
  @IsString()
  obsidianWorkingNotePath?: string;

  @ApiPropertyOptional({
    example: 'tripleF/Space Roguelike - conversation-123',
  })
  @IsOptional()
  @IsString()
  obsidianConversationFolder?: string;

  @ApiPropertyOptional({ example: 'harness' })
  @IsOptional()
  @IsString()
  event?: string;

  @ApiPropertyOptional({ example: 'room-1' })
  @IsOptional()
  @IsString()
  roomId?: string;

  @ApiPropertyOptional({ example: 'temporary' })
  @IsOptional()
  @IsString()
  type?: 'temporary' | 'persistent';

  @ApiPropertyOptional({ example: 'analysis' })
  @IsOptional()
  @IsString()
  task?: string;

  @ApiProperty({ type: [ConversationExchangeDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConversationExchangeDto)
  exchanges!: ConversationExchangeDto[];

  @ApiPropertyOptional({ type: 'array', items: { type: 'object' } })
  @IsOptional()
  @IsArray()
  savedFileInfos?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ type: 'array', items: { type: 'object' } })
  @IsOptional()
  @IsArray()
  uploadedImages?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ type: 'array', items: { type: 'object' } })
  @IsOptional()
  @IsArray()
  uploadedDocuments?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'boolean' },
  })
  @IsOptional()
  imageSelectionSnapshot?: Record<string, boolean>;

  @ApiPropertyOptional({ type: 'array', items: { type: 'object' } })
  @IsOptional()
  @IsArray()
  subscriptions?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({ example: 1_700_000_000_000 })
  @IsOptional()
  @IsNumber()
  createdAt?: number;

  @ApiPropertyOptional({ example: 1_700_000_000_000 })
  @IsOptional()
  @IsNumber()
  updatedAt?: number;

  @ApiPropertyOptional({ example: '30.00', nullable: true })
  @IsOptional()
  @IsString()
  contextUsagePercent?: string | null;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  topicDrift?: Record<string, unknown>;

  @ApiPropertyOptional({ type: [String], maxItems: 100 })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(100)
  discardedRequestIds?: string[];
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

import { UpsertConversationDto } from './upsert-conversation.dto.js';

export class PruneConversationDto extends UpsertConversationDto {
  @ApiPropertyOptional({ example: 'req-deleted-pair' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  requestId?: string;

  @ApiProperty({ example: 'req-latest-remaining' })
  @IsString()
  @IsNotEmpty()
  latestRequestId!: string;

  @ApiProperty({
    type: [String],
    example: ['exchange-user', 'exchange-assistant'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  exchangeIds!: string[];
}

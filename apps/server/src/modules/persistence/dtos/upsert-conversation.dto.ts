import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';

import { ConversationContentDto } from './conversation-content.dto.js';

export class UpsertConversationDto {
  @ApiProperty({ type: ConversationContentDto })
  @ValidateNested()
  @Type(() => ConversationContentDto)
  content!: ConversationContentDto;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class WarmModelDto {
  @ApiProperty({
    description: 'The Memory model name to warm up',
    example: 'llama3.2:3b',
  })
  @IsString()
  model!: string;
}

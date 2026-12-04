import { ApiProperty } from '@nestjs/swagger';

export class WarmModelResponseDto {
  @ApiProperty({
    description: 'Whether the warm-up was accepted',
    example: true,
  })
  success!: boolean;

  @ApiProperty({
    description: 'The model that was warmed',
    example: 'llama3.2:3b',
  })
  model!: string;
}

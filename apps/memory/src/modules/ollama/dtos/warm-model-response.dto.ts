import { ApiProperty } from '@nestjs/swagger';

export class WarmModelResponseDto {
  @ApiProperty({
    description: 'Whether the best-effort warm-up request was accepted',
    example: true,
  })
  success!: boolean;

  @ApiProperty({
    description: 'The model submitted for warm-up',
    example: 'llama3.2:3b',
  })
  model!: string;
}

import { ApiProperty } from '@nestjs/swagger';

/** Acknowledgment returned after interpretation limits are persisted. */
export class InterpretOverridesUpdateResponseDto {
  @ApiProperty({
    description: 'Whether the interpretation update completed successfully.',
    example: true,
  })
  success!: true;
}

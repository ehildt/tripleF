import { ApiProperty } from '@nestjs/swagger';

/** Acknowledgment returned after preprocessing settings are persisted. */
export class SharpOverridesUpdateResponseDto {
  @ApiProperty({
    description: 'Whether the preprocessing update completed successfully.',
    example: true,
  })
  success!: true;
}

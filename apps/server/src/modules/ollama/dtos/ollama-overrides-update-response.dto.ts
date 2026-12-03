import { ApiProperty } from '@nestjs/swagger';

/** Acknowledgment returned after shared settings synchronize and persist. */
export class OllamaOverridesUpdateResponseDto {
  @ApiProperty({
    description: 'Whether the Ollama settings update completed successfully.',
    example: true,
  })
  success!: true;
}

import { ApiProperty } from '@nestjs/swagger';

/** Acknowledgment returned after server Ollama settings are accepted. */
export class OllamaOverridesUpdateResponseDto {
  @ApiProperty({
    description: 'Whether the Ollama settings update completed successfully.',
    example: true,
  })
  success!: true;
}

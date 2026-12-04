import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class EncyclopediaSourceDocumentDto {
  @ApiPropertyOptional({
    description: 'Source URL of the document.',
    example: 'https://example.com/article',
  })
  @IsString()
  @IsOptional()
  url?: string;

  @ApiPropertyOptional({
    description: 'Source title.',
    example: 'Article title',
  })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({
    description: 'Full text content of the document.',
    example: 'The article body…',
  })
  @IsString()
  content!: string;

  @ApiPropertyOptional({
    description: 'Mime type of the original upload (uploaded documents only).',
    example: 'application/pdf',
  })
  @IsString()
  @IsOptional()
  mimeType?: string;

  @ApiPropertyOptional({
    type: Number,
    description: 'Byte size of the original upload (uploaded documents only).',
    example: 245760,
  })
  @IsInt()
  @Min(0)
  @IsOptional()
  sizeBytes?: number;

  @ApiPropertyOptional({
    description:
      'Content hash of the ORIGINAL upload — the stored object identity (uploaded documents only).',
    example: 'a3b2c1',
  })
  @IsString()
  @IsOptional()
  originalHash?: string;
}

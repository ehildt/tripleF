import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class EncyclopediaSearchResultDto {
  @ApiProperty({
    description: 'Result URL.',
    example: 'https://example.com/article',
  })
  @IsString()
  url!: string;

  @ApiPropertyOptional({
    description: 'Result title.',
    example: 'Article title',
  })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiProperty({
    description: 'Search-result snippet (indexed as a Tier-1 point).',
    example: 'The result snippet…',
  })
  @IsString()
  snippet!: string;
}

import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * Ranked content/entity endpoint patch (web, news, places, shopping,
 * reviews): results are capped at the top 3. Ranking quality decays sharply
 * past the top 3, and Google-backed SERP providers resolve only the top 3
 * result links to real URLs — deeper links can arrive as unresolved
 * google.com/goto wrappers.
 */
export class RankedEndpointOverrideDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3)
  results?: number;
}

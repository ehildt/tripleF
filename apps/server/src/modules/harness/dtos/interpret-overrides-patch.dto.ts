import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

import {
  MAX_INTERPRET_MAX_ATTEMPTS,
  MIN_INTERPRET_MAX_ATTEMPTS,
} from '../configs/interpret-config.constant.js';

/** Backend-only patch for persisted interpretation limits. */
export class InterpretOverridesPatchDto {
  @ApiPropertyOptional({
    description: 'Total classifier attempts, including the initial call.',
    minimum: MIN_INTERPRET_MAX_ATTEMPTS,
    maximum: MAX_INTERPRET_MAX_ATTEMPTS,
  })
  @IsOptional()
  @IsInt()
  @Min(MIN_INTERPRET_MAX_ATTEMPTS)
  @Max(MAX_INTERPRET_MAX_ATTEMPTS)
  maxAttempts?: number;
}

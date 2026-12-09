import { Body, Controller, Delete, Get, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import type { InterpretConfig } from '../configs/interpret-config.service.types.js';
import { InterpretOverridesPatchDto } from '../dtos/interpret-overrides-patch.dto.js';
import { InterpretOverridesUpdateResponseDto } from '../dtos/interpret-overrides-update-response.dto.js';
import { InterpretOverridesService } from '../services/overrides/interpret-overrides.service.js';

@ApiTags('Interpret Overrides')
@Controller('interpret-overrides')
export class InterpretOverridesController {
  constructor(private readonly interpretOverrides: InterpretOverridesService) {}

  @Get()
  @ApiOperation({ summary: 'Current backend-owned interpretation limits' })
  getConfig(): InterpretConfig {
    return this.interpretOverrides.getConfig();
  }

  @Put()
  @ApiOperation({ summary: 'Persist backend-owned interpretation limits' })
  async updateConfig(
    @Body() body: InterpretOverridesPatchDto,
  ): Promise<InterpretOverridesUpdateResponseDto> {
    await this.interpretOverrides.updateConfig(body);
    return { success: true };
  }

  @Delete()
  @ApiOperation({ summary: 'Restore environment interpretation limits' })
  resetConfig(): Promise<InterpretConfig> {
    return this.interpretOverrides.resetConfig();
  }
}

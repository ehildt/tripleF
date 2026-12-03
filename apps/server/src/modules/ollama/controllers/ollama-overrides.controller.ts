import { Body, Controller, Delete, Get, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { OllamaOverridesPatchDto } from '../dtos/ollama-overrides-patch.dto.js';
import { OllamaOverridesUpdateResponseDto } from '../dtos/ollama-overrides-update-response.dto.js';
import { OllamaOverridesService } from '../services/ollama-overrides.service.js';
import type { OllamaConnectionSettings } from '../services/ollama-overrides.service.types.js';

@ApiTags('Ollama Overrides')
@Controller('ollama-overrides')
export class OllamaOverridesController {
  constructor(private readonly ollamaOverrides: OllamaOverridesService) {}

  @Get()
  @ApiOperation({ summary: 'Current Ollama connection (API keys masked)' })
  getConfig(): OllamaConnectionSettings {
    return this.ollamaOverrides.getMaskedConfig();
  }

  @Put()
  @ApiOperation({
    summary: 'Update Ollama connection, warm-up, and optional Memory sharing',
  })
  async updateConfig(
    @Body() body: OllamaOverridesPatchDto,
  ): Promise<OllamaOverridesUpdateResponseDto> {
    await this.ollamaOverrides.updateConfig(body ?? {});
    return { success: true };
  }

  @Delete()
  @ApiOperation({
    summary: 'Reset Ollama connection to its env defaults (API keys masked)',
  })
  async resetConfig(): Promise<OllamaConnectionSettings> {
    return this.ollamaOverrides.resetConfig();
  }
}

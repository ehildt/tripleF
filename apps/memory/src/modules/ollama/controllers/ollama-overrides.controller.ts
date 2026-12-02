import { Body, Controller, Delete, Get, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { OllamaOverridesPatchDto } from '../dtos/ollama-overrides-patch.dto.js';
import { OllamaOverridesService } from '../services/ollama-overrides.service.js';

@ApiTags('Memory Ollama')
@Controller('ollama-overrides')
export class OllamaOverridesController {
  constructor(private readonly ollamaOverrides: OllamaOverridesService) {}

  @Get()
  @ApiOperation({
    summary: 'Current memory Ollama connection (API keys masked)',
  })
  getConfig() {
    return this.ollamaOverrides.getMaskedConfig();
  }

  @Put()
  @ApiOperation({ summary: 'Update memory Ollama connection overrides' })
  updateConfig(@Body() body: OllamaOverridesPatchDto) {
    this.ollamaOverrides.updateConfig(body ?? {});
    return this.ollamaOverrides.getMaskedConfig();
  }

  @Delete()
  @ApiOperation({
    summary: 'Reset memory Ollama connection to its env defaults',
  })
  resetConfig() {
    return this.ollamaOverrides.resetConfig();
  }
}

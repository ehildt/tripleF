import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  OllamaApiService,
  type OllamaModelsCatalog,
} from '@triplef/ollama-api';

import { WarmModelDto } from '../dtos/warm-model.dto.js';
import { WarmModelResponseDto } from '../dtos/warm-model-response.dto.js';
import { ModelWarmupService } from '../services/model-warmup.service.js';

@ApiTags('Memory Ollama')
@Controller('ollama-models')
export class OllamaModelsController {
  constructor(
    private readonly ollamaApi: OllamaApiService,
    private readonly modelWarmup: ModelWarmupService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Models available through the memory Ollama connection',
  })
  getModels(): Promise<OllamaModelsCatalog> {
    return this.ollamaApi.getModels();
  }

  @Post('warm')
  @ApiOperation({
    summary: 'Best-effort warm-up for an enabled local Memory model',
  })
  warmModel(@Body() body: WarmModelDto): WarmModelResponseDto {
    this.modelWarmup.warm(body.model);
    return { success: true, model: body.model };
  }
}

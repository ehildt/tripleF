import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { OllamaApiService } from '@triplef/ollama-api';

@ApiTags('Memory Ollama')
@Controller('ollama-models')
export class OllamaModelsController {
  constructor(private readonly ollamaApi: OllamaApiService) {}

  @Get()
  @ApiOperation({
    summary: 'Models available through the memory Ollama connection',
  })
  getModels() {
    return this.ollamaApi.getModels();
  }
}

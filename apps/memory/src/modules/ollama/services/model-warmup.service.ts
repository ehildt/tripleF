import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { buildOllamaHeaders, OllamaApiService } from '@triplef/ollama-api';

import { OllamaConfigService } from '../configs/ollama-config.service.js';

import { OllamaOverridesService } from './ollama-overrides.service.js';

/** Match the default keep-alive window so resident models are not re-warmed. */
const WARM_DEDUPE_TTL_MS = 5 * 60_000;

/**
 * Preloads local Memory maintenance/research models after selection. Warm-up
 * is best-effort, uses Memory's effective connection, and never delays the
 * Settings write that selected the model.
 */
@Injectable()
export class ModelWarmupService {
  private readonly lastWarmAt = new Map<string, number>();

  constructor(
    private readonly logger: CoreLoggerService,
    private readonly ollamaConfig: OllamaConfigService,
    private readonly ollamaOverrides: OllamaOverridesService,
    private readonly ollamaApi: OllamaApiService,
  ) {}

  /** Start one enabled local warm-up per model and dedupe window. */
  warm(model: string): void {
    const trimmed = model.trim();
    if (!trimmed || !this.ollamaOverrides.getWarmUpModels()) return;

    const now = Date.now();
    const last = this.lastWarmAt.get(trimmed);
    if (last !== undefined && now - last < WARM_DEDUPE_TTL_MS) return;
    this.lastWarmAt.set(trimmed, now);

    void this.performWarm(trimmed);
  }

  private async performWarm(model: string): Promise<void> {
    try {
      await this.ollamaApi.getModels();
      if (this.ollamaApi.getModelOrigin(model) === 'cloud') return;

      const { host, apiKey } = this.ollamaOverrides.getConfig();
      const keepAlive = this.ollamaConfig.config.keepAlive;
      const url = host.startsWith('http')
        ? `${host}/generate`
        : `http://${host}/api/generate`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildOllamaHeaders(apiKey),
        },
        body: JSON.stringify({
          model,
          prompt: '',
          keep_alive: keepAlive,
          stream: false,
        }),
        cache: 'no-store',
      });
      if (!response.ok) {
        this.logger.warn(ModelWarmupService.name, {
          msg: 'Memory model warm-up failed',
          model,
          status: response.status,
        });
      }
    } catch (error) {
      this.logger.warn(ModelWarmupService.name, {
        msg: 'Memory model warm-up failed',
        err: error instanceof Error ? error : new Error(String(error)),
        model,
      });
    }
  }
}

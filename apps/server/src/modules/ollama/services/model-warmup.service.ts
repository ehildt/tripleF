import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { buildOllamaHeaders, OllamaApiService } from '@triplef/ollama-api';

import { OllamaConfigService } from '../configs/ollama-config.service.js';

import { OllamaOverridesService } from './ollama-overrides.service.js';

/**
 * How long a warm-up is considered fresh. Matches the default keepAlive
 * window (5m) so a model is not re-warmed on every selection while it is
 * still resident in Ollama.
 */
const WARM_DEDUPE_TTL_MS = 5 * 60_000;

/**
 * Pre-loads a model's weights in Ollama so the first real prompt does not
 * stall on a cold load. Fire-and-forget: the caller never waits on the
 * warm call, and a failure is logged, never surfaced. Cloud models are
 * served remotely and skipped after catalog resolution.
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

  /**
   * Warm a model unless it was warmed within the dedupe window. Returns
   * immediately; the generate call runs in the background.
   */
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

      const res = await fetch(url, {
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
      if (!res.ok) {
        this.logger.warn(ModelWarmupService.name, {
          msg: 'Model warm-up failed',
          model,
          status: res.status,
        });
      }
    } catch (error) {
      this.logger.warn(ModelWarmupService.name, {
        msg: 'Model warm-up failed',
        err: error instanceof Error ? error : new Error(String(error)),
        model,
      });
    }
  }
}

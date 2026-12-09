import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { retryWithBackoff } from '@triplef/helpers/retry-with-backoff';
import { z } from 'zod';

import { ProviderOverridesRepository } from '../../../persistence/services/provider-overrides.repository.js';
import {
  MAX_INTERPRET_MAX_ATTEMPTS,
  MIN_INTERPRET_MAX_ATTEMPTS,
} from '../../configs/interpret-config.constant.js';
import { InterpretConfigService } from '../../configs/interpret-config.service.js';
import type { InterpretConfig } from '../../configs/interpret-config.service.types.js';
import type { InterpretOverridesPatchDto } from '../../dtos/interpret-overrides-patch.dto.js';

import type { InterpretOverridesPatch } from './interpret-overrides.service.types.js';

const INTERPRET_PROVIDER_KEY = 'interpret';
const BOOT_RESTORE_ATTEMPTS = 5;
const LAZY_RESTORE_THROTTLE_MS = 10_000;
const persistedOverridesSchema = z.strictObject({
  maxAttempts: z
    .number()
    .int()
    .min(MIN_INTERPRET_MAX_ATTEMPTS)
    .max(MAX_INTERPRET_MAX_ATTEMPTS)
    .optional(),
});

/**
 * Backend-owned interpretation limits persisted over environment defaults.
 * The value is deliberately absent from dashboard settings and request DTOs.
 */
@Injectable()
export class InterpretOverridesService implements OnApplicationBootstrap {
  private overrides: InterpretOverridesPatch = {};
  private restored = false;
  private lastRestoreAttemptAt = 0;
  private restoreInFlight?: Promise<void>;

  constructor(
    private readonly logger: CoreLoggerService,
    private readonly interpretConfig: InterpretConfigService,
    private readonly repository: ProviderOverridesRepository,
  ) {}

  /** Restore the persisted limit with bounded backoff during cold starts. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      await retryWithBackoff(() => this.attemptRestore(), {
        attempts: BOOT_RESTORE_ATTEMPTS,
      });
    } catch (error) {
      this.logger.warn(InterpretOverridesService.name, {
        msg: 'Interpret overrides could not be loaded; retrying lazily on use',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /** Resolve the effective total-attempt limit for the next interpretation. */
  getConfig(): InterpretConfig {
    this.scheduleLazyRestore();
    return {
      maxAttempts:
        this.overrides.maxAttempts ?? this.interpretConfig.config.maxAttempts,
    };
  }

  /** Persist and apply one backend-owned interpretation patch. */
  async updateConfig(patch: InterpretOverridesPatchDto): Promise<void> {
    if (patch.maxAttempts === undefined) return;
    const next: InterpretOverridesPatch = {
      ...this.overrides,
      maxAttempts: patch.maxAttempts,
    };
    await this.repository.upsert(INTERPRET_PROVIDER_KEY, { ...next });
    this.restored = true;
    this.overrides = next;
  }

  /** Clear the persisted patch and restore the environment baseline. */
  async resetConfig(): Promise<InterpretConfig> {
    await this.repository.upsert(INTERPRET_PROVIDER_KEY, {});
    this.restored = true;
    this.overrides = {};
    return this.getConfig();
  }

  private async attemptRestore(): Promise<void> {
    this.lastRestoreAttemptAt = Date.now();
    const rows = await this.repository.findAll();
    if (this.restored) return;
    this.restored = true;
    const row = rows.find((entry) => entry.provider === INTERPRET_PROVIDER_KEY);
    if (!row) return;
    const parsed = persistedOverridesSchema.safeParse(row.values);
    if (!parsed.success) {
      this.logger.warn(InterpretOverridesService.name, {
        msg: 'Ignoring invalid persisted interpretation overrides',
      });
      return;
    }
    this.overrides = parsed.data;
  }

  private scheduleLazyRestore(): void {
    if (this.restored || this.restoreInFlight) return;
    if (Date.now() - this.lastRestoreAttemptAt < LAZY_RESTORE_THROTTLE_MS)
      return;
    this.restoreInFlight = this.runLazyRestore();
  }

  private async runLazyRestore(): Promise<void> {
    try {
      await this.attemptRestore();
      this.logger.info(InterpretOverridesService.name, {
        msg: 'Interpret overrides restored after a failed boot restore',
      });
    } catch (error) {
      this.logger.debug(InterpretOverridesService.name, {
        msg: 'Lazy restore of interpretation overrides failed',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    } finally {
      this.restoreInFlight = undefined;
    }
  }
}

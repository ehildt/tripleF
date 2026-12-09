import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { retryWithBackoff } from '@triplef/helpers/retry-with-backoff';

import { ProviderOverridesRepository } from '../../persistence/services/provider-overrides.repository.js';
import type { SharpDefaults } from '../configs/sharp-config.adapter.js';
import { SharpConfigService } from '../configs/sharp-config.service.js';
import type { SharpOptions } from '../dtos/sharp-options.dto.js';
import type { SharpOverridesPatchDto } from '../dtos/sharp-overrides-patch.dto.js';
import { mergeDefined } from '../helpers/merge-defined.helper.js';
import { parseSharpOverrides } from '../helpers/parse-sharp-overrides.helper.js';

import type { SharpOverridesPatch } from './sharp-overrides.service.types.js';

const SHARP_PROVIDER_KEY = 'sharp';
const BOOT_RESTORE_ATTEMPTS = 5;
const LAZY_RESTORE_THROTTLE_MS = 10_000;

/**
 * Persisted preprocessing overrides layered over env-backed Sharp defaults.
 * The dashboard reloads this effective configuration when the page starts.
 */
@Injectable()
export class SharpOverridesService implements OnApplicationBootstrap {
  private overrides: SharpOverridesPatch = {};
  private restored = false;
  private lastRestoreAttemptAt = 0;
  private restoreInFlight?: Promise<void>;

  constructor(
    private readonly logger: CoreLoggerService,
    private readonly sharpConfig: SharpConfigService,
    private readonly repository: ProviderOverridesRepository,
  ) {}

  /** Restore persisted preprocessing with bounded backoff during cold starts. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      await retryWithBackoff(() => this.attemptRestore(), {
        attempts: BOOT_RESTORE_ATTEMPTS,
      });
    } catch (error) {
      this.logger.warn(SharpOverridesService.name, {
        msg: 'Sharp overrides could not be loaded; retrying lazily on use',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /** The effective preprocessing config: env defaults + persisted overrides. */
  getConfig(): SharpDefaults {
    this.scheduleLazyRestore();
    const defaults = this.sharpConfig.defaults;
    return {
      enabled: this.overrides.enabled ?? defaults.enabled,
      resize: { ...defaults.resize, ...this.overrides.resize },
      variants: { ...defaults.variants, ...this.overrides.variants },
      parameters: { ...defaults.parameters, ...this.overrides.parameters },
    };
  }

  /** Persist and apply one partial preprocessing update. */
  async updateConfig(patch: SharpOverridesPatchDto): Promise<void> {
    const next: SharpOverridesPatch = {
      enabled: patch.enabled ?? this.overrides.enabled,
      resize: mergeDefined(this.overrides.resize, patch.resize),
      variants: mergeDefined(this.overrides.variants, patch.variants),
      parameters: mergeDefined(this.overrides.parameters, patch.parameters),
    };
    await this.repository.upsert(SHARP_PROVIDER_KEY, { ...next });
    this.restored = true;
    this.overrides = next;
  }

  /** Preprocessing options for the next job — undefined when disabled. */
  buildOptions(): SharpOptions | undefined {
    const config = this.getConfig();
    if (!config.enabled) return undefined;
    return {
      enabled: true,
      resize: config.resize,
      variants: config.variants,
      parameters: config.parameters,
    };
  }

  private async attemptRestore(): Promise<void> {
    this.lastRestoreAttemptAt = Date.now();
    const rows = await this.repository.findAll();
    if (this.restored) return;
    this.restored = true;
    const row = rows.find((entry) => entry.provider === SHARP_PROVIDER_KEY);
    if (!row) return;
    const overrides = parseSharpOverrides(row.values);
    if (!overrides) {
      this.logger.warn(SharpOverridesService.name, {
        msg: 'Ignoring invalid persisted Sharp overrides',
      });
      return;
    }
    this.overrides = overrides;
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
      this.logger.info(SharpOverridesService.name, {
        msg: 'Sharp overrides restored after a failed boot restore',
      });
    } catch (error) {
      this.logger.debug(SharpOverridesService.name, {
        msg: 'Lazy restore of Sharp overrides failed',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    } finally {
      this.restoreInFlight = undefined;
    }
  }
}

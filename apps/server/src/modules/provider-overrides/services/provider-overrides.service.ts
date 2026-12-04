import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { maskApiKey } from '@triplef/helpers/mask-api-key';
import { retryWithBackoff } from '@triplef/helpers/retry-with-backoff';

import { ProviderOverridesRepository } from '../../persistence/services/provider-overrides.repository.js';
import { SecretsCipherService } from '../../secrets/services/secrets-cipher.service.js';
import { BrightDataConfigService } from '../configs/bright-data-config.service.js';
import { EodhdConfigService } from '../configs/eodhd-config.service.js';
import { ObsidianConfigService } from '../configs/obsidian-config.service.js';
import { SerperConfigService } from '../configs/serper-config.service.js';
import { SourcesConfigService } from '../configs/sources-config.service.js';
import { YoutubeConfigService } from '../configs/youtube-config.service.js';
import {
  BOOT_RESTORE_ATTEMPTS,
  LAZY_RESTORE_THROTTLE_MS,
} from '../constants/provider-overrides.constant.js';
import { ProviderOverridesPatchDto } from '../dtos/provider-overrides-patch.dto.js';
import { applyOverrides } from '../helpers/apply-overrides.helper.js';
import { decryptOverridesSecrets } from '../helpers/decrypt-overrides-secrets.helper.js';
import { encryptOverridesSecrets } from '../helpers/encrypt-overrides-secrets.helper.js';
import { updateApiKeyOverride } from '../helpers/update-api-key-override.helper.js';

import { BrightDataDiscoveryService } from './brightdata-discovery.service.js';
import { EodhdDiscoveryService } from './eodhd-discovery.service.js';
import type {
  ProviderOverridesMaskedSnapshot,
  ProviderOverridesSnapshot,
} from './provider-overrides.service.types.js';
import { SerperDiscoveryService } from './serper-discovery.service.js';

@Injectable()
export class ProviderOverridesService implements OnApplicationBootstrap {
  private snapshot: ProviderOverridesSnapshot;
  private overrides: Record<string, Record<string, unknown>> = {};
  /** True once the database rows have been read (or live overrides written). */
  private restored = false;
  private lastRestoreAttemptAt = 0;
  private restoreInFlight?: Promise<void>;

  constructor(
    private readonly logger: CoreLoggerService,
    private readonly serperCfg: SerperConfigService,
    private readonly brightDataCfg: BrightDataConfigService,
    private readonly sourcesCfg: SourcesConfigService,
    private readonly youtubeCfg: YoutubeConfigService,
    private readonly eodhdCfg: EodhdConfigService,
    private readonly obsidianCfg: ObsidianConfigService,
    private readonly repository: ProviderOverridesRepository,
    private readonly cipher: SecretsCipherService,
    private readonly eodhdDiscovery: EodhdDiscoveryService,
    private readonly serperDiscovery: SerperDiscoveryService,
    private readonly brightDataDiscovery: BrightDataDiscoveryService,
  ) {
    this.snapshot = {
      serper: this.serperCfg.config,
      brightData: this.brightDataCfg.config,
      sources: this.sourcesCfg.config,
      youtube: this.youtubeCfg.config,
      eodhd: this.eodhdCfg.config,
      obsidian: this.obsidianCfg.config,
    };
  }

  /**
   * Restore persisted overrides from the database, decrypting the API keys
   * with the secrets cipher, with bounded backoff so a database that is
   * still warming up at boot does not leave the service keyless. A later
   * failure is no longer final: getConfig() re-attempts the restore,
   * throttled, until it succeeds. Rows written with a retired key are
   * re-encrypted with the active key in the same pass (lazy rotation).
   */
  async onApplicationBootstrap() {
    try {
      await retryWithBackoff(() => this.attemptRestore(), {
        attempts: BOOT_RESTORE_ATTEMPTS,
      });
      this.eodhdDiscovery.refresh(this.getConfig().eodhd.apiKey);
    } catch (error) {
      this.logger.warn(ProviderOverridesService.name, {
        msg: 'Provider overrides could not be loaded; staying in-memory and retrying lazily on use',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /**
   * Single restore attempt: read and apply all persisted rows. Throws when
   * the database is unreachable so the caller can retry.
   */
  private async attemptRestore(): Promise<void> {
    this.lastRestoreAttemptAt = Date.now();
    const rows = await this.repository.findAll();
    // A live Settings write landed mid-flight — it is fresher than any row.
    if (this.restored) return;
    this.restored = true;
    for (const row of rows) {
      const values = row.values;
      if (!values || typeof values !== 'object') continue;
      const record = values as Record<string, unknown>;
      // Legacy key from before the webpageFetch → scrape rename.
      if ('webpageFetch' in record && !('scrape' in record))
        record.scrape = record.webpageFetch;

      delete record.webpageFetch;
      const decrypted = decryptOverridesSecrets(
        { [row.provider]: record },
        (payload) => this.cipher.decrypt(payload),
      )[row.provider];
      this.overrides[row.provider] = decrypted;
      const persistedKey = record.apiKey;
      if (
        typeof persistedKey === 'string' &&
        this.cipher.needsReEncryption(persistedKey) &&
        typeof decrypted.apiKey === 'string'
      ) {
        this.persistProvider(row.provider);
        this.logger.info(ProviderOverridesService.name, {
          msg: 'Re-encrypted a persisted provider API key with the active secrets key',
          provider: row.provider,
        });
      }
    }
  }

  /**
   * Fire-and-forget re-restore after a failed boot restore. Throttled and
   * single-flighted so per-request getConfig() calls never hammer the
   * database; a successful attempt restores the overrides for all later
   * calls. Skipped once overrides exist — live Settings edits are fresher
   * than any persisted row.
   */
  private scheduleLazyRestore(): void {
    if (this.restored || this.restoreInFlight) return;
    if (Date.now() - this.lastRestoreAttemptAt < LAZY_RESTORE_THROTTLE_MS)
      return;
    this.restoreInFlight = this.runLazyRestore();
  }

  private async runLazyRestore(): Promise<void> {
    try {
      await this.attemptRestore();
      this.logger.info(ProviderOverridesService.name, {
        msg: 'Provider overrides restored from the database after a failed boot restore',
      });
    } catch (error) {
      this.logger.debug(ProviderOverridesService.name, {
        msg: 'Lazy restore of provider overrides failed',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    } finally {
      this.restoreInFlight = undefined;
    }
  }

  /**
   * The effective config with overrides applied, including the real API key.
   * For internal consumers only (tools, intent classification) — never
   * expose this to clients.
   */
  getConfig(): ProviderOverridesSnapshot {
    this.scheduleLazyRestore();
    const config = applyOverrides(this.snapshot, this.overrides);
    // Keep the capability snapshots warm for the effective keys.
    this.eodhdDiscovery.refresh(config.eodhd.apiKey);
    this.serperDiscovery.refresh(config.serper.apiKey);
    this.brightDataDiscovery.refresh(config.brightData.apiKey);
    return config;
  }

  /**
   * The effective config with the API key masked (abcd********wxyz).
   * This is the only config form that may leave the server.
   */
  getMaskedConfig(): ProviderOverridesMaskedSnapshot {
    const config = this.getConfig();
    return {
      ...config,
      serper: {
        ...config.serper,
        apiKey: maskApiKey(config.serper.apiKey),
        capabilities: this.serperDiscovery.getCached(),
      },
      brightData: {
        ...config.brightData,
        apiKey: maskApiKey(config.brightData.apiKey),
        capabilities: this.brightDataDiscovery.getCached(),
      },
      youtube: {
        ...config.youtube,
        apiKey: maskApiKey(config.youtube.apiKey),
      },
      eodhd: {
        ...config.eodhd,
        apiKey: maskApiKey(config.eodhd.apiKey),
        capabilities: this.eodhdDiscovery.getCached(),
      },
      obsidian: config.obsidian
        ? { ...config.obsidian, apiKey: maskApiKey(config.obsidian.apiKey) }
        : undefined,
    };
  }

  /**
   * Drop all overrides of one provider — the effective config falls back
   * to the pristine env defaults (including the env API key).
   */
  resetConfig(provider: string): void {
    // Live overrides are fresher than any persisted row — never restore over them.
    this.restored = true;
    delete this.overrides[provider];
    void this.repository.deleteByProvider(provider);
  }

  updateConfig(patch: ProviderOverridesPatchDto): void {
    this.restored = true;
    for (const [provider, values] of Object.entries(patch)) {
      if (!values) continue;
      if (!this.overrides[provider]) this.overrides[provider] = {};

      for (const [key, val] of Object.entries(values)) {
        // Class-transformed DTO instances carry every declared field as an
        // own prop (undefined when unset) — only merge fields actually sent.
        if (val === undefined) continue;
        if (key === 'apiKey') {
          updateApiKeyOverride(this.overrides, provider, val);
          continue;
        }
        this.overrides[provider][key] = val;
      }
      this.persistProvider(provider);
    }
  }

  /**
   * Persist one provider's overrides record with its API key encrypted.
   * Fire-and-forget: a database hiccup must not break the in-memory
   * override flow — the next successful write repairs the row.
   */
  private persistProvider(provider: string): void {
    const entry = this.overrides[provider];
    if (!entry || Object.keys(entry).length === 0) {
      void this.repository.deleteByProvider(provider);
      return;
    }
    const values = encryptOverridesSecrets({ [provider]: entry }, (plaintext) =>
      this.cipher.encrypt(plaintext),
    )[provider];
    void this.persistValues(provider, values);
  }

  private async persistValues(
    provider: string,
    values: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.repository.upsert(provider, values);
    } catch (error) {
      this.logger.warn(ProviderOverridesService.name, {
        msg: 'Failed to persist provider overrides',
        err: error instanceof Error ? error : new Error(String(error)),
        provider,
      });
    }
  }
}

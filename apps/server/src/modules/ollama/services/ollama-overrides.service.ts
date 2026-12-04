import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { isMaskedApiKey, maskApiKey } from '@triplef/helpers/mask-api-key';
import { retryWithBackoff } from '@triplef/helpers/retry-with-backoff';

import { ProviderOverridesRepository } from '../../persistence/services/provider-overrides.repository.js';
import { SecretsCipherService } from '../../secrets/services/secrets-cipher.service.js';
import { OllamaConfigService } from '../configs/ollama-config.service.js';

import type {
  OllamaConnectionConfig,
  OllamaConnectionSettings,
  OllamaOverridesPatch,
} from './ollama-overrides.service.types.js';

const OLLAMA_PROVIDER_KEY = 'ollama';

/** Boot restore: 5 attempts, 500ms → 8s backoff — spans compose cold starts. */
const BOOT_RESTORE_ATTEMPTS = 5;
/** Minimum pause between lazy restore attempts after a failed boot restore. */
const LAZY_RESTORE_THROTTLE_MS = 10_000;

/**
 * Ollama connection overrides layered over the env-backed defaults. The
 * Settings system tab writes patches here; consumers resolve the effective
 * connection at execution time, so the next request always uses the latest
 * settings. Overrides are persisted in the database with the API key
 * encrypted (see SecretsCipherService) and restored on boot; env vars
 * remain the baseline when nothing is persisted.
 */
@Injectable()
export class OllamaOverridesService implements OnApplicationBootstrap {
  private overrides: OllamaOverridesPatch = {};
  /** True once the database row has been read (or live overrides written). */
  private restored = false;
  private lastRestoreAttemptAt = 0;
  private restoreInFlight?: Promise<void>;

  constructor(
    private readonly logger: CoreLoggerService,
    private readonly ollamaCfg: OllamaConfigService,
    private readonly repository: ProviderOverridesRepository,
    private readonly cipher: SecretsCipherService,
  ) {}

  /**
   * Restore the persisted ollama override (decrypting the API key) with
   * bounded backoff so a database that is still warming up at boot does
   * not leave the service keyless. A later failure is no longer final:
   * getConfig() re-attempts the restore, throttled, until it succeeds.
   */
  async onApplicationBootstrap(): Promise<void> {
    try {
      await retryWithBackoff(() => this.attemptRestore(), {
        attempts: BOOT_RESTORE_ATTEMPTS,
      });
    } catch (error) {
      this.logger.warn(OllamaOverridesService.name, {
        msg: 'Ollama overrides could not be loaded; staying in-memory and retrying lazily on use',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /**
   * Single restore attempt: read and apply the persisted row. Throws when
   * the database is unreachable so the caller can retry.
   */
  private async attemptRestore(): Promise<void> {
    this.lastRestoreAttemptAt = Date.now();
    const rows = await this.repository.findAll();
    // A live Settings write landed mid-flight — it is fresher than any row.
    if (this.restored) return;
    this.restored = true;
    const row = rows.find((entry) => entry.provider === OLLAMA_PROVIDER_KEY);
    const values = row?.values;
    if (!values || typeof values !== 'object') return;
    const record = values as Record<string, unknown>;
    const { apiKey, warmUpModels, ...rest } = record;
    // Legacy sharing flags were UI-only state and have no runtime meaning.
    delete rest.shareWithMemory;
    this.overrides = { ...(rest as OllamaOverridesPatch) };
    if (typeof warmUpModels === 'boolean') {
      this.overrides.warmUpModels = warmUpModels;
    }
    if (typeof apiKey === 'string' && apiKey) {
      const decrypted = this.cipher.decrypt(apiKey);
      if (decrypted) this.overrides.apiKey = decrypted;
      if (decrypted && this.cipher.needsReEncryption(apiKey)) {
        this.persistOverrides();
        this.logger.info(OllamaOverridesService.name, {
          msg: 'Re-encrypted the persisted Ollama API key with the active secrets key',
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
      this.logger.info(OllamaOverridesService.name, {
        msg: 'Ollama overrides restored from the database after a failed boot restore',
      });
    } catch (error) {
      this.logger.debug(OllamaOverridesService.name, {
        msg: 'Lazy restore of Ollama overrides failed',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    } finally {
      this.restoreInFlight = undefined;
    }
  }

  /** Resolve the persisted warm-up value or the server default. */
  private resolveWarmUpModels(
    overrides: OllamaOverridesPatch = this.overrides,
  ): boolean {
    return overrides.warmUpModels ?? true;
  }

  /**
   * The effective connection with the real API key. For internal consumers
   * only (model calls, catalog, health) — never expose this to clients.
   */
  getConfig(): OllamaConnectionConfig {
    this.scheduleLazyRestore();
    return this.resolveConnection(this.overrides);
  }

  /** Resolve one candidate without mutating the live overrides. */
  private resolveConnection(
    overrides: OllamaOverridesPatch,
  ): OllamaConnectionConfig {
    return {
      host:
        overrides.host ??
        this.ollamaCfg.config.host ??
        'http://127.0.0.1:11434/api',
      apiKey: overrides.apiKey ?? this.ollamaCfg.config.apiKey,
    };
  }

  /** Current server-owned model warm-up preference. */
  getWarmUpModels(): boolean {
    this.scheduleLazyRestore();
    return this.resolveWarmUpModels();
  }

  /** The effective server connection with a masked API key. */
  getMaskedConfig(): OllamaConnectionSettings {
    const config = this.getConfig();
    return {
      host: config.host,
      apiKey: maskApiKey(config.apiKey),
      warmUpModels: this.resolveWarmUpModels(),
    };
  }

  /** Apply one server-owned settings patch. */
  async updateConfig(patch: OllamaOverridesPatch): Promise<void> {
    const next = this.resolveOverrides(patch);
    // Live overrides are fresher than any persisted row — never restore over them.
    this.restored = true;
    this.overrides = next;
    this.persistOverrides();
  }

  /** Drop connection overrides and restore the server's default warm-up. */
  async resetConfig(): Promise<OllamaConnectionSettings> {
    this.restored = true;
    this.overrides = { warmUpModels: true };
    this.persistOverrides();
    return this.getMaskedConfig();
  }

  /**
   * Persist the overrides with the API key encrypted. Fire-and-forget:
   * a database hiccup must not break the in-memory override flow.
   */
  private persistOverrides(): void {
    if (Object.keys(this.overrides).length === 0) {
      void this.repository.deleteByProvider(OLLAMA_PROVIDER_KEY);
      return;
    }
    const { apiKey, ...rest } = this.overrides;
    const values: Record<string, unknown> = { ...rest };
    if (apiKey) {
      const encrypted = this.cipher.encrypt(apiKey);
      if (encrypted) values.apiKey = encrypted;
    }
    void this.persistValues(values);
  }

  private async persistValues(values: Record<string, unknown>): Promise<void> {
    try {
      await this.repository.upsert(OLLAMA_PROVIDER_KEY, values);
    } catch (error) {
      this.logger.warn(OllamaOverridesService.name, {
        msg: 'Failed to persist Ollama overrides',
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }

  /**
   * Resolve a patch against the current overrides. Masked API keys are display
   * values and never replace the real key; an empty key restores the env
   * baseline. Hosts are normalized before being applied and persisted.
   */
  private resolveOverrides(patch: OllamaOverridesPatch): OllamaOverridesPatch {
    const next = { ...this.overrides };
    const host = patch.host?.trim();
    if (host) next.host = host.replace(/\/+$/, '');
    if (patch.apiKey !== undefined && !isMaskedApiKey(patch.apiKey)) {
      if (patch.apiKey.trim() === '') delete next.apiKey;
      else next.apiKey = patch.apiKey.trim();
    }
    if (patch.warmUpModels !== undefined) {
      next.warmUpModels = patch.warmUpModels;
    }
    return next;
  }
}

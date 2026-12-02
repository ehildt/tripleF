import { Injectable } from '@nestjs/common';
import {
  ObsidianClient,
  ObsidianClientError,
  type ObsidianServerInfo,
} from '@triplef/obsidian-api';

import { isSupportedObsidianVersion } from './is-supported-obsidian-version.helper.js';
import type {
  ObsidianConnectionState,
  ObsidianStatusSnapshot,
} from './obsidian-status.service.types.js';
import { ProviderOverridesService } from './provider-overrides.service.js';

/** Cached health result and the connection configuration that produced it. */
interface ObsidianStatusCacheEntry {
  /** Stable serialized connection configuration. */
  key: string;
  /** Last completed health snapshot. */
  result: ObsidianStatusSnapshot;
  /** Cache insertion timestamp in epoch milliseconds. */
  at: number;
}

import {
  MIN_OBSIDIAN_VERSION,
  MIN_PLUGIN_VERSION,
  STATUS_TTL_MS,
} from './obsidian-status.constant.js';

/** Short-cached, single-flighted health probe for local or remote Obsidian. */
@Injectable()
export class ObsidianStatusService {
  private cached?: ObsidianStatusCacheEntry;
  private inFlight?: Promise<ObsidianStatusSnapshot>;

  constructor(private readonly providerOverrides: ProviderOverridesService) {}

  async check(force = false): Promise<ObsidianStatusSnapshot> {
    const config = this.providerOverrides.getConfig().obsidian;
    if (!config) return this.result('unconfigured');
    if (!config.enabled) return this.result('disabled');
    if (!config.baseUrl || !config.apiKey) return this.result('unconfigured');

    const key = JSON.stringify(config);
    if (
      !force &&
      this.cached?.key === key &&
      Date.now() - this.cached.at < STATUS_TTL_MS
    ) {
      return this.cached.result;
    }
    if (this.inFlight) return this.inFlight;

    this.inFlight = this.runProbe(key, config);
    return this.inFlight;
  }

  private async runProbe(
    key: string,
    config: NonNullable<
      ReturnType<ProviderOverridesService['getConfig']>['obsidian']
    >,
  ): Promise<ObsidianStatusSnapshot> {
    try {
      return await this.probe(key, config);
    } finally {
      this.inFlight = undefined;
    }
  }

  private async probe(
    key: string,
    config: NonNullable<
      ReturnType<ProviderOverridesService['getConfig']>['obsidian']
    >,
  ): Promise<ObsidianStatusSnapshot> {
    let result: ObsidianStatusSnapshot;
    try {
      const info = await new ObsidianClient(config).getServerInfo();
      result = this.mapServerInfo(info);
    } catch (error) {
      result = this.result(this.mapError(error));
    }
    this.cached = { key, result, at: Date.now() };
    return result;
  }

  private mapServerInfo(info: ObsidianServerInfo): ObsidianStatusSnapshot {
    const common = {
      pluginVersion: info.versions?.self,
      obsidianVersion: info.versions?.obsidian,
    };
    if (info.service !== 'Obsidian Local REST API') {
      return this.result('invalid_response', common);
    }
    if (info.authenticated !== true) return this.result('unauthorized', common);
    if (
      !isSupportedObsidianVersion(info.versions?.self, MIN_PLUGIN_VERSION) ||
      !isSupportedObsidianVersion(info.versions?.obsidian, MIN_OBSIDIAN_VERSION)
    ) {
      return this.result('unsupported', common);
    }
    return this.result('ready', common);
  }

  private mapError(error: unknown): ObsidianConnectionState {
    const normalized = ObsidianClientError.from(error);
    if (normalized.code === 'tls_error') return 'tls_error';
    if (normalized.code === 'unauthorized') return 'unauthorized';
    if (normalized.code === 'invalid_response') return 'invalid_response';
    return 'unreachable';
  }

  private result(
    state: ObsidianConnectionState,
    versions: Pick<
      ObsidianStatusSnapshot,
      'pluginVersion' | 'obsidianVersion'
    > = {},
  ): ObsidianStatusSnapshot {
    return { state, checkedAt: new Date().toISOString(), ...versions };
  }
}

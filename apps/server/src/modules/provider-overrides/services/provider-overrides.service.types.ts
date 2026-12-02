import type { BrightDataConfig } from '../configs/bright-data-config.adapter.js';
import type { EodhdConfig } from '../configs/eodhd-config.adapter.js';
import type { ObsidianConfig } from '../configs/obsidian-config.adapter.js';
import type { SerperConfig } from '../configs/serper-config.adapter.js';
import type { SourcesConfig } from '../configs/sources-config.adapter.js';
import type { YoutubeConfig } from '../configs/youtube-config.adapter.js';

import type { BrightDataCapabilities } from './brightdata-discovery.service.types.js';
import type { EodhdCapabilities } from './eodhd-discovery.service.types.js';
import type { SerperCapabilities } from './serper-discovery.service.types.js';

/** Serper configuration returned with masked credentials and discovery state. */
type MaskedSerperConfig = SerperConfig & {
  /** Cached Serper endpoint capabilities discovered for the effective key. */
  capabilities?: SerperCapabilities;
};

/** Bright Data configuration returned with masked credentials and discovery state. */
type MaskedBrightDataConfig = BrightDataConfig & {
  /** Cached Bright Data endpoint capabilities discovered for the effective key. */
  capabilities?: BrightDataCapabilities;
};

/** EODHD configuration returned with masked credentials and discovery state. */
type MaskedEodhdConfig = EodhdConfig & {
  /** Cached EODHD endpoint capabilities discovered for the effective key. */
  capabilities?: EodhdCapabilities;
};

/** The effective provider-overrides configuration the service holds in memory. */
export interface ProviderOverridesSnapshot {
  /** Serper override config. */
  serper: SerperConfig;
  /** BrightData override config. */
  brightData: BrightDataConfig;
  /** Search-source overrides. */
  sources: SourcesConfig;
  /** YouTube override config. */
  youtube: YoutubeConfig;
  /** EODHD override config. */
  eodhd: EodhdConfig;
  /** Optional until persisted/configured Obsidian is present. */
  obsidian?: ObsidianConfig;
}

/** The stored snapshot with secrets masked and live-discovered provider capabilities merged in. */
export interface ProviderOverridesMaskedSnapshot extends Omit<
  ProviderOverridesSnapshot,
  'serper' | 'brightData' | 'eodhd'
> {
  /** Serper config with the key masked and discovered capabilities attached. */
  serper: MaskedSerperConfig;
  /** BrightData config with the key masked and discovered capabilities attached. */
  brightData: MaskedBrightDataConfig;
  /** EODHD config with the key masked and discovered capabilities attached. */
  eodhd: MaskedEodhdConfig;
}

import type { ObsidianIntegrationConfig } from '@/api/obsidian.api.types';
import type { ServerOllamaConnectionConfig } from '@/types/ollama-connection-config.model';

export interface EndpointConfig {
  /** Whether this endpoint participates in provider requests. */
  enabled: boolean;
  /** Maximum number of results requested from the endpoint. */
  results: number;
}

/** Shared shape of the scrape toggle exposed by scraping providers. */
interface ScrapeConfig {
  /** Whether scraping is enabled for the provider. */
  enabled: boolean;
}

export interface SerperCapabilities {
  /** Credits remaining on the Serper account when last checked. */
  remainingCredits?: number;
  /** Account request-rate limit reported by Serper. */
  rateLimit?: number;
  /** Timestamp of the latest capability lookup. */
  checkedAt?: string;
}

export interface SerperConfig {
  /** Whether Serper-backed tools are enabled. */
  enabled: boolean;
  /** Masked Serper API key supplied by the server. */
  apiKey?: string;
  /** Web-search endpoint configuration. */
  web: EndpointConfig;
  /** Image-search endpoint configuration. */
  images: EndpointConfig;
  /** News-search endpoint configuration. */
  news: EndpointConfig;
  /** Place-search endpoint configuration. */
  places: EndpointConfig;
  /** Shopping-search endpoint configuration. */
  shopping: EndpointConfig;
  /** Review-search endpoint configuration. */
  reviews: EndpointConfig;
  /** Video-search endpoint configuration. */
  videos: EndpointConfig;
  /** Serper scrape endpoint toggle. */
  scrape: ScrapeConfig;
  /** Account capabilities discovered from the configured API key. */
  capabilities?: SerperCapabilities;
}

export interface BrightDataCapabilities {
  /** Human-readable account status returned by Bright Data. */
  status?: string;
  /** Customer identifier associated with the API key. */
  customer?: string;
  /** Whether the account can currently issue requests. */
  canMakeRequests?: boolean;
  /** Authentication failure explanation supplied by the provider. */
  authFailReason?: string;
  /** Remaining account balance. */
  balance?: number;
  /** Remaining request credit. */
  credit?: number;
  /** Prepayment amount reported for the account. */
  prepayment?: number;
  /** Costs that have not yet settled. */
  pendingCosts?: number;
  /** Failure encountered while reading balance information. */
  balanceError?: string;
  /** Timestamp of the latest capability lookup. */
  checkedAt?: string;
}

export interface BrightDataConfig {
  /** Whether Bright Data-backed tools are enabled. */
  enabled: boolean;
  /** Masked Bright Data API key supplied by the server. */
  apiKey?: string;
  /** SERP zone used for search requests. */
  serpZone?: string;
  /** Unlocker zone used for page retrieval. */
  unlockerZone?: string;
  /** Web-search endpoint configuration. */
  web: EndpointConfig;
  /** Image-search endpoint configuration. */
  images: EndpointConfig;
  /** News-search endpoint configuration. */
  news: EndpointConfig;
  /** Place-search endpoint configuration. */
  places: EndpointConfig;
  /** Shopping-search endpoint configuration. */
  shopping: EndpointConfig;
  /** Video-search endpoint configuration. */
  videos: EndpointConfig;
  /** Bright Data scrape endpoint toggle. */
  scrape: ScrapeConfig;
  /** Account capabilities discovered from the configured API key. */
  capabilities?: BrightDataCapabilities;
}

export interface YouTubeConfig {
  /** Whether YouTube-backed tools are enabled. */
  enabled: boolean;
  /** Masked YouTube API key supplied by the server. */
  apiKey?: string;
  /** Video-search endpoint configuration. */
  videos: EndpointConfig;
}

/** Availability of the individual EODHD API endpoint groups. */
type EodhdEndpointCapabilities = {
  /** Whether symbol and text search are available. */
  search: boolean;
  /** Whether real-time quotes are available. */
  quote: boolean;
  /** Whether historical price queries are available. */
  history: boolean;
  /** Whether technical indicators are available. */
  technical: boolean;
  /** Whether intraday prices are available. */
  intraday: boolean;
  /** Whether financial news is available. */
  news: boolean;
  /** Whether fundamental company data is available. */
  fundamentals: boolean;
};

export interface EodhdCapabilities {
  /** Subscription plan name reported by EODHD. */
  plan?: string;
  /** Subscription category reported by EODHD. */
  subscriptionType?: string;
  /** Account display name. */
  name?: string;
  /** Account email address. */
  email?: string;
  /** API calls used on the latest active day. */
  apiRequests?: number;
  /** Date associated with the reported request usage. */
  apiRequestsDate?: string;
  /** Daily request limit for the account. */
  dailyRateLimit?: number;
  /** Additional request allowance outside the daily limit. */
  extraLimit?: number;
  /** Availability of each EODHD endpoint group. */
  endpoints: EodhdEndpointCapabilities;
  /** Timestamp of the latest capability lookup. */
  checkedAt?: string;
}

export interface EodhdConfig {
  /** Whether EODHD-backed tools are enabled. */
  enabled: boolean;
  /** Masked EODHD API key supplied by the server. */
  apiKey?: string;
  /** Symbol-search endpoint configuration. */
  search: EndpointConfig;
  /** Quote endpoint configuration. */
  quote: EndpointConfig;
  /** Historical-price endpoint configuration. */
  history: EndpointConfig;
  /** Technical-indicator endpoint configuration. */
  technical: EndpointConfig;
  /** Intraday-price endpoint configuration. */
  intraday: EndpointConfig;
  /** Financial-news endpoint configuration. */
  news: EndpointConfig;
  /** Fundamentals endpoint configuration. */
  fundamentals: EndpointConfig;
  /** Plan + active-source info discovered from the API key. */
  capabilities?: EodhdCapabilities;
}

export interface SourcesConfig {
  /** Preferred content domains supplied to search tools. */
  preferred: string[];
  /** Blocked content domains excluded from search tools. */
  blocked: string[];
  /**
   * How many web image candidates the pipeline pools for the image-analysis
   * templates (describe/compare/ocr) for the model to pick from by
   * search-result evidence. An explicit count in the user's prompt still wins.
   */
  imageTaskReferenceCount: number;
}

export type ProviderKey =
  'serper' | 'brightData' | 'ollama' | 'youtube' | 'eodhd' | 'obsidian';

/** Resettable top-level config sections (provider or the sources list). */
export type ConfigSectionKey = ProviderKey | 'sources';

export type ProviderConfig =
  | SerperConfig
  | BrightDataConfig
  | YouTubeConfig
  | EodhdConfig
  | ObsidianIntegrationConfig;

export interface ProviderOverridesSnapshot {
  /** Serper provider configuration. */
  serper: SerperConfig;
  /** Bright Data provider configuration. */
  brightData: BrightDataConfig;
  /** Preferred and blocked source configuration. */
  sources: SourcesConfig;
  /** Chat-owned Ollama connection and memory-sharing configuration. */
  ollama: ServerOllamaConnectionConfig;
  /** YouTube provider configuration. */
  youtube: YouTubeConfig;
  /** EODHD provider configuration. */
  eodhd: EodhdConfig;
  /** Obsidian integration configuration. */
  obsidian: ObsidianIntegrationConfig;
}

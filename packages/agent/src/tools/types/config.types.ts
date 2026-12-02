import type { ObsidianConfig } from '@triplef/obsidian-api';

/**
 * Tool-facing provider config shapes. The server's provider-overrides config
 * satisfies these structurally, so the tools stay decoupled from app config.
 */

/** One provider endpoint whose result count can be configured. */
export interface ProviderEndpointConfig {
  /** Whether this endpoint may be offered and executed. */
  enabled: boolean;
  /** Maximum number of results requested from the provider. */
  results: number;
}

/** Scrape endpoint configuration, which has no result-count setting. */
interface ScrapeConfig {
  /** Whether webpage scraping may be offered and executed. */
  enabled: boolean;
}

/** Serper provider and endpoint configuration used by tool factories. */
export interface SerperConfig {
  /** Whether Serper tools are globally enabled. */
  enabled: boolean;
  /** Credential used to execute Serper requests. */
  apiKey?: string;
  /** Web-search endpoint settings. */
  web: ProviderEndpointConfig;
  /** Image-search endpoint settings. */
  images: ProviderEndpointConfig;
  /** News-search endpoint settings. */
  news: ProviderEndpointConfig;
  /** Places-search endpoint settings. */
  places: ProviderEndpointConfig;
  /** Shopping-search endpoint settings. */
  shopping: ProviderEndpointConfig;
  /** Business-review endpoint settings. */
  reviews: ProviderEndpointConfig;
  /** Video-search endpoint settings. */
  videos: ProviderEndpointConfig;
  /** Webpage-scrape endpoint settings. */
  scrape: ScrapeConfig;
}

/** Bright Data provider and endpoint configuration used by tool factories. */
export interface BrightDataConfig {
  /** Whether Bright Data tools are globally enabled. */
  enabled: boolean;
  /** Credential used to execute Bright Data requests. */
  apiKey?: string;
  /** SERP zone used for search endpoints. */
  serpZone?: string;
  /** Web Unlocker zone used for webpage scraping. */
  unlockerZone?: string;
  /** Web-search endpoint settings. */
  web: ProviderEndpointConfig;
  /** Image-search endpoint settings. */
  images: ProviderEndpointConfig;
  /** News-search endpoint settings. */
  news: ProviderEndpointConfig;
  /** Places-search endpoint settings. */
  places: ProviderEndpointConfig;
  /** Shopping-search endpoint settings. */
  shopping: ProviderEndpointConfig;
  /** Video-search endpoint settings. */
  videos: ProviderEndpointConfig;
  /** Webpage-scrape endpoint settings. */
  scrape: ScrapeConfig;
}

/** EODHD news settings with an optional model-facing body cap. */
export interface EodhdNewsConfig extends ProviderEndpointConfig {
  /** Optional news-body cap in characters; undefined or 0 leaves text unchanged. */
  snippetChars?: number;
}

/** EODHD provider and market-data endpoint configuration. */
export interface EodhdConfig {
  /** Whether EODHD tools are globally enabled. */
  enabled: boolean;
  /** Credential used to execute EODHD requests. */
  apiKey?: string;
  /** Ticker-search endpoint settings. */
  search: ProviderEndpointConfig;
  /** Current-quote endpoint settings. */
  quote: ProviderEndpointConfig;
  /** Daily-history endpoint settings. */
  history: ProviderEndpointConfig;
  /** Technical-indicator endpoint settings. */
  technical: ProviderEndpointConfig;
  /** Intraday-history endpoint settings. */
  intraday: ProviderEndpointConfig;
  /** Financial-news endpoint settings. */
  news: EodhdNewsConfig;
  /** Fundamentals endpoint settings. */
  fundamentals: ProviderEndpointConfig;
}

/** YouTube Data API configuration. */
export interface YoutubeConfig {
  /** Whether YouTube tools are globally enabled. */
  enabled: boolean;
  /** Credential used to execute YouTube requests. */
  apiKey?: string;
  /** Video-search endpoint settings. */
  videos: ProviderEndpointConfig;
}

/** Runtime source policy applied to retrieved articles and media. */
export interface SourcesConfig {
  /** Preferred source entries used as soft ranking guidance. */
  preferred: string[];
  /** Blocked source entries excluded from primary content. */
  blocked: string[];
  /** Maximum cloud reference candidates offered for image-analysis tasks. */
  imageTaskReferenceCount: number;
}

/** Complete provider snapshot consulted by agent tool factories. */
export interface ToolConfigSnapshot {
  /** Serper provider and endpoint settings. */
  serper: SerperConfig;
  /** Bright Data provider and endpoint settings. */
  brightData: BrightDataConfig;
  /** Source ranking and exclusion policy. */
  sources: SourcesConfig;
  /** YouTube provider and endpoint settings. */
  youtube: YoutubeConfig;
  /** EODHD provider and endpoint settings. */
  eodhd: EodhdConfig;
  /** Optional Obsidian connection, absent until configured by the host app. */
  obsidian?: ObsidianConfig;
}

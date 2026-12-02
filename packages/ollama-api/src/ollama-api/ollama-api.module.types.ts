import type { FactoryProvider, ModuleMetadata } from '@nestjs/common';

import type { OllamaConnection } from './ollama-api.model.ts';

/** Runtime configuration supplied to `OllamaApiModule.registerAsync`. */
export type OllamaApiConfig = {
  /**
   * Resolve the effective connection per call. The consuming app supplies
   * the resolver (e.g. env defaults layered with live overrides), so
   * connection changes take effect immediately without a restart.
   */
  resolveConnection: () => OllamaConnection;
  /** Catalog cache TTL in ms. Defaults to DEFAULT_MODELS_CACHE_TTL_MS. */
  modelsCacheTtlMs?: number;
  /** Per-model `/api/show` cache TTL in ms. Defaults to DEFAULT_SHOW_CACHE_TTL_MS. */
  showCacheTtlMs?: number;
  /**
   * When set, the model-origin catalog is warmed at boot and re-fetched on
   * this interval. Apps without an endpoint that warms the catalog lazily
   * enable this, so getModelOrigin never falls back to 'local' for cloud
   * models (which would route them at the wrong host).
   */
  refreshIntervalMs?: number;
};

/** Nest factory signature that produces the Ollama API runtime configuration. */
export type OllamaApiConfigFactory = FactoryProvider<OllamaApiConfig>['useFactory'];

/** Registration options accepted by `OllamaApiModule.registerAsync`. */
export type OllamaApiModuleProps = {
  /** Whether Nest exposes the registered providers throughout the application. */
  global?: boolean;
  /**
   * Modules the config factory depends on (the `inject` tokens resolve from
   * here plus global providers) — e.g. the feature module exporting the
   * overrides service when it is not globally visible.
   */
  imports?: ModuleMetadata['imports'];
  /** Provider tokens Nest resolves and passes to `useFactory` in order. */
  inject?: FactoryProvider['inject'];
  /** Factory that creates the runtime configuration from injected providers. */
  useFactory: OllamaApiConfigFactory;
};

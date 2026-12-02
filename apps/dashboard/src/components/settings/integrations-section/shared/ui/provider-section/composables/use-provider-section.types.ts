import type { ComputedRef } from 'vue';

/** Endpoint configuration required by the shared field grid. */
export interface ProviderEndpointConfig {
  /** Whether the endpoint is enabled. */
  enabled: boolean;
  /** Optional maximum result count configured for the endpoint. */
  results?: number;
}

/** One provider configuration entry eligible for endpoint-field rendering. */
export type ProviderEndpointEntry = [
  name: string,
  value: ProviderEndpointConfig,
];

/** Display state and field-grid derivations owned by the provider section. */
export interface ProviderSectionSurface {
  /** Whether all endpoint controls are disabled with the provider. */
  isContentDisabled: ComputedRef<boolean>;
  /** Whether plan capabilities explicitly disable an endpoint. */
  isEndpointUnavailable: (name: string) => boolean;
  /** Sorted endpoint entries with credential and provider-level keys removed. */
  endpointEntries: ComputedRef<ProviderEndpointEntry[]>;
  /** Read an endpoint's optional result-count setting. */
  getResults: (value: unknown) => number | undefined;
  /** Number of endpoint fields rendered per row. */
  itemsPerRow: ComputedRef<number>;
  /** Number of prepended fields rendered per row. */
  prependItemsPerRow: ComputedRef<number>;
  /** Localized endpoint labels keyed by configuration field name. */
  endpointLabels: ComputedRef<Record<string, string>>;
}

import type { LucideIcon } from '@lucide/vue';

import type { ProviderConfig } from '../../../../settings-config.model';

/** Payload emitted when an endpoint result-count field changes. */
export interface ProviderEndpointResultsUpdate {
  /** Provider configuration key for the endpoint. */
  name: string;
  /** Raw field value converted to a string by the component. */
  value: string;
}

/** Configuration and presentation inputs for the shared provider section. */
export interface ProviderSectionProps {
  /** Effective provider configuration rendered by the section. */
  config: ProviderConfig;
  /** Localized descriptions keyed by configuration field name. */
  descriptions: Record<string, string>;
  /** Whether the provider has sufficient credentials to enable its fields. */
  configured: boolean;
  /** Proper integration name interpolated into the visible guide-link label. */
  guideName: string;
  /** Absolute project-wiki URL for this integration's setup guide. */
  guideUrl: string;
  /** Optional Lucide icons keyed by configuration field name. */
  icons?: Record<string, LucideIcon>;
  /** Optional result-count maxima keyed by endpoint name. */
  endpointMaxResults?: Record<string, number>;
  /** Per-endpoint availability (e.g. from a plan's capabilities). When a
   *  key is explicitly `false` the endpoint toggle is locked off; absent
   *  keys stay enabled so unknown availability never blocks a toggle. */
  endpointAvailability?: Record<string, boolean>;
  /** Override the prepend slot's items-per-row (defaults to half the
   *  prepend field count, capped at 2). */
  prependItemsPerRow?: number;
  /** Override the endpoint fields' items-per-row (defaults to half the
   *  endpoint count, capped at 2). */
  itemsPerRow?: number;
}

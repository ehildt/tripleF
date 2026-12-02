import type { LucideIcon } from '@lucide/vue';

import type { ProviderOverridesSnapshot } from '../settings-config.model';

/**
 * The IntegrationId identifies one tile in the integrations grid. Provider
 * ids match their ProviderOverridesSnapshot section so the tile can read
 * `enabled`/credentials straight from the config snapshot.
 */
export type IntegrationId =
  'serper' | 'brightData' | 'youtube' | 'eodhd' | 'obsidian' | 'sources';

export interface IntegrationMeta {
  /** Integration and provider-overrides section identifier. */
  id: IntegrationId;
  /** i18n key for the tile name and the drawer title. */
  nameKey: string;
  /** i18n key for the one-line tile description. */
  descriptionKey: string;
  /** i18n key for the quick-toggle tooltip (toggleable tiles only). */
  toggleTitleKey?: string;
  /** Lucide glyph used when no first-party SVG artwork is supplied. */
  icon?: LucideIcon;
  /** Optional trusted inline SVG artwork, used instead of a Lucide icon. */
  iconSvg?: string;
  /** Whether the integration can be switched on/off (sources cannot). */
  toggleable: boolean;
  /** Whether usable credentials exist — drives the quick-toggle gating. */
  isConfigured: (config: ProviderOverridesSnapshot) => boolean;
}

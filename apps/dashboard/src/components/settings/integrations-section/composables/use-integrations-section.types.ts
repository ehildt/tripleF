import type { IntegrationTileStateTone } from '../integration-tile/IntegrationTile.types';
import type { IntegrationMeta } from '../integrations.model';

/** View model for one tile in the integrations grid (i18n resolved). */
export interface IntegrationTileView {
  /** Static integration metadata consumed by the tile and drawer actions. */
  meta: IntegrationMeta;
  /** Localized integration name. */
  name: string;
  /** Localized integration description. */
  description: string;
  /** Toggle state; null for non-toggleable entries (sources). */
  isEnabled: boolean | null;
  /** Whether credentials exist — drives the toggle's off-state color. */
  isConfigured: boolean;
  /** Visual status modifier supplied directly to the presentational tile. */
  stateTone: IntegrationTileStateTone;
  /** Optional localized tooltip for the quick-toggle control. */
  toggleTitle?: string;
  /** Accessible name of the tile body button ("Open X configuration"). */
  openLabel: string;
}

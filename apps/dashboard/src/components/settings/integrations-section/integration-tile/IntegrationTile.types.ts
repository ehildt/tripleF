import type { LucideIcon } from '@lucide/vue';

export type IntegrationTileStateTone = 'ok' | 'warn' | 'error' | null;

export interface IntegrationTileProps {
  /** Lucide glyph rendered when no trusted first-party SVG is supplied. */
  icon?: LucideIcon;
  /** Trusted first-party SVG source; takes precedence over the Lucide icon. */
  iconSvg?: string;
  /** Provider name, also used as the drawer title. */
  name: string;
  /** One-line summary shown under the name. */
  description: string;
  /**
   * On/off state for the quick-toggle in the top-right corner. `null`
   * hides the toggle (non-toggleable entries like the sources list).
   */
  isEnabled: boolean | null;
  /** Whether credentials exist — colors the toggle yellow/red when off. */
  isConfigured: boolean;
  /** Visual status modifier derived from the enabled/configured state. */
  stateTone: IntegrationTileStateTone;
  /** Tooltip for the quick-toggle (required when `isEnabled` is set). */
  toggleTitle?: string;
  /** Accessible name of the clickable tile surface. */
  openLabel: string;
}

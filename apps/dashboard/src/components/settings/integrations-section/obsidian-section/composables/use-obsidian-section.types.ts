import type { ComputedRef, Ref } from 'vue';

import type {
  ObsidianSectionEmits,
  ObsidianSettingKey,
} from '../ObsidianSection.types';

/** Typed event emitter supplied by ObsidianSection to its composable. */
export type ObsidianSectionEmitter = <K extends keyof ObsidianSectionEmits>(
  event: K,
  ...args: ObsidianSectionEmits[K]
) => void;

/** Drafts, commit behavior, and health labels owned by useObsidianSection. */
export interface ObsidianSectionSurface {
  /** Editable Obsidian Local REST API base URL. */
  baseUrl: Ref<string>;
  /** Editable default vault folder. */
  vaultFolder: Ref<string>;
  /** Editable PEM CA certificate text. */
  caCertificate: Ref<string>;
  /** Trim and emit one non-secret text setting change. */
  commit: (key: ObsidianSettingKey, value: string) => void;
  /** Localized health-state label. */
  statusLabel: ComputedRef<string>;
  /** Localized plugin and application version summary. */
  versionLabel: ComputedRef<string>;
  /** Browser-localized timestamp of the latest completed health check. */
  checkedAtLabel: ComputedRef<string>;
}

import type { SharpDefaults } from '../configs/sharp-config.adapter.js';

/** Partial preprocessing overrides persisted independently by section. */
export type SharpOverridesPatch = {
  enabled?: boolean;
  resize?: Partial<SharpDefaults['resize']>;
  variants?: Partial<SharpDefaults['variants']>;
  parameters?: Partial<SharpDefaults['parameters']>;
};

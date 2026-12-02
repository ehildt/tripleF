import {
  BrainCircuit,
  Cpu,
  Database,
  Gauge,
  History,
  ListChecks,
  Network,
  Server,
  Zap,
} from '@lucide/vue';
import { computed, type ComputedRef, type Ref, ref } from 'vue';

import type { MenuTabItem } from '@/components/shared/ui/menu-tabs/MenuTabs.types';
import { i18n } from '@/i18n/i18n';

import type { MemoryGroupId } from '../config-panel/MemoryConfigPanel.types';

interface MemorySectionSurface {
  /** Configuration group currently shown by the memory settings panel. */
  activeGroup: Ref<MemoryGroupId>;
  /** Localized icon tabs for every memory configuration group. */
  groupItems: ComputedRef<MenuTabItem[]>;
  /** Selects the configuration group announced by the menu. */
  selectGroup: (group: MemoryGroupId) => void;
}

/** Own memory-section tab derivation and selection state. */
export function useMemorySection(): MemorySectionSurface {
  const activeGroup = ref<MemoryGroupId>('spaces');

  /**
   * One icon tab per configuration group; the icon mirrors the group's section
   * header so the selected tab and visible header read as the same thing.
   */
  const groupItems = computed<MenuTabItem[]>(() => [
    {
      id: 'connection',
      label: i18n.global.t('common.memoryOllamaConnection'),
      icon: Server,
    },
    {
      id: 'spaces',
      label: i18n.global.t('common.memorySpacesSection'),
      icon: Database,
    },
    {
      id: 'episodeProbe',
      label: i18n.global.t('common.memoryEpisodeProbeSection'),
      icon: History,
    },
    {
      id: 'cognitionProfile',
      label: i18n.global.t('common.memoryCognitionProfileSection'),
      icon: Gauge,
    },
    {
      id: 'constellationDiagram',
      label: i18n.global.t('common.memoryDiagramSection'),
      icon: Network,
    },
    {
      id: 'maintenanceModels',
      label: i18n.global.t('common.memoryMaintenanceModels'),
      icon: Cpu,
    },
    {
      id: 'autoTriggers',
      label: i18n.global.t('common.memoryAutoTriggers'),
      icon: Zap,
    },
    {
      id: 'sweepLimits',
      label: i18n.global.t('common.memorySweepLimits'),
      icon: ListChecks,
    },
    {
      id: 'research',
      label: i18n.global.t('common.memoryResearchSection'),
      icon: BrainCircuit,
    },
  ]);

  function selectGroup(group: MemoryGroupId): void {
    activeGroup.value = group;
  }

  return { activeGroup, groupItems, selectGroup };
}

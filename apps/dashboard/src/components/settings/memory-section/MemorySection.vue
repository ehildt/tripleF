<script setup lang="ts">
/**
 * The Settings "Memory" tab: an icon submenu (same pattern as Layouts
 * and the /memory canvases page) switches between the memory configuration
 * groups — the memory-owned Ollama connection, spaces, short-term memory
 * probe, cognition profile, constellation diagram, maintenance models,
 * auto-triggers, sweep limits, and research. The constellation canvases live
 * on the top-level Memory page (/memory).
 */
import SettingsSection from '@/components/settings/shared/ui/settings-section/SettingsSection.vue';
import MenuTabs from '@/components/shared/ui/menu-tabs/MenuTabs.vue';
import { useMemorySpaceSync } from '@/composables/use-memory-space-sync/use-memory-space-sync';

import { useMemorySection } from './composables/use-memory-section';
import type { MemoryGroupId } from './config-panel/MemoryConfigPanel.types';
import MemoryConfigPanel from './config-panel/MemoryConfigPanel.vue';

const { activeGroup, groupItems, selectGroup } = useMemorySection();

// Settings is not kept alive, so this syncs once per visit (mounted/unmounted).
useMemorySpaceSync();
</script>

<template>
  <SettingsSection>
    <div class="memory-section">
      <MenuTabs
        variant="section"
        :items="groupItems"
        :active="activeGroup"
        @select="selectGroup($event as MemoryGroupId)"
      />

      <MemoryConfigPanel :active-group="activeGroup" />
    </div>
  </SettingsSection>
</template>

<style scoped>
.memory-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
}
</style>

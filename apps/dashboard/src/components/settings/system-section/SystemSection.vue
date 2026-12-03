<script setup lang="ts">
/**
 * The Settings "System" tab: system health tiles, then the server and memory
 * Ollama connections with persisted server-to-Memory connection/warm-up sharing. Other memory feature configuration remains on the Memory tab.
 */
import { Activity, KeyRound, Link2, RotateCcw, Server } from '@lucide/vue';

import SettingsSection from '@/components/settings/shared/ui/settings-section/SettingsSection.vue';
import FieldGrid from '@/components/shared/ui/field-grid/FieldGrid.vue';
import MenuButton from '@/components/shared/ui/menu-button/MenuButton.vue';
import MenuRow from '@/components/shared/ui/menu-row/MenuRow.vue';
import NumberFieldCard from '@/components/shared/ui/number-field-card/NumberFieldCard.vue';
import SectionHeader from '@/components/shared/ui/section-header/SectionHeader.vue';
import TextFieldCard from '@/components/shared/ui/text-field-card/TextFieldCard.vue';

import MemoryConnectionPanel from '../memory-section/config-panel/memory-connection-panel/MemoryConnectionPanel.vue';
import SystemHealthSection from '../system-health-section/SystemHealthSection.vue';
import { useOllamaConnection } from './composables/use-ollama-connection';
import type { SystemSectionProps } from './SystemSection.types';

defineProps<SystemSectionProps>();

const {
  settings,
  isMemoryLoading,
  areServerPreferencesDisabled,
  isMemoryWarmUpDisabled,
  shareWithMemory,
  warmModelOnSelect,
  memoryWarmModelOnSelect,
  resetServerConnection,
  serverApiKeyForm,
  serverHostForm,
  memoryApiKeyForm,
  memoryHostForm,
  resetMemoryConnection,
  toggleShareWithMemory,
  toggleWarmModelOnSelect,
  toggleMemoryWarmUp,
} = useOllamaConnection();

const { isLoading, hasError } = settings;
const {
  draft: apiKeyDraft,
  selectAllText: selectApiKeyText,
  submit: submitApiKey,
} = serverApiKeyForm;
const { draft: hostDraft, submit: submitHost } = serverHostForm;
const {
  draft: memoryApiKeyDraft,
  selectAllText: selectMemoryApiKeyText,
  submit: submitMemoryApiKey,
} = memoryApiKeyForm;
const { draft: memoryHostDraft, submit: submitMemoryHost } = memoryHostForm;
</script>

<template>
  <SettingsSection :loading="isLoading" :error="hasError">
    <div class="system-section">
      <SectionHeader :icon="Activity" :title="$t('common.health')" />
      <SystemHealthSection :tiles="tiles" />
    </div>

    <div class="system-section">
      <SectionHeader
        :icon="Server"
        :title="$t('common.serverOllamaConnection')"
      />

      <MenuRow variant="panel" role="toolbar">
        <MenuButton
          :icon="RotateCcw"
          :label="$t('common.resetServerOllamaToDefaults')"
          @click="resetServerConnection"
        />
      </MenuRow>

      <FieldGrid :items-per-row="2">
        <!-- API key field: displays the masked key (****************),
               patches on change. The real key never reaches the client.
               Setting a key also unlocks the Ollama Cloud models. -->
        <TextFieldCard
          v-model="apiKeyDraft"
          :icon="KeyRound"
          :label="$t('common.apiKey')"
          :description="$t('common.ollamaCloudAccessKey')"
          name="server-ollama-api-key"
          :on-commit="submitApiKey"
          :on-focus="selectApiKeyText"
        />

        <TextFieldCard
          v-model="hostDraft"
          :icon="Server"
          :label="$t('common.host')"
          :description="$t('common.serverOllamaHostDescription')"
          name="server-ollama-host"
          :on-commit="submitHost"
        />

        <NumberFieldCard
          :icon="Link2"
          :label="$t('common.shareOllamaWithMemory')"
          :description="$t('common.shareOllamaWithMemoryDescription')"
          :checked="shareWithMemory"
          :disabled="areServerPreferencesDisabled"
          @toggle="toggleShareWithMemory"
        />

        <NumberFieldCard
          :icon="Server"
          :label="$t('common.warmModelOnSelect')"
          :description="$t('common.warmModelOnSelectDesc')"
          :checked="warmModelOnSelect"
          :disabled="areServerPreferencesDisabled"
          @toggle="toggleWarmModelOnSelect"
        />
      </FieldGrid>
    </div>

    <MemoryConnectionPanel
      v-model:api-key-draft="memoryApiKeyDraft"
      v-model:host-draft="memoryHostDraft"
      :is-loading="isMemoryLoading"
      :is-shared="shareWithMemory"
      :warm-model-on-select="memoryWarmModelOnSelect"
      :is-warm-up-disabled="isMemoryWarmUpDisabled"
      @warm-up-toggle="toggleMemoryWarmUp"
      @reset="resetMemoryConnection"
      @api-key-commit="submitMemoryApiKey"
      @host-commit="submitMemoryHost"
      @api-key-focus="selectMemoryApiKeyText"
    />
  </SettingsSection>
</template>

<style scoped>
.system-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
}

/* The first block opens the tab: no sub tab menu here, so the larger
   below-chrome air that usually sits under a menu line goes above it. */
.system-section:first-child {
  padding-top: var(--spacing-3);
}
</style>

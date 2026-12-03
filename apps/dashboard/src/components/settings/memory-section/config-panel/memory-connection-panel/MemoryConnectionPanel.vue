<script setup lang="ts">
import { Flame, KeyRound, RotateCcw, Server } from '@lucide/vue';

import FieldGrid from '@/components/shared/ui/field-grid/FieldGrid.vue';
import MenuButton from '@/components/shared/ui/menu-button/MenuButton.vue';
import MenuRow from '@/components/shared/ui/menu-row/MenuRow.vue';
import NumberFieldCard from '@/components/shared/ui/number-field-card/NumberFieldCard.vue';
import SectionHeader from '@/components/shared/ui/section-header/SectionHeader.vue';
import TextFieldCard from '@/components/shared/ui/text-field-card/TextFieldCard.vue';

import type {
  MemoryConnectionPanelEmits,
  MemoryConnectionPanelProps,
} from './MemoryConnectionPanel.types';

defineProps<MemoryConnectionPanelProps>();

const apiKeyDraft = defineModel<string>('apiKeyDraft', { required: true });
const hostDraft = defineModel<string>('hostDraft', { required: true });

const emit = defineEmits<MemoryConnectionPanelEmits>();

function onApiKeyCommit(): void {
  emit('apiKeyCommit');
}

function onHostCommit(): void {
  emit('hostCommit');
}

function onApiKeyFocus(event: FocusEvent): void {
  emit('apiKeyFocus', event);
}
</script>

<template>
  <div class="memory-connection-panel">
    <SectionHeader
      :icon="Server"
      :title="$t('common.memoryOllamaConnection')"
    />

    <p v-if="isShared" class="memory-connection-panel__shared-hint">
      {{ $t('common.memoryOllamaSharedHint') }}
    </p>

    <MenuRow variant="panel" role="toolbar">
      <MenuButton
        :icon="RotateCcw"
        :label="$t('common.resetMemoryOllamaToDefaults')"
        :disabled="isLoading || isShared"
        @click="emit('reset')"
      />
    </MenuRow>

    <FieldGrid :items-per-row="2">
      <TextFieldCard
        v-model="apiKeyDraft"
        :icon="KeyRound"
        :label="$t('common.apiKey')"
        :description="$t('common.ollamaCloudAccessKey')"
        name="memory-ollama-api-key"
        :disabled="isLoading || isShared"
        :on-commit="onApiKeyCommit"
        :on-focus="onApiKeyFocus"
      />

      <TextFieldCard
        v-model="hostDraft"
        :icon="Server"
        :label="$t('common.host')"
        :description="$t('common.memoryOllamaHostDescription')"
        name="memory-ollama-host"
        :disabled="isLoading || isShared"
        :on-commit="onHostCommit"
      />

      <NumberFieldCard
        :icon="Flame"
        :label="$t('common.warmModelOnSelect')"
        :description="$t('common.warmModelOnSelectDesc')"
        :checked="warmModelOnSelect"
        :disabled="isWarmUpDisabled"
        @toggle="emit('warmUpToggle')"
      />
    </FieldGrid>
  </div>
</template>

<style scoped>
.memory-connection-panel {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
}

.memory-connection-panel__shared-hint {
  margin: 0;
  color: var(--color-fg-muted);
  font-size: 0.75rem;
}
</style>

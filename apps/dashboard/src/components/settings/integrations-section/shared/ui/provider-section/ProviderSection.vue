<script setup lang="ts">
import { ref } from 'vue';

import FieldGrid from '@/components/shared/ui/field-grid/FieldGrid.vue';
import MenuRow from '@/components/shared/ui/menu-row/MenuRow.vue';
import NumberFieldCard from '@/components/shared/ui/number-field-card/NumberFieldCard.vue';

import { useProviderSection } from './composables/use-provider-section';
import type {
  ProviderEndpointResultsUpdate,
  ProviderSectionProps,
} from './ProviderSection.types';

const props = withDefaults(defineProps<ProviderSectionProps>(), {
  icons: () => ({}),
});

const emit = defineEmits<{
  toggleEndpoint: [name: string];
  updateResults: [payload: ProviderEndpointResultsUpdate];
}>();

const prependRef = ref<HTMLElement>();

const {
  isContentDisabled,
  isEndpointUnavailable,
  endpointEntries,
  getResults,
  itemsPerRow,
  prependItemsPerRow,
  endpointLabels,
} = useProviderSection(props, prependRef);
</script>

<template>
  <div class="provider-section">
    <!-- Account/plan metadata first … -->
    <div
      v-if="$slots.metadata || $slots.metadataSecondary"
      class="provider-section__metadata-row"
      :class="{
        'provider-section__metadata-row--double':
          $slots.metadata && $slots.metadataSecondary,
      }"
    >
      <div
        v-if="$slots.metadata"
        class="provider-section__metadata"
        :class="{ 'provider-section__metadata--disabled': isContentDisabled }"
      >
        <slot name="metadata" />
      </div>

      <div
        v-if="$slots.metadataSecondary"
        class="provider-section__metadata"
        :class="{ 'provider-section__metadata--disabled': isContentDisabled }"
      >
        <slot name="metadataSecondary" />
      </div>
    </div>

    <!-- … then the credential fields (API key, zones) with the provider
         actions (reset, master toggle) on the same row … -->
    <div class="provider-section__actions">
      <div v-if="$slots.apiKey" class="provider-section__api-key">
        <slot name="apiKey" />
      </div>
      <MenuRow v-if="$slots.actions" variant="panel" role="toolbar">
        <slot name="actions" />
      </MenuRow>
    </div>

    <a
      class="provider-section__guide"
      :href="guideUrl"
      target="_blank"
      rel="noopener noreferrer"
    >
      {{ $t('common.openIntegrationGuide', { name: guideName }) }}
    </a>

    <!-- … and finally the endpoint fields (checkbox + results number). -->
    <div class="provider-section__fields">
      <FieldGrid
        :items-per-row="itemsPerRow"
        :prepend-items-per-row="prependItemsPerRow"
      >
        <template v-if="$slots.prepend" #prepend>
          <div ref="prependRef" class="provider-section__prepend">
            <slot name="prepend" />
          </div>
        </template>

        <NumberFieldCard
          v-for="[name, value] in endpointEntries"
          :key="name"
          :icon="icons[name]"
          :label="endpointLabels[name] ?? name"
          :description="descriptions[name] ?? ''"
          :checked="value.enabled"
          :number-value="getResults(value)"
          :number-max="endpointMaxResults?.[name]"
          :disabled="
            !configured || isContentDisabled || isEndpointUnavailable(name)
          "
          @toggle="emit('toggleEndpoint', name)"
          @update:number-value="
            emit('updateResults', { name, value: String($event) })
          "
        />
      </FieldGrid>
    </div>
  </div>
</template>

<style scoped>
.provider-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
  /* No horizontal padding: the settings section owns the side inset, so
     the actions line's right end lines up with the other menu rows. */
  padding: var(--spacing-2) 0;
}

.provider-section__actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--spacing-1);
}

.provider-section__api-key {
  flex: 1 1 auto;
  min-width: 0;
}

/* Let the input take the remaining width — the label/description shrink to
   their natural size instead of splitting the field evenly. */
.provider-section__api-key :deep(.text-field-card) {
  width: 100%;
}

/* Let the input take the remaining width — the label/description shrink to
   their natural size instead of splitting the field evenly. */
.provider-section__api-key :deep(.text-field-card__content) {
  flex: 0 1 auto;
}

.provider-section__api-key :deep(.text-field-card__field) {
  flex: 1 1 auto;
}

.provider-section__guide {
  width: fit-content;
  color: var(--color-accent-primary);
  font-size: 0.75rem;
  text-decoration: none;
}

.provider-section__guide:hover {
  text-decoration: underline;
}

.provider-section__guide:focus-visible {
  outline: 2px solid var(--color-accent-primary);
  outline-offset: var(--spacing-1);
}

.provider-section__metadata-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--spacing-3);
}

/* Two metadata panels share the row; a lone one takes the full width. */
.provider-section__metadata-row--double {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}

.provider-section__metadata {
  min-width: 0;
  transition: opacity 0.3s ease;
}

.provider-section__metadata--disabled {
  opacity: 0.4;
}

.provider-section__fields {
  min-width: 0;
}

/* The prepend slot's cards participate directly in the shared grid. */
.provider-section__prepend {
  display: contents;
}
</style>

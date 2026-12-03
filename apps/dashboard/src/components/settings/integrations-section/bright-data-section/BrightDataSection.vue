<script setup lang="ts">
import {
  Clapperboard,
  FileText,
  Globe,
  Image,
  KeyRound,
  MapPin,
  Newspaper,
  RotateCcw,
  ShoppingCart,
} from '@lucide/vue';
import { computed } from 'vue';

import CapabilitiesPanel from '@/components/settings/integrations-section/shared/ui/capabilities-panel/CapabilitiesPanel.vue';
import ProviderSection from '@/components/settings/integrations-section/shared/ui/provider-section/ProviderSection.vue';
import MenuButton from '@/components/shared/ui/menu-button/MenuButton.vue';
import TextFieldCard from '@/components/shared/ui/text-field-card/TextFieldCard.vue';
import { i18n } from '@/i18n/i18n';

import { useApiKeyForm } from '../../composables/use-api-key-form';
import { buildBrightDataCapabilityRows } from '../helpers/build-bright-data-capability-rows.helper';
import type {
  BrightDataSectionEmits,
  BrightDataSectionProps,
} from './BrightDataSection.types';

const props = defineProps<BrightDataSectionProps>();

const emit = defineEmits<BrightDataSectionEmits>();

const configured = computed(() => !!props.config.apiKey);
const maskedApiKey = computed(() => props.config.apiKey ?? '');
const { draft, selectAllText, submit } = useApiKeyForm(
  props.updateApiKey,
  maskedApiKey,
);
const capabilityRows = computed(() =>
  buildBrightDataCapabilityRows(props.config.capabilities),
);

const descriptions = computed<Record<string, string>>(() => ({
  web: i18n.global.t('common.searchCapWebBrightData'),
  images: i18n.global.t('common.searchCapImages'),
  news: i18n.global.t('common.searchCapNews'),
  places: i18n.global.t('common.searchCapPlaces'),
  shopping: i18n.global.t('common.searchCapShopping'),
  videos: i18n.global.t('common.searchCapVideos'),
  scrape: i18n.global.t('common.searchCapScrapeBrightData'),
}));

const icons = {
  web: Globe,
  images: Image,
  news: Newspaper,
  places: MapPin,
  shopping: ShoppingCart,
  videos: Clapperboard,
  scrape: FileText,
};

function onZoneChange(zone: 'serpZone' | 'unlockerZone', event: Event) {
  emit('zoneChange', {
    zone,
    value: (event.target as HTMLInputElement).value.trim(),
  });
}
</script>

<template>
  <ProviderSection
    :config="config"
    :descriptions="descriptions"
    :icons="icons"
    :configured="configured"
    guide-name="Bright Data"
    guide-url="https://github.com/ehildt/tripleF/wiki/1.11-bright-data"
    :endpoint-max-results="endpointMaxResults"
    :prepend-items-per-row="1"
    @toggle-endpoint="emit('toggleEndpoint', $event)"
    @update-results="emit('updateResults', $event)"
  >
    <template #actions>
      <MenuButton
        :icon="RotateCcw"
        :label="$t('common.resetBrightDataToDefaults')"
        @click="emit('reset')"
      />
    </template>

    <template #apiKey>
      <TextFieldCard
        v-model="draft"
        :icon="KeyRound"
        :label="$t('common.apiKey')"
        :description="$t('common.brightDataAccessKey')"
        name="bright-data-api-key"
        :on-commit="submit"
        :on-focus="selectAllText"
      />
    </template>

    <template #prepend>
      <TextFieldCard
        :icon="Globe"
        :label="$t('common.serpZone')"
        :description="$t('common.serpZoneDesc')"
        :model-value="config.serpZone ?? ''"
        name="bright-data-serp-zone"
        placeholder="serp_api"
        :on-commit="(event) => onZoneChange('serpZone', event)"
      />
      <TextFieldCard
        :icon="FileText"
        :label="$t('common.unlockerZone')"
        :description="$t('common.unlockerZoneDesc')"
        :model-value="config.unlockerZone ?? ''"
        name="bright-data-unlocker-zone"
        placeholder="unlocker"
        :on-commit="(event) => onZoneChange('unlockerZone', event)"
      />
    </template>

    <template #metadata>
      <CapabilitiesPanel v-if="capabilityRows.length" :rows="capabilityRows" />
    </template>
  </ProviderSection>
</template>

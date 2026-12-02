<script setup lang="ts">
/**
 * The Settings "Integrations" tab: a grid of provider tiles (Serper,
 * Bright Data, YouTube, EODHD) plus the sources list. Each tile shows a
 * quick enable/disable switch top-right and a credential status badge;
 * clicking the tile body opens a slide-over drawer with the provider's
 * full configuration (API key, endpoint toggles, result limits, account
 * capabilities). Enabling an integration without credentials opens its
 * drawer instead of flipping the switch.
 */
import { useObsidianAvailability } from '@/components/chat/composables/use-obsidian-availability';
import SettingsSection from '@/components/settings/shared/ui/settings-section/SettingsSection.vue';
import SlideOver from '@/components/shared/ui/slide-over/SlideOver.vue';

import BrightDataSection from './bright-data-section/BrightDataSection.vue';
import { useIntegrationsSection } from './composables/use-integrations-section';
import EodhdSection from './eodhd-section/EodhdSection.vue';
import IntegrationTile from './integration-tile/IntegrationTile.vue';
import ObsidianSection from './obsidian-section/ObsidianSection.vue';
import SerperSection from './serper-section/SerperSection.vue';
import SourcesPanel from './sources-panel/SourcesPanel.vue';
import YoutubeSection from './youtube-section/YoutubeSection.vue';
import {
  BRIGHT_DATA_ENDPOINT_MAX_RESULTS,
  SERPER_ENDPOINT_MAX_RESULTS,
} from './endpoint-max-results.constant';

const {
  settings,
  tiles,
  drawerIntegration,
  isDrawerOpen,
  drawerTitle,
  closeIntegration,
  onDrawerClosed,
  toggleIntegration,
  handleOpenIntegration,
  handleUpdateResults,
  handleZoneChange,
  handleSourcesPatch,
  handleSourcesReset,
  handleObsidianPatch,
  handleObsidianToggle,
  handleObsidianReset,
  handleObsidianApiKey,
} = useIntegrationsSection();

const {
  config,
  isLoading,
  hasError,
  resetProvider,
  toggleEndpoint,
  updateApiKey,
} = settings;

const { status: obsidianStatus, refresh: refreshObsidian } =
  useObsidianAvailability();
</script>

<template>
  <SettingsSection :loading="isLoading" :error="hasError || !config">
    <div class="integrations-section__grid">
      <IntegrationTile
        v-for="tile in tiles"
        :key="tile.meta.id"
        :icon="tile.meta.icon"
        :icon-svg="tile.meta.iconSvg"
        :name="tile.name"
        :description="tile.description"
        :is-enabled="tile.isEnabled"
        :is-configured="tile.isConfigured"
        :state-tone="tile.stateTone"
        :toggle-title="tile.toggleTitle"
        :open-label="tile.openLabel"
        @open="handleOpenIntegration(tile.meta.id)"
        @toggle="toggleIntegration(tile.meta.id)"
      />
    </div>
  </SettingsSection>

  <!-- API-key saves and resets refresh the grid without discarding open forms. -->
  <SlideOver
    :open="isDrawerOpen"
    :title="drawerTitle"
    :close-title="$t('common.close')"
    @close="closeIntegration"
    @closed="onDrawerClosed"
  >
    <SerperSection
      v-if="config && drawerIntegration === 'serper'"
      :config="config.serper"
      :update-api-key="(k) => updateApiKey('serper', k)"
      :endpoint-max-results="SERPER_ENDPOINT_MAX_RESULTS"
      @toggle-endpoint="toggleEndpoint('serper', $event)"
      @update-results="
        handleUpdateResults('serper', SERPER_ENDPOINT_MAX_RESULTS, $event)
      "
      @reset="resetProvider('serper')"
    />

    <BrightDataSection
      v-if="config && drawerIntegration === 'brightData'"
      :config="config.brightData"
      :update-api-key="(k) => updateApiKey('brightData', k)"
      :endpoint-max-results="BRIGHT_DATA_ENDPOINT_MAX_RESULTS"
      @toggle-endpoint="toggleEndpoint('brightData', $event)"
      @update-results="
        handleUpdateResults(
          'brightData',
          BRIGHT_DATA_ENDPOINT_MAX_RESULTS,
          $event,
        )
      "
      @reset="resetProvider('brightData')"
      @zone-change="handleZoneChange"
    />

    <YoutubeSection
      v-if="config && drawerIntegration === 'youtube'"
      :config="config.youtube"
      :update-api-key="(k) => updateApiKey('youtube', k)"
      @toggle-endpoint="toggleEndpoint('youtube', $event)"
      @update-results="handleUpdateResults('youtube', 200, $event)"
      @reset="resetProvider('youtube')"
    />

    <EodhdSection
      v-if="config && drawerIntegration === 'eodhd'"
      :config="config.eodhd"
      :update-api-key="(k) => updateApiKey('eodhd', k)"
      @toggle-endpoint="toggleEndpoint('eodhd', $event)"
      @update-results="handleUpdateResults('eodhd', 1000, $event)"
      @reset="resetProvider('eodhd')"
    />

    <ObsidianSection
      v-if="config && drawerIntegration === 'obsidian'"
      :config="config.obsidian"
      :status="obsidianStatus"
      :update-api-key="handleObsidianApiKey"
      @toggle-enabled="handleObsidianToggle"
      @patch="handleObsidianPatch"
      @reset="handleObsidianReset"
      @test="refreshObsidian(true)"
    />

    <!-- Preferred / blocked content domains (dynamic source config) -->
    <SourcesPanel
      v-if="config && drawerIntegration === 'sources'"
      :sources="config.sources"
      @patch="handleSourcesPatch"
      @reset="handleSourcesReset"
    />
  </SlideOver>
</template>

<style scoped>
.integrations-section__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
  gap: var(--spacing-3);
  /* No sub tab menu on this tab: the larger below-chrome air that usually
     sits under a menu line goes here, above the content. */
  padding-top: var(--spacing-3);
}
</style>

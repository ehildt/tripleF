<script setup lang="ts">
import {
  Folder,
  KeyRound,
  PlugZap,
  RotateCcw,
  Server,
  Timer,
} from '@lucide/vue';
import { computed } from 'vue';

import FieldGrid from '@/components/shared/ui/field-grid/FieldGrid.vue';
import MenuButton from '@/components/shared/ui/menu-button/MenuButton.vue';
import MenuRow from '@/components/shared/ui/menu-row/MenuRow.vue';
import NumberFieldCard from '@/components/shared/ui/number-field-card/NumberFieldCard.vue';
import TextFieldCard from '@/components/shared/ui/text-field-card/TextFieldCard.vue';

import { useApiKeyForm } from '../../composables/use-api-key-form';
import { useObsidianSection } from './composables/use-obsidian-section';
import {
  OBSIDIAN_WINDOWS_CONNECTIVITY_COMMANDS,
  OBSIDIAN_WINDOWS_DISCOVERY_COMMANDS,
  OBSIDIAN_WINDOWS_TLS_COMMAND,
} from './obsidian-powershell.constant';
import type {
  ObsidianSectionEmits,
  ObsidianSectionProps,
} from './ObsidianSection.types';

const props = defineProps<ObsidianSectionProps>();
const emit = defineEmits<ObsidianSectionEmits>();
const maskedApiKey = computed(() => props.config.apiKey ?? '');
const {
  draft: apiKeyDraft,
  isSaving: isSavingApiKey,
  selectAllText,
  submit: submitApiKey,
} = useApiKeyForm(props.updateApiKey, maskedApiKey);
const {
  baseUrl,
  vaultFolder,
  caCertificate,
  commit,
  statusLabel,
  versionLabel,
  checkedAtLabel,
} = useObsidianSection(props, emit);
</script>

<template>
  <div class="obsidian-section">
    <details class="obsidian-section__setup">
      <summary class="obsidian-section__setup-summary">
        {{ $t('common.obsidianSetupToggle') }}
      </summary>
      <div class="obsidian-section__setup-content">
        <p class="obsidian-section__guidance">
          {{ $t('common.obsidianSetupGuidance') }}
          <a
            href="https://coddingtonbear.github.io/obsidian-local-rest-api/"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ $t('common.obsidianSetupGuide') }}
          </a>
          <br />
          <a
            href="https://github.com/ehildt/tripleF/wiki/1.9-obsidian"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ $t('common.obsidianSetupProjectGuide') }}
          </a>
        </p>
        <ol class="obsidian-section__setup-steps">
          <li>{{ $t('common.obsidianSetupStepInstall') }}</li>
          <li>{{ $t('common.obsidianSetupStepServer') }}</li>
          <li>{{ $t('common.obsidianSetupStepAddress') }}</li>
          <li>{{ $t('common.obsidianSetupStepCertificate') }}</li>
          <li>{{ $t('common.obsidianSetupStepCredentials') }}</li>
          <li>{{ $t('common.obsidianSetupStepTest') }}</li>
        </ol>
        <p class="obsidian-section__guidance">
          {{ $t('common.obsidianRemoteGuidance') }}
        </p>

        <section class="obsidian-section__powershell">
          <h3 class="obsidian-section__powershell-title">
            {{ $t('common.obsidianPowerShellTitle') }}
          </h3>
          <p class="obsidian-section__guidance">
            {{ $t('common.obsidianPowerShellGuidance') }}
          </p>

          <h4 class="obsidian-section__command-title">
            {{ $t('common.obsidianPowerShellDiscoverTitle') }}
          </h4>
          <p class="obsidian-section__guidance">
            {{ $t('common.obsidianPowerShellDiscoverDescription') }}
          </p>
          <pre
            class="obsidian-section__command"
          ><code>{{ OBSIDIAN_WINDOWS_DISCOVERY_COMMANDS }}</code></pre>

          <h4 class="obsidian-section__command-title">
            {{ $t('common.obsidianPowerShellConnectivityTitle') }}
          </h4>
          <p class="obsidian-section__guidance">
            {{ $t('common.obsidianPowerShellConnectivityDescription') }}
          </p>
          <pre
            class="obsidian-section__command"
          ><code>{{ OBSIDIAN_WINDOWS_CONNECTIVITY_COMMANDS }}</code></pre>

          <h4 class="obsidian-section__command-title">
            {{ $t('common.obsidianPowerShellTlsTitle') }}
          </h4>
          <p class="obsidian-section__guidance">
            {{ $t('common.obsidianPowerShellTlsDescription') }}
          </p>
          <pre
            class="obsidian-section__command"
          ><code>{{ OBSIDIAN_WINDOWS_TLS_COMMAND }}</code></pre>
        </section>
      </div>
    </details>

    <div
      class="obsidian-section__health"
      :class="`obsidian-section__health--${status?.state ?? 'unknown'}`"
      role="status"
    >
      <span>{{ statusLabel }}</span>
      <span v-if="versionLabel">{{ versionLabel }}</span>
      <span v-if="status" class="obsidian-section__checked">{{
        checkedAtLabel
      }}</span>
    </div>

    <MenuRow variant="panel" role="toolbar">
      <MenuButton
        :icon="PlugZap"
        :label="$t('common.obsidianTestConnection')"
        :disabled="!config.baseUrl || !config.apiKey"
        @click="emit('test')"
      />
      <MenuButton
        :icon="RotateCcw"
        :label="$t('common.resetObsidianToDefaults')"
        @click="emit('reset')"
      />
    </MenuRow>

    <FieldGrid :items-per-row="1">
      <TextFieldCard
        v-model="baseUrl"
        :icon="Server"
        :label="$t('common.obsidianBaseUrl')"
        :description="$t('common.obsidianBaseUrlDescription')"
        name="obsidian-base-url"
        :on-commit="() => commit('baseUrl', baseUrl)"
      />
      <TextFieldCard
        v-model="apiKeyDraft"
        :icon="KeyRound"
        :label="$t('common.apiKey')"
        :description="$t('common.obsidianApiKeyDescription')"
        name="obsidian-api-key"
        :disabled="isSavingApiKey"
        :on-commit="submitApiKey"
        :on-focus="selectAllText"
      />
      <TextFieldCard
        v-model="vaultFolder"
        :icon="Folder"
        :label="$t('common.obsidianVaultFolder')"
        :description="$t('common.obsidianVaultFolderDescription')"
        name="obsidian-vault-folder"
        :on-commit="() => commit('vaultFolder', vaultFolder)"
      />
      <NumberFieldCard
        :icon="Timer"
        :label="$t('common.obsidianTimeout')"
        :description="$t('common.obsidianTimeoutDescription')"
        :number-value="config.requestTimeoutMs"
        :number-min="500"
        :number-max="60000"
        :number-step="500"
        @update:number-value="
          emit('patch', { key: 'requestTimeoutMs', value: $event })
        "
      />
    </FieldGrid>

    <label class="obsidian-section__ca">
      <span class="obsidian-section__ca-label">{{
        $t('common.obsidianCaCertificate')
      }}</span>
      <span class="obsidian-section__ca-description">{{
        $t('common.obsidianCaDescription')
      }}</span>
      <textarea
        v-model="caCertificate"
        name="obsidian-ca-certificate"
        rows="5"
        spellcheck="false"
        autocomplete="off"
        @change="commit('caCertificate', caCertificate)"
      />
    </label>
  </div>
</template>

<style scoped>
.obsidian-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
  padding: var(--spacing-2) 0;
}

.obsidian-section__setup {
  border: 1px solid var(--color-divider);
  background-color: var(--color-bg-tertiary);
}

.obsidian-section__setup-summary {
  padding: var(--spacing-2) var(--spacing-3);
  cursor: pointer;
  color: var(--color-fg-secondary);
  font-size: 0.75rem;
  font-weight: 700;
}

.obsidian-section__setup-summary:hover {
  color: var(--color-fg-primary);
}

.obsidian-section__setup-summary:focus-visible {
  outline: 2px solid var(--color-accent-primary);
  outline-offset: -2px;
}

.obsidian-section__setup[open] > .obsidian-section__setup-summary {
  border-bottom: 1px solid var(--color-divider);
}

.obsidian-section__setup-content {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-3);
  padding: var(--spacing-3);
}

.obsidian-section__guidance {
  margin: 0;
  color: var(--color-fg-muted);
  font-size: 0.75rem;
  line-height: 1.5;
}

.obsidian-section__guidance a {
  color: var(--color-accent-primary);
}

.obsidian-section__setup-steps {
  margin: 0;
  padding-inline-start: var(--spacing-6);
  color: var(--color-fg-muted);
  font-size: 0.75rem;
  line-height: 1.5;
}

.obsidian-section__setup-steps > li + li {
  margin-top: var(--spacing-1);
}

.obsidian-section__powershell {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-2);
  padding-top: var(--spacing-3);
  border-top: 1px solid var(--color-divider);
}

.obsidian-section__powershell-title,
.obsidian-section__command-title {
  margin: 0;
  color: var(--color-fg-secondary);
  font-size: 0.75rem;
}

.obsidian-section__powershell-title {
  font-family: var(--font-mono);
}

.obsidian-section__command {
  margin: 0;
  padding: var(--spacing-2) var(--spacing-3);
  border: 1px solid var(--color-divider);
  background-color: var(--color-bg-secondary);
  color: var(--color-fg-primary);
  font-family: var(--font-mono);
  font-size: 0.7rem;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.obsidian-section__health {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-2);
  padding: var(--spacing-2) var(--spacing-3);
  border-inline-start: 2px solid var(--color-fg-muted);
  background-color: var(--color-bg-tertiary);
  color: var(--color-fg-secondary);
  font-family: var(--font-mono);
  font-size: 0.7rem;
}

.obsidian-section__health--ready {
  border-color: var(--color-status-success);
}

.obsidian-section__health--unreachable,
.obsidian-section__health--unauthorized,
.obsidian-section__health--tls_error,
.obsidian-section__health--unsupported,
.obsidian-section__health--invalid_response {
  border-color: var(--color-status-error);
}

.obsidian-section__checked {
  color: var(--color-fg-muted);
}

.obsidian-section__ca {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
  padding: var(--spacing-2) var(--spacing-3);
  background-color: var(--color-bg-tertiary);
}

.obsidian-section__ca-label {
  color: var(--color-fg-secondary);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
}

.obsidian-section__ca-description {
  color: var(--color-fg-muted);
  font-size: 0.7rem;
  line-height: 1.4;
}

.obsidian-section__ca textarea {
  width: 100%;
  resize: vertical;
  border: 1px solid var(--color-divider);
  background-color: var(--color-bg-secondary);
  color: var(--color-fg-primary);
  font-family: var(--font-mono);
  font-size: 0.7rem;
}
</style>

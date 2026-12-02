import { computed, ref, watch } from 'vue';

import { i18n } from '@/i18n/i18n';

import type {
  ObsidianSectionProps,
  ObsidianSettingKey,
} from '../ObsidianSection.types';
import type {
  ObsidianSectionEmitter,
  ObsidianSectionSurface,
} from './use-obsidian-section.types';

/** Own commit-on-blur drafts; unrelated health refreshes never erase typing. */
export function useObsidianSection(
  props: ObsidianSectionProps,
  emit: ObsidianSectionEmitter,
): ObsidianSectionSurface {
  const baseUrl = ref(props.config.baseUrl);
  const vaultFolder = ref(props.config.vaultFolder);
  const caCertificate = ref(props.config.caCertificate ?? '');
  watch(
    () => props.config.baseUrl,
    (value) => (baseUrl.value = value),
  );
  watch(
    () => props.config.vaultFolder,
    (value) => (vaultFolder.value = value),
  );
  watch(
    () => props.config.caCertificate,
    (value) => (caCertificate.value = value ?? ''),
  );

  function commit(key: ObsidianSettingKey, value: string) {
    emit('patch', { key, value: value.trim() });
  }

  const statusLabel = computed(() =>
    props.status
      ? i18n.global.t(`common.obsidianStatus.${props.status.state}`)
      : i18n.global.t('common.obsidianStatus.unknown'),
  );
  const versionLabel = computed(() => {
    if (!props.status) return '';
    return [
      props.status.pluginVersion
        ? i18n.global.t('common.obsidianPluginVersion', {
            version: props.status.pluginVersion,
          })
        : '',
      props.status.obsidianVersion
        ? i18n.global.t('common.obsidianAppVersion', {
            version: props.status.obsidianVersion,
          })
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
  });

  const checkedAtLabel = computed(() =>
    props.status ? new Date(props.status.checkedAt).toLocaleString() : '',
  );

  return {
    baseUrl,
    vaultFolder,
    caCertificate,
    commit,
    statusLabel,
    versionLabel,
    checkedAtLabel,
  };
}

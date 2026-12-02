import {
  Clapperboard,
  Globe,
  ListFilter,
  Search,
  TrendingUp,
} from '@lucide/vue';

import obsidianIcon from '@/assets/icons/obsidian-icon.svg?raw';

import type { IntegrationMeta } from './integrations.model';

/**
 * The integration registry. Adding a provider means one entry here plus a
 * section component mounted in the IntegrationsSection drawer.
 */
export const INTEGRATIONS: readonly IntegrationMeta[] = [
  {
    id: 'serper',
    nameKey: 'common.serperApi',
    descriptionKey: 'common.integrationSerperDesc',
    toggleTitleKey: 'common.enableSerper',
    icon: Search,
    toggleable: true,
    isConfigured: (config) => !!config.serper?.apiKey,
  },
  {
    id: 'brightData',
    nameKey: 'common.brightData',
    descriptionKey: 'common.integrationBrightDataDesc',
    toggleTitleKey: 'common.enableBrightData',
    icon: Globe,
    toggleable: true,
    isConfigured: (config) => !!config.brightData?.apiKey,
  },
  {
    id: 'youtube',
    nameKey: 'common.youtubeApi',
    descriptionKey: 'common.integrationYoutubeDesc',
    toggleTitleKey: 'common.enableYouTube',
    icon: Clapperboard,
    toggleable: true,
    isConfigured: (config) => !!config.youtube?.apiKey,
  },
  {
    id: 'eodhd',
    nameKey: 'common.eodhdApi',
    descriptionKey: 'common.integrationEodhdDesc',
    toggleTitleKey: 'common.enableEodhd',
    icon: TrendingUp,
    toggleable: true,
    isConfigured: (config) => !!config.eodhd?.apiKey,
  },
  {
    id: 'obsidian',
    nameKey: 'common.obsidian',
    descriptionKey: 'common.integrationObsidianDesc',
    toggleTitleKey: 'common.enableObsidian',
    iconSvg: obsidianIcon,
    toggleable: true,
    isConfigured: (config) =>
      !!config.obsidian?.baseUrl.trim() && !!config.obsidian.apiKey,
  },
  {
    id: 'sources',
    nameKey: 'common.sources',
    descriptionKey: 'common.integrationSourcesDesc',
    icon: ListFilter,
    toggleable: false,
    isConfigured: () => true,
  },
];

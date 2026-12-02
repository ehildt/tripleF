import { computed, onMounted, type Ref, ref } from 'vue';

import { i18n } from '@/i18n/i18n';

import { hasEndpointResults } from '../helpers/has-endpoint-results.helper';
import {
  ENDPOINT_LABEL_KEYS,
  EXCLUDED_KEYS,
} from '../provider-section.constant';
import type { ProviderSectionProps } from '../ProviderSection.types';
import type {
  ProviderEndpointEntry,
  ProviderSectionSurface,
} from './use-provider-section.types';

/**
 * Derives the provider section's display values from its config: the
 * endpoint entries (sorted, with excluded keys dropped), the per-endpoint
 * availability, and the field-grid items-per-row counts.
 */
export function useProviderSection(
  props: ProviderSectionProps,
  prependRef: Ref<HTMLElement | undefined>,
): ProviderSectionSurface {
  const isContentDisabled = computed(() => !props.config.enabled);

  function isEndpointUnavailable(name: string): boolean {
    return props.endpointAvailability?.[name] === false;
  }

  const endpointEntries = computed<ProviderEndpointEntry[]>(() => {
    return Object.entries(props.config)
      .filter((entry): entry is ProviderEndpointEntry => {
        const [name, value] = entry;
        if (EXCLUDED_KEYS.includes(name)) return false;
        return (
          typeof value === 'object' && value !== null && 'enabled' in value
        );
      })
      .sort(([, a], [, b]) => {
        // Fields without a results number come before those with one.
        return Number(hasEndpointResults(a)) - Number(hasEndpointResults(b));
      });
  });

  function getResults(value: unknown): number | undefined {
    return hasEndpointResults(value) ? value.results : undefined;
  }

  /** The prepend slot's TextFieldCards, counted after mount (static per provider). */
  const prependCount = ref(0);

  onMounted(() => {
    prependCount.value =
      prependRef.value?.querySelectorAll('.text-field-card').length ?? 0;
  });

  /** Evenly distribute fields: half per row, capped at 2 — the section
      renders inside the integrations slide-over, where a wider row split
      cramps the card contents (label + number stepper + checkbox). */
  function itemsPerRowFor(count: number): number {
    return Math.min(2, Math.max(1, Math.ceil(count / 2)));
  }

  const itemsPerRow = computed(
    () => props.itemsPerRow ?? itemsPerRowFor(endpointEntries.value.length),
  );

  const prependItemsPerRow = computed(
    () => props.prependItemsPerRow ?? itemsPerRowFor(prependCount.value),
  );

  const endpointLabels = computed<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(ENDPOINT_LABEL_KEYS).map(([name, key]) => [
        name,
        i18n.global.t(key),
      ]),
    ),
  );

  return {
    isContentDisabled,
    isEndpointUnavailable,
    endpointEntries,
    getResults,
    itemsPerRow,
    prependItemsPerRow,
    endpointLabels,
  };
}

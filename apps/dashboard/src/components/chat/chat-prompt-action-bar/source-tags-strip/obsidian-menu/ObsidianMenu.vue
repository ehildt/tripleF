<script setup lang="ts">
import obsidianIcon from '@/assets/icons/obsidian-icon.svg?raw';
import Tooltip from '@/components/shared/ui/tooltip/Tooltip.vue';

import type { ObsidianMenuProps } from './ObsidianMenu.types';

const props = defineProps<ObsidianMenuProps>();
const emit = defineEmits<{ activate: [] }>();
</script>

<template>
  <Tooltip :text="title">
    <button
      type="button"
      class="obsidian-menu"
      :class="`obsidian-menu--${props.state}`"
      :disabled="props.state === 'grey'"
      :aria-label="title"
      :aria-pressed="
        props.state === 'yellow' || props.state === 'green'
          ? props.state === 'green'
          : undefined
      "
      @click="emit('activate')"
    >
      <!-- Trusted first-party SVG; its gradient artwork is preserved. -->
      <!-- eslint-disable vue/no-v-html -- static project asset, same as WorkingIndicator -->
      <span
        class="obsidian-menu__icon"
        aria-hidden="true"
        v-html="obsidianIcon"
      />
      <!-- eslint-enable vue/no-v-html -->
    </button>
  </Tooltip>
</template>

<style scoped>
.obsidian-menu {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.4rem;
  height: 1.4rem;
  padding: 0.2rem;
  border: 1px solid currentColor;
  border-radius: 50%;
  background: none;
  cursor: pointer;
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
}

.obsidian-menu:focus-visible {
  outline: 1px solid var(--color-accent-primary);
  outline-offset: 2px;
}

.obsidian-menu__icon {
  display: inline-flex;
  width: 0.85rem;
  height: 0.85rem;
}

.obsidian-menu__icon :deep(svg) {
  width: 100%;
  height: 100%;
}

.obsidian-menu--grey {
  color: var(--color-fg-muted);
  cursor: not-allowed;
}

.obsidian-menu--grey .obsidian-menu__icon {
  opacity: 0.45;
}

.obsidian-menu--red {
  color: var(--color-status-error);
  background-color: color-mix(
    in srgb,
    var(--color-status-error) 10%,
    transparent
  );
}

.obsidian-menu--yellow {
  color: var(--color-status-warning);
}

.obsidian-menu--green {
  color: var(--color-status-success);
  background-color: color-mix(
    in srgb,
    var(--color-status-success) 10%,
    transparent
  );
}
</style>

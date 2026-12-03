<script setup lang="ts">
import { ObsidianIcon } from '@dev.icons/vue/mono';

import MotionIcon from '@/components/shared/ui/motion-icon/MotionIcon.vue';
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
      <MotionIcon>
        <ObsidianIcon class="obsidian-menu__icon" aria-hidden="true" />
      </MotionIcon>
    </button>
  </Tooltip>
</template>

<style scoped>
.obsidian-menu {
  display: inline-flex;
  align-items: center;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  transition: color 0.2s ease;
}

.obsidian-menu:focus-visible {
  outline: 1px solid var(--color-accent-primary);
  outline-offset: 2px;
}

.obsidian-menu__icon {
  width: 0.8rem;
  height: 0.8rem;
}

.obsidian-menu--grey {
  color: var(--color-fg-muted);
  cursor: not-allowed;
}

.obsidian-menu--red {
  color: var(--color-status-error);
}

.obsidian-menu--yellow {
  color: var(--color-status-warning);
}

.obsidian-menu--green {
  color: var(--color-status-success);
}
</style>

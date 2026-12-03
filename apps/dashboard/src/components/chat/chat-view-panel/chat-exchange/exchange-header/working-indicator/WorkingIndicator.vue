<script setup lang="ts">
import type { WorkingIndicatorProps } from './WorkingIndicator.types';

const props = withDefaults(defineProps<WorkingIndicatorProps>(), {
  size: 16,
  color: 'currentColor',
});

const squares = [
  { x: 2, y: 2, delay: '0s' },
  { x: 18, y: 2, delay: '0.2s' },
  { x: 34, y: 2, delay: '0.4s' },
  { x: 2, y: 18, delay: '0.6s' },
  { x: 18, y: 18, delay: '0.8s' },
  { x: 34, y: 18, delay: '1s' },
  { x: 2, y: 34, delay: '1.2s' },
  { x: 18, y: 34, delay: '1.4s' },
  { x: 34, y: 34, delay: '1.6s' },
] as const;
</script>

<template>
  <svg
    class="working-indicator"
    xmlns="http://www.w3.org/2000/svg"
    :width="props.size"
    :height="props.size"
    viewBox="0 0 44 44"
    :fill="props.color"
    aria-hidden="true"
  >
    <rect
      v-for="square in squares"
      :key="square.delay"
      :x="square.x"
      :y="square.y"
      width="12"
      height="12"
    >
      <animate
        attributeName="opacity"
        values="1;0.3;1"
        dur="1.5s"
        :begin="square.delay"
        repeatCount="indefinite"
      />
    </rect>
  </svg>
</template>

<style scoped>
.working-indicator {
  display: block;
  flex-shrink: 0;
}
</style>

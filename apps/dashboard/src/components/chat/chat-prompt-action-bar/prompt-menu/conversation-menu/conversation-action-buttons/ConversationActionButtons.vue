<script setup lang="ts">
const emit = defineEmits<{
  create: [type: 'temporary' | 'persistent'];
}>();
</script>

<template>
  <div class="conversation-action-buttons">
    <button
      type="button"
      class="conversation-action-buttons__button"
      @click.stop="emit('create', 'temporary')"
    >
      {{ $t('common.temporary') }}
    </button>
    <button
      type="button"
      class="conversation-action-buttons__button"
      @click.stop="emit('create', 'persistent')"
    >
      {{ $t('common.persistent') }}
    </button>
  </div>
</template>

<style scoped>
.conversation-action-buttons {
  display: flex;
  align-items: center;
  gap: var(--spacing-1);
}

.conversation-action-buttons__button {
  flex: 1;
  padding: var(--spacing-1-5) var(--spacing-2);
  font-size: 0.75rem;
  font-family: var(--font-mono);
  transition:
    color 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease;
  border: 1px solid var(--color-divider);
  cursor: pointer;
  background-color: var(--color-bg-tertiary);
  color: var(--color-fg-muted);
}

.conversation-action-buttons__button:hover {
  background-color: var(--color-accent-primary);
  color: var(--color-fg-inverse);
}
</style>

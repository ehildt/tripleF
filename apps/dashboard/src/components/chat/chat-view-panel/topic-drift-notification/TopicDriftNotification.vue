<script setup lang="ts">
import type {
  TopicDriftNotificationAction,
  TopicDriftNotificationProps,
} from './TopicDriftNotification.types';

defineProps<TopicDriftNotificationProps>();

const emit = defineEmits<{
  resolve: [action: TopicDriftNotificationAction];
}>();
</script>

<template>
  <section
    class="topic-drift-notification"
    role="region"
    aria-live="polite"
    :aria-label="$t('chat.topicDriftTitle')"
  >
    <div class="topic-drift-notification__content">
      <p class="topic-drift-notification__title">
        {{ $t('chat.topicDriftTitle') }}
      </p>
      <p class="topic-drift-notification__topic">{{ topic }}</p>
      <p class="topic-drift-notification__proposal">
        {{ $t('chat.topicDriftProposal', { title }) }}
      </p>
    </div>
    <div class="topic-drift-notification__actions">
      <button
        type="button"
        class="topic-drift-notification__action topic-drift-notification__action--primary"
        :disabled="isBusy"
        @click="emit('resolve', 'rename')"
      >
        {{ $t('chat.topicDriftRename') }}
      </button>
      <button
        type="button"
        class="topic-drift-notification__action"
        :disabled="isBusy"
        @click="emit('resolve', 'fork')"
      >
        {{ $t('chat.topicDriftFork') }}
      </button>
      <button
        type="button"
        class="topic-drift-notification__action topic-drift-notification__action--quiet"
        :disabled="isBusy"
        @click="emit('resolve', 'ignore')"
      >
        {{ $t('chat.topicDriftIgnore') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.topic-drift-notification {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--spacing-3);
  margin: var(--spacing-3) var(--spacing-4) 0;
  padding: var(--spacing-3);
  border: 1px solid var(--color-accent-border);
  border-radius: 0.375rem;
  background-color: var(--color-bg-tertiary);
  color: var(--color-fg-secondary);
  font-family: var(--font-mono);
  font-size: 0.75rem;
}

.topic-drift-notification__content {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-1);
  min-width: 0;
}

.topic-drift-notification__title {
  color: var(--color-fg-primary);
  font-weight: 600;
}

.topic-drift-notification__topic {
  color: var(--color-fg-muted);
  overflow-wrap: anywhere;
}

.topic-drift-notification__proposal {
  color: var(--color-accent-primary);
  overflow-wrap: anywhere;
}

.topic-drift-notification__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--spacing-2);
}

.topic-drift-notification__action {
  padding: var(--spacing-1) var(--spacing-2);
  border: 1px solid var(--color-divider);
  border-radius: 0.25rem;
  background: transparent;
  color: var(--color-fg-secondary);
  font: inherit;
  cursor: pointer;
}

.topic-drift-notification__action:hover:not(:disabled) {
  border-color: var(--color-accent-border);
  color: var(--color-fg-primary);
}

.topic-drift-notification__action--primary {
  border-color: var(--color-accent-border);
  color: var(--color-accent-primary);
}

.topic-drift-notification__action--quiet {
  color: var(--color-fg-muted);
}

.topic-drift-notification__action:disabled {
  opacity: 0.5;
  cursor: wait;
}
</style>

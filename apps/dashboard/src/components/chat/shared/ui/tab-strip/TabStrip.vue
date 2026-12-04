<template>
  <div class="tab-strip">
    <slot />
  </div>
</template>

<style scoped>
.tab-strip {
  display: flex;
  flex-shrink: 0;
  gap: var(--spacing-0-5);
  width: 100%;
}
</style>

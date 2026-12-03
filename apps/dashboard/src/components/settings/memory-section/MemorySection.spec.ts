import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MemoryOverridesConfig } from '@/api/memory-overrides.api';

import MemorySection from './MemorySection.vue';

// The overrides read fires on mount; resolve it with an empty effective
// config so the fields render their client-side fallbacks.
vi.mock('@/api/memory-overrides.api', () => ({
  fetchMemoryOverrides: vi.fn(async () => ({}) as MemoryOverridesConfig),
  updateMemoryOverrides: vi.fn(async () => ({}) as MemoryOverridesConfig),
}));

vi.mock('@/api/fetch-memory-ollama-overrides.api', () => ({
  fetchMemoryOllamaOverrides: vi.fn(async () => ({
    host: 'https://memory-ollama:11434/api',
    apiKey: '****************',
    warmUpModels: false,
  })),
}));
vi.mock('@/api/fetch-ollama-overrides.api', () => ({
  fetchOllamaOverrides: vi.fn(async () => ({
    host: 'https://server-ollama:11434/api',
    shareWithMemory: false,
    warmUpModels: false,
  })),
}));
vi.mock('@/api/update-memory-ollama-overrides.api', () => ({
  updateMemoryOllamaOverrides: vi.fn(async () => ({ host: '' })),
}));
vi.mock('@/api/reset-memory-ollama-overrides.api', () => ({
  resetMemoryOllamaOverrides: vi.fn(async () => ({ host: '' })),
}));
vi.mock('@/api/fetch-memory-models.api', () => ({
  fetchMemoryModels: vi.fn(async () => ({ models: [] })),
}));

// The memory-space sync fires on mount; stub the config fetch so it never
// hits the network in tests.
vi.mock('@/api/config.api', () => ({
  fetchConfig: vi.fn(async () => null),
  saveConfig: vi.fn(async () => {}),
}));

describe('MemorySection', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
  });

  it('renders one submenu tab per configuration group', () => {
    const wrapper = mount(MemorySection);
    const tabs = wrapper.findAll('.menu-button');
    expect(tabs).toHaveLength(9);
    expect(tabs.map((tab) => tab.attributes('aria-label'))).toEqual([
      'Memory Ollama connection',
      'Memory spaces',
      'Short-term memory probe',
      'Cognition profile',
      'Constellation diagram',
      'Maintenance models',
      'Auto-triggers',
      'Sweep limits',
      'Gap-filling research',
    ]);
  });

  it('shows the memory spaces group by default', () => {
    const wrapper = mount(MemorySection);
    expect(wrapper.text()).toContain('Memory partition');
    expect(wrapper.text()).toContain('Memory cognition');
    expect(wrapper.text()).not.toContain('Consolidate model');
  });

  it('shows the memory-only Ollama connection controls', async () => {
    const wrapper = mount(MemorySection);
    const connectionTab = wrapper
      .findAll('.menu-button')
      .find(
        (tab) => tab.attributes('aria-label') === 'Memory Ollama connection',
      );
    await connectionTab?.trigger('click');

    expect(wrapper.find('input[name="memory-ollama-host"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('input[name="memory-ollama-api-key"]').exists()).toBe(
      true,
    );
    expect(wrapper.text()).toContain('Warm up model on selection');
    expect(wrapper.text()).not.toContain('Memory partition');
  });

  it('switches the visible group when a submenu tab is clicked', async () => {
    const wrapper = mount(MemorySection);
    const maintenanceTab = wrapper
      .findAll('.menu-button')
      .find((tab) => tab.attributes('aria-label') === 'Maintenance models');
    await maintenanceTab?.trigger('click');

    expect(wrapper.text()).toContain('Consolidate model');
    expect(wrapper.text()).not.toContain('Memory partition');
  });

  it('shows the auto-triggers group when its tab is clicked', async () => {
    const wrapper = mount(MemorySection);
    const autoTriggersTab = wrapper
      .findAll('.menu-button')
      .find((tab) => tab.attributes('aria-label') === 'Auto-triggers');
    await autoTriggersTab?.trigger('click');

    expect(wrapper.text()).toContain('Partition reflect auto');
    expect(wrapper.text()).toContain('Cluster auto');
    expect(wrapper.text()).not.toContain('Memory partition');
  });
});

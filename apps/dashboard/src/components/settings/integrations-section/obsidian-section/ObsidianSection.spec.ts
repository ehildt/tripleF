import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import ObsidianSection from './ObsidianSection.vue';

describe('ObsidianSection', () => {
  it('renders one integration-guide link without the old setup diagnostics', () => {
    const wrapper = mount(ObsidianSection, {
      props: {
        config: {
          enabled: false,
          baseUrl: 'https://obsidian.test:27124',
          apiKey: '****************',
          vaultFolder: 'tripleF',
          requestTimeoutMs: 5000,
        },
        status: null,
        updateApiKey: vi.fn().mockResolvedValue(true),
      },
      global: {
        stubs: {
          FieldGrid: true,
          MenuButton: true,
          MenuRow: true,
          NumberFieldCard: true,
          TextFieldCard: true,
        },
      },
    });

    const links = wrapper.findAll('a');
    expect(links).toHaveLength(1);
    expect(links[0].attributes('href')).toBe(
      'https://github.com/ehildt/tripleF/wiki/1.9-obsidian',
    );
    expect(links[0].text()).toBe('Open the Obsidian integration guide');
    expect(wrapper.find('details').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('PowerShell');
    expect(wrapper.text()).not.toContain('Get-DnsClient');

    wrapper.unmount();
  });
});

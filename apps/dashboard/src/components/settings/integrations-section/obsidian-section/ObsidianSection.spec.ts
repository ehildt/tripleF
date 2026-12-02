import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

import { OBSIDIAN_WINDOWS_TLS_COMMAND } from './obsidian-powershell.constant';
import ObsidianSection from './ObsidianSection.vue';

describe('ObsidianSection', () => {
  it('starts the setup guide collapsed and renders safe PowerShell diagnostics', async () => {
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

    const details = wrapper.get('details.obsidian-section__setup');
    expect(details.attributes('open')).toBeUndefined();
    expect(details.get('summary').text()).toBe(
      'Obsidian setup and Windows diagnostics',
    );
    expect(wrapper.text()).toContain('Get-DnsClient');
    expect(wrapper.text()).toContain('Resolve-DnsName');
    expect(wrapper.text()).toContain('Test-NetConnection');
    expect(wrapper.text()).toContain('curl.exe --include');
    expect(OBSIDIAN_WINDOWS_TLS_COMMAND).not.toContain('--insecure');

    await details.get('summary').trigger('click');
    expect(details.attributes('open')).toBe('');

    wrapper.unmount();
  });
});

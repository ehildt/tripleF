import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ObsidianMenu from './ObsidianMenu.vue';

function mountMenu(state: 'grey' | 'green') {
  return mount(ObsidianMenu, {
    props: { state, title: 'Obsidian' },
    global: {
      stubs: { Tooltip: { template: '<span><slot /></span>' } },
    },
  });
}

describe('ObsidianMenu', () => {
  it('renders the monochrome SVG and semantic state', () => {
    const wrapper = mountMenu('green');
    expect(wrapper.find('svg').exists()).toBe(true);
    expect(wrapper.find('path').attributes('fill')).toBe('currentColor');
    expect(wrapper.find('button').classes()).toContain('obsidian-menu--green');
  });

  it('enables both visible states and exposes auto mode as pressed', async () => {
    const grey = mountMenu('grey');
    expect(grey.find('button').attributes('disabled')).toBeUndefined();
    expect(grey.find('button').attributes('aria-pressed')).toBe('false');
    await grey.find('button').trigger('click');
    expect(grey.emitted('activate')).toHaveLength(1);

    const green = mountMenu('green');
    expect(green.find('button').attributes('aria-pressed')).toBe('true');
    await green.find('button').trigger('click');
    expect(green.emitted('activate')).toHaveLength(1);
  });
});

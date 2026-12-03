import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import ObsidianMenu from './ObsidianMenu.vue';

function mountMenu(state: 'grey' | 'red' | 'yellow' | 'green') {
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

  it('disables grey and emits retry/toggle activation for other states', async () => {
    expect(
      mountMenu('grey').find('button').attributes('disabled'),
    ).toBeDefined();
    const red = mountMenu('red');
    await red.find('button').trigger('click');
    expect(red.emitted('activate')).toHaveLength(1);
  });
});

import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import FloatingPopout from './FloatingPopout.vue';

function mountComponent(
  props: Partial<InstanceType<typeof FloatingPopout>['$props']> = {},
) {
  return mount(FloatingPopout, {
    props,
    slots: {
      default: '<div class="media-slot">media</div>',
    },
  });
}

describe('FloatingPopout', () => {
  it('renders the media slot', () => {
    const wrapper = mountComponent();
    expect(wrapper.find('.floating-popout__media').exists()).toBe(true);
    expect(wrapper.find('.media-slot').text()).toBe('media');
  });

  it('renders the resize handle grid', () => {
    const wrapper = mountComponent();
    expect(wrapper.find('.resize-handle-grid__handle').exists()).toBe(true);
  });

  it('hides resize handles and keeps media when docked', () => {
    const wrapper = mountComponent({ docked: true });
    expect(wrapper.classes()).toContain('floating-popout--docked');
    expect(wrapper.find('.resize-handle-grid__handle').exists()).toBe(false);
    expect(wrapper.find('.media-slot').text()).toBe('media');
  });

  it('forwards resize from a handle', async () => {
    const wrapper = mountComponent();
    const handle = wrapper.find('.resize-handle-grid__handle');
    await handle.trigger('pointerdown');
    const resize = wrapper.emitted('resize');
    expect(resize).toBeTruthy();
    expect(resize![0][0]).toBeTypeOf('string');
  });
});

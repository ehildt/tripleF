import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import Tooltip from './Tooltip.vue';

let wrapper: ReturnType<typeof mount> | undefined;

function mountTooltip(onlyWhenOverflow = true) {
  return mount(Tooltip, {
    attachTo: document.body,
    props: {
      text: 'Full text',
      onlyWhenOverflow,
      showDelay: '0s',
    },
    slots: {
      default: '<span class="tooltip-test-trigger">Visible text</span>',
    },
  });
}

function setTextMetrics(
  trigger: Element,
  metrics: {
    clientWidth: number;
    scrollWidth: number;
    clientHeight: number;
    scrollHeight: number;
  },
): void {
  for (const [property, value] of Object.entries(metrics)) {
    Object.defineProperty(trigger, property, { configurable: true, value });
  }
}

function isPanelVisible(): boolean {
  return document
    .querySelector('.tooltip__panel')
    ?.classList.contains('tooltip__panel--visible');
}

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = '';
});

describe('Tooltip overflow gating', () => {
  it('stays hidden when the text fits', async () => {
    wrapper = mountTooltip();
    setTextMetrics(wrapper.find('.tooltip-test-trigger').element, {
      clientWidth: 100,
      scrollWidth: 100,
      clientHeight: 20,
      scrollHeight: 20,
    });

    await wrapper.find('.tooltip').trigger('mouseenter');

    expect(isPanelVisible()).toBe(false);
  });

  it('shows for horizontally truncated text', async () => {
    wrapper = mountTooltip();
    setTextMetrics(wrapper.find('.tooltip-test-trigger').element, {
      clientWidth: 100,
      scrollWidth: 180,
      clientHeight: 20,
      scrollHeight: 20,
    });

    await wrapper.find('.tooltip').trigger('mouseenter');

    expect(isPanelVisible()).toBe(true);
  });

  it('shows for vertically clamped text on keyboard focus', async () => {
    wrapper = mountTooltip();
    setTextMetrics(wrapper.find('.tooltip-test-trigger').element, {
      clientWidth: 100,
      scrollWidth: 100,
      clientHeight: 40,
      scrollHeight: 80,
    });

    await wrapper.find('.tooltip').trigger('focusin');

    expect(isPanelVisible()).toBe(true);
  });

  it('keeps the default tooltip behavior without overflow gating', async () => {
    wrapper = mountTooltip(false);
    setTextMetrics(wrapper.find('.tooltip-test-trigger').element, {
      clientWidth: 100,
      scrollWidth: 100,
      clientHeight: 20,
      scrollHeight: 20,
    });

    await wrapper.find('.tooltip').trigger('mouseenter');

    expect(isPanelVisible()).toBe(true);
  });
});

import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import WorkingIndicator from './WorkingIndicator.vue';

describe('WorkingIndicator', () => {
  it('renders nine animated squares at 16px with inherited color by default', () => {
    const wrapper = mount(WorkingIndicator);
    const svg = wrapper.get('svg');

    expect(svg.attributes('width')).toBe('16');
    expect(svg.attributes('height')).toBe('16');
    expect(svg.attributes('fill')).toBe('currentColor');
    expect(wrapper.findAll('rect')).toHaveLength(9);
    expect(wrapper.findAll('animate')).toHaveLength(9);
  });

  it('accepts a numeric pixel size and custom color', () => {
    const wrapper = mount(WorkingIndicator, {
      props: { size: 24, color: 'var(--color-status-info)' },
    });
    const svg = wrapper.get('svg');

    expect(svg.attributes('width')).toBe('24');
    expect(svg.attributes('height')).toBe('24');
    expect(svg.attributes('fill')).toBe('var(--color-status-info)');
  });

  it('accepts a CSS length for the size', () => {
    const wrapper = mount(WorkingIndicator, {
      props: { size: '1.5rem' },
    });
    const svg = wrapper.get('svg');

    expect(svg.attributes('width')).toBe('1.5rem');
    expect(svg.attributes('height')).toBe('1.5rem');
  });
});

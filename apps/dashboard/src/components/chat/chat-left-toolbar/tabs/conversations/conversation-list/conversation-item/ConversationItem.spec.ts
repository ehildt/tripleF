import { Lock, Timer, TimerOff, TimerReset } from '@lucide/vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import type { ConversationItemProps } from './ConversationItem.types';
import ConversationItem from './ConversationItem.vue';

function mountItem(overrides: Partial<ConversationItemProps> = {}) {
  const props: ConversationItemProps = {
    title: 'New chat',
    type: 'temporary',
    event: '',
    roomId: '',
    isActive: false,
    contextUsagePercent: null,
    isWarning: false,
    isLocked: false,
    canExtendRetention: false,
    ...overrides,
  };
  return mount(ConversationItem, { props });
}

describe('ConversationItem', () => {
  it('shows a Timer icon for a temporary conversation', () => {
    const wrapper = mountItem();
    expect(wrapper.findComponent(Timer).exists()).toBe(true);
    expect(wrapper.findComponent(TimerOff).exists()).toBe(false);
  });

  it('shows a TimerOff icon for a persistent conversation', () => {
    const wrapper = mountItem({ type: 'persistent' });
    expect(wrapper.findComponent(TimerOff).exists()).toBe(true);
    expect(wrapper.findComponent(Timer).exists()).toBe(false);
  });

  it('emits toggleConversationType when the storage button is clicked', async () => {
    const wrapper = mountItem();
    await wrapper.find('[aria-label="Pin to persistent"]').trigger('click');
    expect(wrapper.emitted('toggleConversationType')).toBeTruthy();
  });

  it('emits deleteConversation when the delete button is clicked', async () => {
    const wrapper = mountItem();
    await wrapper.find('[aria-label="Delete"]').trigger('click');
    expect(wrapper.emitted('deleteConversation')).toBeTruthy();
  });

  it('shows a warning border and emits extension intent', async () => {
    const wrapper = mountItem({ isWarning: true, canExtendRetention: true });

    expect(wrapper.find('.conversation-item--warning').exists()).toBe(true);
    const extend = wrapper.find('[aria-label="Extend expiry by 3 days"]');
    expect(wrapper.findComponent(TimerReset).exists()).toBe(true);
    await extend.trigger('click');
    expect(wrapper.emitted('extendConversationRetention')).toBeTruthy();
  });

  it('keeps locked storage and extension actions available', async () => {
    const wrapper = mountItem({ isLocked: true, canExtendRetention: true });

    expect(wrapper.find('.conversation-item--locked').exists()).toBe(true);
    expect(wrapper.findComponent(Lock).exists()).toBe(true);
    expect(wrapper.findComponent(Timer).exists()).toBe(false);
    await wrapper.find('[aria-label="Pin to persistent"]').trigger('click');
    expect(wrapper.emitted('toggleConversationType')).toBeTruthy();
  });

  it('does not offer extension for a persistent conversation', () => {
    const wrapper = mountItem({ type: 'persistent' });
    expect(wrapper.findComponent(TimerReset).exists()).toBe(false);
  });
});

import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { useAssistantResponseSettingsStore } from '@/stores/chat/assistant-response-settings/assistant-response-settings.store';
import type { AssistantResponseData } from '@/types/assistant-response-data.model';

import ImageListResponse from './ImageListResponse.vue';

const data: AssistantResponseData = {
  title: 'Image results',
  galleryItems: [
    { imageUrl: 'https://images.test/first.jpg', title: 'First' },
    { imageUrl: 'https://images.test/second.jpg', title: 'Second' },
  ],
};

describe('ImageListResponse', () => {
  it('switches between the image grid and carousel with the stored presentation', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const settings = useAssistantResponseSettingsStore();
    settings.setMediaPresentation('image', 'list');

    const wrapper = mount(ImageListResponse, {
      props: { data },
      global: {
        plugins: [pinia],
        stubs: {
          ImageGrid: { template: '<ul data-test="image-grid" />' },
          AssistantCarousel: {
            template: '<div data-test="image-carousel" />',
          },
        },
      },
    });

    expect(wrapper.find('[data-test="image-grid"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="image-carousel"]').exists()).toBe(false);

    settings.setMediaPresentation('image', 'gallery');
    await nextTick();

    expect(wrapper.find('[data-test="image-grid"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="image-carousel"]').exists()).toBe(true);

    wrapper.unmount();
  });
});

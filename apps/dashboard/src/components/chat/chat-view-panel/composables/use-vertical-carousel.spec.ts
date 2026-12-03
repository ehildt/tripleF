import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue';

import { useConversationSession } from '@/components/chat/shared/composables/use-conversation-session';

import { useCarouselBlend } from './use-carousel-blend';
import { useCarouselScrollState } from './use-carousel-scroll-state';
import { useProgrammaticScrollWindow } from './use-programmatic-scroll-window';
import { useVerticalCarousel } from './use-vertical-carousel';

let carousel: ReturnType<typeof useVerticalCarousel> | undefined;
const showCarousel = ref(true);

const CarouselProbe = defineComponent({
  name: 'CarouselProbe',
  setup() {
    carousel = useVerticalCarousel(ref(true));
    return () =>
      h('div', {
        ref: carousel?.scrollContainerRef,
        'data-carousel': true,
      });
  },
});

const KeepAliveHost = defineComponent({
  setup() {
    return () =>
      h(KeepAlive, null, {
        default: () => (showCarousel.value ? h(CarouselProbe) : null),
      });
  },
});

describe('useVerticalCarousel', () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  beforeEach(() => {
    setActivePinia(createPinia());
    useConversationSession().setActiveConversationId(null);
    useProgrammaticScrollWindow().disposeProgrammaticScrollWindow();
    showCarousel.value = true;
    carousel = undefined;

    const state = useCarouselScrollState();
    state.scrollContainerRef.value = null;
    state.scrollTop.value = 0;
    state.viewportHeight.value = 0;
    state.forceTopOnNextTransition.value = false;
    state.previousActiveSectionIndex.value = 0;
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
  });

  it('restores the cached reading position after KeepAlive reactivation', async () => {
    wrapper = mount(KeepAliveHost, { attachTo: document.body });
    await flushPromises();

    const container = wrapper.find('[data-carousel]').element as HTMLElement;
    Object.defineProperties(container, {
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 300 },
    });
    container.scrollTop = 100;
    carousel?.onScroll();

    const state = useCarouselScrollState();
    expect(state.activeSectionIndex.value).toBe(1);
    expect(carousel?.shouldAutoScroll.value).toBe(false);

    showCarousel.value = false;
    await nextTick();

    // A detached browser scroller can lose its offset even though KeepAlive
    // retains the component and the shared reactive state.
    container.scrollTop = 0;
    showCarousel.value = true;
    await nextTick();
    await flushPromises();

    expect(container.scrollTop).toBe(100);
    expect(state.scrollTop.value).toBe(100);
    expect(state.viewportHeight.value).toBe(100);
    expect(useCarouselBlend(ref(1)).opacity.value).toBe(1);
  });
});

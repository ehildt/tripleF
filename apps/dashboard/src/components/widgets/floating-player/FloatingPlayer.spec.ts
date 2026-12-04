import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, type Ref } from 'vue';

import type { PlaybackSession } from '@/composables/create-playback-session/create-playback-session';

import FloatingPlayer from './FloatingPlayer.vue';

interface FloatingPlayerTestRefs {
  dockedInline: Ref<boolean>;
  areProviderControlsEnabled: Ref<boolean>;
  isOverlayVisible: Ref<boolean>;
  isUnembeddable: Ref<boolean>;
}

const refs = vi.hoisted(() => ({}) as FloatingPlayerTestRefs);
const mocks = vi.hoisted(() => ({
  startDrag: vi.fn(),
  forwardDockedWheel: vi.fn(),
  onVideoActivate: vi.fn(),
  usePlayerControlVisibility: vi.fn(),
}));

vi.mock('./composables/use-floating-player-host', async () => {
  const { ref } = await import('vue');
  refs.dockedInline = ref(false);
  refs.isUnembeddable = ref(false);

  return {
    useFloatingPlayerHost: () => ({
      launchedVideo: ref({
        videoUrl: 'https://example.com/embed/video',
        title: 'Floating video',
      }),
      dockedInline: refs.dockedInline,
      playerStyle: ref({}),
      windowHidden: ref(false),
      embedSrc: ref('https://example.com/embed/video'),
      opacityPercent: ref(100),
      forwardDockedWheel: mocks.forwardDockedWheel,
      geometry: {
        startDrag: mocks.startDrag,
        startResize: vi.fn(),
        setOpacity: vi.fn(),
      },
      pausablePlayer: {
        isDirectVideo: ref(false),
        isUnembeddable: refs.isUnembeddable,
        setPlayerElement: vi.fn(),
      },
    }),
  };
});

vi.mock('./composables/use-player-control-visibility', async () => {
  const { ref } = await import('vue');
  refs.areProviderControlsEnabled = ref(false);
  refs.isOverlayVisible = ref(false);

  return {
    usePlayerControlVisibility:
      mocks.usePlayerControlVisibility.mockReturnValue({
        isOverlayVisible: refs.isOverlayVisible,
        areProviderControlsEnabled: refs.areProviderControlsEnabled,
        onPlayerMove: vi.fn(),
        onPlayerLeave: vi.fn(),
        onPlayerFocusIn: vi.fn(),
        onPlayerFocusOut: vi.fn(),
        onControlsEnter: vi.fn(),
        onVideoActivate: mocks.onVideoActivate,
        onVideoLeave: vi.fn(),
      }),
  };
});

vi.mock('@/composables/use-playlist-toggle/use-playlist-toggle', async () => {
  const { ref } = await import('vue');
  return {
    usePlaylistToggle: () => ({
      isInPlaylist: ref(false),
      togglePlaylistVideo: vi.fn(),
    }),
  };
});

describe('FloatingPlayer', () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    refs.dockedInline.value = false;
    refs.areProviderControlsEnabled.value = false;
    refs.isOverlayVisible.value = false;
    refs.isUnembeddable.value = false;
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
  });

  function mountPlayer() {
    return mount(FloatingPlayer, {
      props: { session: {} as PlaybackSession },
    });
  }

  it('provides default and configured overlay reveal delays', async () => {
    wrapper = mountPlayer();
    const getOverlayRevealDelayMs = mocks.usePlayerControlVisibility.mock
      .calls[0]?.[1] as (() => number) | undefined;

    expect(getOverlayRevealDelayMs).toBeTypeOf('function');
    expect(getOverlayRevealDelayMs?.()).toBe(500);

    await wrapper.setProps({ overlayRevealDelayMs: 2000 });
    expect(getOverlayRevealDelayMs?.()).toBe(2000);
  });

  it('activates provider interaction on a plain media click', async () => {
    wrapper = mountPlayer();
    const media = wrapper.find('.floating-player__media-region');

    await media.trigger('pointerdown', { button: 0, isPrimary: true });
    await media.trigger('click');

    expect(mocks.startDrag).toHaveBeenCalledTimes(1);
    expect(mocks.onVideoActivate).toHaveBeenCalledTimes(1);
  });

  it('drags inactive floating media without activating provider interaction', async () => {
    wrapper = mountPlayer();
    const media = wrapper.find('.floating-player__media-region');

    await media.trigger('pointerdown', { button: 0, isPrimary: true });
    const onDragMove: (() => void) | undefined =
      mocks.startDrag.mock.calls[0]?.[1];
    expect(onDragMove).toBeTypeOf('function');
    onDragMove?.();
    await media.trigger('click');

    expect(media.classes()).toContain(
      'floating-player__media-region--draggable',
    );
    expect(mocks.onVideoActivate).not.toHaveBeenCalled();
  });

  it('disables media dragging while provider interaction is active and restores it on reset', async () => {
    wrapper = mountPlayer();
    const media = wrapper.find('.floating-player__media-region');
    refs.areProviderControlsEnabled.value = true;
    await nextTick();

    expect(media.classes()).not.toContain(
      'floating-player__media-region--draggable',
    );
    await media.trigger('pointerdown', { button: 0, isPrimary: true });
    expect(mocks.startDrag).not.toHaveBeenCalled();

    refs.areProviderControlsEnabled.value = false;
    await nextTick();
    await media.trigger('pointerdown', { button: 0, isPrimary: true });

    expect(media.classes()).toContain(
      'floating-player__media-region--draggable',
    );
    expect(mocks.startDrag).toHaveBeenCalledTimes(1);
  });

  it('does not drag docked, unembeddable, or non-primary-pointer media', async () => {
    wrapper = mountPlayer();
    const media = wrapper.find('.floating-player__media-region');
    refs.dockedInline.value = true;
    await nextTick();
    await media.trigger('pointerdown', { button: 0, isPrimary: true });

    refs.dockedInline.value = false;
    refs.isUnembeddable.value = true;
    await nextTick();
    await media.trigger('pointerdown', { button: 0, isPrimary: true });

    refs.isUnembeddable.value = false;
    await nextTick();
    await media.trigger('pointerdown', { button: 2, isPrimary: true });
    await media.trigger('pointerdown', { button: 0, isPrimary: false });

    expect(mocks.startDrag).not.toHaveBeenCalled();
  });

  it('forwards wheel gestures while the custom controls are visible', async () => {
    refs.dockedInline.value = true;
    refs.isOverlayVisible.value = true;
    wrapper = mountPlayer();
    const player = wrapper.find('[data-floating-player]');

    await player.trigger('wheel', { deltaY: 40 });
    expect(mocks.forwardDockedWheel).toHaveBeenCalledTimes(1);

    refs.isOverlayVisible.value = false;
    await nextTick();
    await player.trigger('wheel', { deltaY: 40 });

    expect(mocks.forwardDockedWheel).toHaveBeenCalledTimes(1);
  });
});

import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';

import { usePlaylistTransport } from '@/components/chat/chat-right-toolbar/composables/use-playlist-transport';
import { useConversationSession } from '@/components/chat/shared/composables/use-conversation-session';
import { createPlaybackSession } from '@/composables/create-playback-session/create-playback-session';
import { usePlaybackAnchorRegistry } from '@/composables/use-playback-anchor-registry/use-playback-anchor-registry';
import { usePlaybackSession } from '@/composables/use-playback-session/use-playback-session';
import { usePopoutSettingsStore } from '@/stores/widgets/popout-settings/popout-settings.store';

import { useFloatingPlayerHost } from './use-floating-player-host';

const PLAYLIST_VIDEO = {
  videoUrl: 'https://cdn.example.com/playlist-video.mp4',
  title: 'Playlist video',
};

describe('useFloatingPlayerHost', () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  function mountHost(playback: ReturnType<typeof usePlaybackSession>) {
    let host!: ReturnType<typeof useFloatingPlayerHost>;
    wrapper = mount(
      defineComponent({
        setup() {
          host = useFloatingPlayerHost(playback);
          return () => h('div');
        },
      }),
    );
    return host;
  }

  function createWheelFixture() {
    const scrollRoot = document.createElement('div');
    const section = document.createElement('div');
    const anchor = document.createElement('div');
    scrollRoot.style.overflowY = 'auto';
    section.style.overflowY = 'auto';
    section.append(anchor);
    scrollRoot.append(section);
    return { scrollRoot, section, anchor };
  }

  function setScrollBox(
    element: HTMLElement,
    clientHeight: number,
    scrollHeight: number,
    scrollTop = 0,
  ): void {
    Object.defineProperties(element, {
      clientHeight: { configurable: true, value: clientHeight },
      scrollHeight: { configurable: true, value: scrollHeight },
    });
    element.scrollTop = scrollTop;
  }

  function mountDockedFixture(
    playback: ReturnType<typeof usePlaybackSession>,
    anchor: HTMLElement,
    scrollRoot: HTMLElement,
  ) {
    usePlaybackAnchorRegistry().registerAnchorCandidate(
      PLAYLIST_VIDEO.videoUrl,
      anchor,
      scrollRoot,
    );
    playback.launchVideo(PLAYLIST_VIDEO);
    return mountHost(playback);
  }

  beforeEach(() => {
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 1),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    setActivePinia(createPinia());
    localStorage.clear();

    const registry = usePlaybackAnchorRegistry();
    registry.anchorCandidates.value = new Map();
    registry.playbackDockMode.value = 'auto';

    useConversationSession().setActiveConversationId(null);
    usePlaybackSession().stopPlayback();
    document.body.classList.remove('has-floating-video');
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.unstubAllGlobals();
  });

  it('keeps a hidden playlist popout hidden and toggleable across conversation switches', async () => {
    const playback = usePlaybackSession();
    const host = mountHost(playback);
    const transport = usePlaylistTransport();
    const conversation = useConversationSession();

    playback.launchVideo(PLAYLIST_VIDEO, { videos: [PLAYLIST_VIDEO] });
    transport.toggleHideOnPlaylist();
    expect(host.windowHidden.value).toBe(true);

    conversation.setActiveConversationId('another-conversation');
    await nextTick();

    expect(host.windowHidden.value).toBe(true);
    expect(transport.popoutHidden.value).toBe(true);
    expect(host.launchedVideo.value).toEqual(PLAYLIST_VIDEO);

    transport.toggleHideOnPlaylist();
    expect(host.windowHidden.value).toBe(false);
    expect(transport.popoutHidden.value).toBe(false);

    transport.toggleHideOnPlaylist();
    expect(host.windowHidden.value).toBe(true);
    expect(transport.popoutHidden.value).toBe(true);
  });

  it('keeps a manually docked video from popping out until maximize', async () => {
    const playback = createPlaybackSession();
    const registry = usePlaybackAnchorRegistry();
    const popout = usePopoutSettingsStore();
    popout.popoutEnabled = true;
    popout.popoutAutoDock = false;
    const { scrollRoot, anchor } = createWheelFixture();
    const candidate = registry.registerAnchorCandidate(
      PLAYLIST_VIDEO.videoUrl,
      anchor,
      scrollRoot,
    );
    playback.launchVideo(PLAYLIST_VIDEO);
    const host = mountHost(playback);

    playback.dockPlayback();
    expect(registry.playbackDockMode.value).toBe('dock-latched');
    expect(host.dockedInline.value).toBe(true);
    expect(host.windowHidden.value).toBe(false);

    registry.setAnchorCandidateInView(
      PLAYLIST_VIDEO.videoUrl,
      candidate,
      false,
    );
    await nextTick();
    expect(registry.playbackDockMode.value).toBe('dock-latched');
    expect(host.dockedInline.value).toBe(false);
    expect(host.windowHidden.value).toBe(true);

    registry.setAnchorCandidateInView(PLAYLIST_VIDEO.videoUrl, candidate, true);
    await nextTick();
    expect(host.dockedInline.value).toBe(true);
    expect(host.windowHidden.value).toBe(false);

    registry.setAnchorCandidateInView(
      PLAYLIST_VIDEO.videoUrl,
      candidate,
      false,
    );
    await nextTick();
    registry.engagePlayback();
    await nextTick();

    expect(registry.playbackDockMode.value).toBe('float-latched');
    expect(host.windowHidden.value).toBe(false);
  });

  it('restores a manually docked popout from playlist maximize', () => {
    const playback = usePlaybackSession();
    const registry = usePlaybackAnchorRegistry();
    playback.launchVideo(PLAYLIST_VIDEO);
    registry.playbackDockMode.value = 'dock-latched';
    const transport = usePlaylistTransport();
    expect(transport.popoutHidden.value).toBe(true);

    transport.toggleHideOnPlaylist();

    expect(registry.playbackDockMode.value).toBe('auto');
    expect(transport.popoutHidden.value).toBe(false);
  });

  it('keeps dismissed playback hidden when playback resumes', async () => {
    const playback = usePlaybackSession();
    const registry = usePlaybackAnchorRegistry();
    playback.launchVideo(PLAYLIST_VIDEO);
    const host = mountHost(playback);
    registry.dismissPlaybackWindow();
    playback.reportPlaying(false);

    playback.reportPlaying(true);
    await nextTick();

    expect(registry.playbackDockMode.value).toBe('dock-dismissed');
    expect(host.windowHidden.value).toBe(true);
  });

  it('scrolls the same inner Chat section as the underlying anchor', () => {
    const playback = usePlaybackSession();
    const { scrollRoot, section, anchor } = createWheelFixture();
    setScrollBox(section, 100, 400, 50);
    setScrollBox(scrollRoot, 100, 1_000);
    const host = mountDockedFixture(playback, anchor, scrollRoot);
    const event = new WheelEvent('wheel', { deltaY: 40, cancelable: true });

    host.forwardDockedWheel(event);

    expect(section.scrollTop).toBe(90);
    expect(scrollRoot.scrollTop).toBe(0);
    expect(event.defaultPrevented).toBe(true);
  });

  it('lets the anchor carousel handler consume an edge hand-off', () => {
    const playback = usePlaybackSession();
    const { scrollRoot, section, anchor } = createWheelFixture();
    setScrollBox(section, 100, 400, 300);
    setScrollBox(scrollRoot, 100, 1_000);
    const onAnchorWheel = vi.fn((event: WheelEvent) => event.preventDefault());
    anchor.addEventListener('wheel', onAnchorWheel);
    const host = mountDockedFixture(playback, anchor, scrollRoot);
    const event = new WheelEvent('wheel', { deltaY: 40, cancelable: true });

    host.forwardDockedWheel(event);

    expect(onAnchorWheel).toHaveBeenCalledOnce();
    expect(onAnchorWheel.mock.calls[0]?.[0].deltaY).toBe(40);
    expect(section.scrollTop).toBe(300);
    expect(scrollRoot.scrollTop).toBe(0);
    expect(event.defaultPrevented).toBe(true);
  });

  it.each([
    ['pixel', WheelEvent.DOM_DELTA_PIXEL, 12, 22],
    ['line', WheelEvent.DOM_DELTA_LINE, 2, 50],
    ['page', WheelEvent.DOM_DELTA_PAGE, 1, 110],
  ])(
    'converts %s wheel deltas for the native Chat scroller',
    (_label, deltaMode, deltaY, expected) => {
      const playback = usePlaybackSession();
      const { scrollRoot, section, anchor } = createWheelFixture();
      section.style.overflowY = 'visible';
      scrollRoot.style.lineHeight = '20px';
      setScrollBox(scrollRoot, 100, 1_000, 10);
      const host = mountDockedFixture(playback, anchor, scrollRoot);

      host.forwardDockedWheel(
        new WheelEvent('wheel', { deltaY, deltaMode, cancelable: true }),
      );

      expect(scrollRoot.scrollTop).toBe(expected);
    },
  );

  it('does not forward floating playback wheel gestures', () => {
    const playback = usePlaybackSession();
    const { scrollRoot, section, anchor } = createWheelFixture();
    setScrollBox(section, 100, 400, 50);
    const registry = usePlaybackAnchorRegistry();
    const candidate = registry.registerAnchorCandidate(
      PLAYLIST_VIDEO.videoUrl,
      anchor,
      scrollRoot,
    );
    registry.setAnchorCandidateInView(
      PLAYLIST_VIDEO.videoUrl,
      candidate,
      false,
    );
    playback.launchVideo(PLAYLIST_VIDEO);
    const host = mountHost(playback);
    const onAnchorWheel = vi.fn();
    anchor.addEventListener('wheel', onAnchorWheel);
    const event = new WheelEvent('wheel', { deltaY: 40, cancelable: true });

    host.forwardDockedWheel(event);

    expect(host.dockedInline.value).toBe(false);
    expect(onAnchorWheel).not.toHaveBeenCalled();
    expect(section.scrollTop).toBe(50);
    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves Ctrl+wheel browser zoom untouched', () => {
    const playback = usePlaybackSession();
    const { scrollRoot, section, anchor } = createWheelFixture();
    setScrollBox(section, 100, 400, 50);
    const host = mountDockedFixture(playback, anchor, scrollRoot);
    const onAnchorWheel = vi.fn();
    anchor.addEventListener('wheel', onAnchorWheel);
    const event = new WheelEvent('wheel', {
      deltaY: 40,
      ctrlKey: true,
      cancelable: true,
    });

    host.forwardDockedWheel(event);

    expect(onAnchorWheel).not.toHaveBeenCalled();
    expect(section.scrollTop).toBe(50);
    expect(event.defaultPrevented).toBe(false);
  });
});

import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import type { PlaybackSession } from '@/composables/create-playback-session/create-playback-session';
import { createPlaybackSession } from '@/composables/create-playback-session/create-playback-session';

import { usePlayerControlVisibility } from './use-player-control-visibility';
import type { PlayerControlVisibility } from './use-player-control-visibility.types';

interface PlayerControlVisibilityTestContext {
  controls: PlayerControlVisibility;
  session: PlaybackSession;
}

let wrapper: ReturnType<typeof mount> | undefined;

function mountControls(
  overlayRevealDelayMs = 500,
): PlayerControlVisibilityTestContext {
  const session = createPlaybackSession();
  let controls!: PlayerControlVisibility;
  wrapper = mount(
    defineComponent({
      setup() {
        controls = usePlayerControlVisibility(session, overlayRevealDelayMs);
        return () => h('div');
      },
    }),
  );
  return { controls, session };
}

describe('usePlayerControlVisibility', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setActivePinia(createPinia());
    localStorage.clear();
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.useRealTimers();
  });

  it('keeps a fresh launch hidden before playback is reported', () => {
    const { controls, session } = mountControls();

    session.launchVideo({
      videoUrl: 'https://example.com/video.mp4',
      title: 'Launch without controls',
    });

    expect(session.activePlaybackPlaying.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(false);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
  });

  it('does not reveal the overlay merely because playback paused', () => {
    const { controls, session } = mountControls();

    session.reportPlaying(true);
    session.reportPlaying(false);

    expect(controls.isOverlayVisible.value).toBe(false);
  });

  it('uses pointer movement and exit to reveal and hide the overlay', () => {
    const { controls } = mountControls();

    controls.onPlayerMove();
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onPlayerLeave();
    expect(controls.isOverlayVisible.value).toBe(false);
  });

  it('uses keyboard focus without disabling pointer-activated provider controls', () => {
    const { controls } = mountControls();

    window.dispatchEvent(new PointerEvent('pointerdown'));
    controls.onPlayerMove();
    controls.onVideoActivate();
    controls.onPlayerFocusIn();
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    window.dispatchEvent(new KeyboardEvent('keydown'));
    controls.onPlayerFocusIn();
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onPlayerFocusOut(new FocusEvent('focusout'));
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onPlayerLeave();
    expect(controls.isOverlayVisible.value).toBe(false);
  });

  it('enables provider interaction only on explicit media activation', () => {
    const { controls } = mountControls();

    controls.onPlayerMove();
    vi.advanceTimersByTime(1000);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onVideoActivate();
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onControlsEnter();
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(true);
  });

  it('delays provider shutdown by the configured delay and cancels it on media reactivation', () => {
    const { controls } = mountControls(2000);

    controls.onPlayerMove();
    controls.onVideoActivate();
    controls.onVideoLeave();
    vi.advanceTimersByTime(1999);
    expect(controls.areProviderControlsEnabled.value).toBe(true);

    controls.onVideoActivate();
    vi.advanceTimersByTime(1);
    expect(controls.areProviderControlsEnabled.value).toBe(true);

    controls.onVideoLeave();
    vi.advanceTimersByTime(2000);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(true);
  });

  it('restores click activation only after the player-exit grace period', () => {
    const { controls } = mountControls(2000);

    controls.onPlayerMove();
    controls.onVideoActivate();
    controls.onVideoLeave();
    controls.onPlayerLeave();
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    vi.advanceTimersByTime(1999);
    controls.onPlayerMove();
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onVideoLeave();
    controls.onPlayerLeave();
    vi.advanceTimersByTime(2000);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onPlayerMove();
    expect(controls.isOverlayVisible.value).toBe(true);
  });
});

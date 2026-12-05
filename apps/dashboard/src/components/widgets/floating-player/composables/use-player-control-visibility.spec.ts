import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';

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
  overlayRevealDelayMs = 3000,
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

  it('starts a fresh launch with provider interaction and no app overlay', async () => {
    const { controls, session } = mountControls();

    session.launchVideo({
      videoUrl: 'https://example.com/video.mp4',
      title: 'Launch without controls',
    });
    await nextTick();

    expect(session.activePlaybackPlaying.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(false);
    expect(controls.areProviderControlsEnabled.value).toBe(true);

    controls.onPlayerMove();
    vi.advanceTimersByTime(5000);
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);
  });

  it('cycles between provider interaction and delayed app controls after player exit', async () => {
    const { controls, session } = mountControls(3000);
    session.launchVideo({
      videoUrl: 'https://example.com/video.mp4',
      title: 'Interaction cycle',
    });
    await nextTick();

    controls.onPlayerMove();
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onPlayerLeave();
    vi.advanceTimersByTime(2999);
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    vi.advanceTimersByTime(1);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onPlayerMove();
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onVideoActivate();
    vi.advanceTimersByTime(5000);
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onPlayerLeave();
    vi.advanceTimersByTime(3000);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onPlayerMove();
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onPlayerLeave();
    vi.advanceTimersByTime(2999);
    expect(controls.isOverlayVisible.value).toBe(true);
    vi.advanceTimersByTime(1);
    expect(controls.isOverlayVisible.value).toBe(false);
  });

  it('does not reveal the overlay merely because playback paused', () => {
    const { controls, session } = mountControls();

    session.reportPlaying(true);
    session.reportPlaying(false);

    expect(controls.isOverlayVisible.value).toBe(false);
  });

  it('cancels overlay hide on re-entry and fades after the configured exit delay', () => {
    const { controls } = mountControls();

    controls.onPlayerMove();
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onPlayerLeave();
    vi.advanceTimersByTime(2999);
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onPlayerMove();
    vi.advanceTimersByTime(5000);
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onPlayerLeave();
    vi.advanceTimersByTime(2999);
    expect(controls.isOverlayVisible.value).toBe(true);
    vi.advanceTimersByTime(1);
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
    expect(controls.isOverlayVisible.value).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(controls.isOverlayVisible.value).toBe(false);
  });

  it('enables provider interaction only on explicit media activation', () => {
    const { controls } = mountControls();

    controls.onPlayerMove();
    vi.advanceTimersByTime(1000);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(true);

    controls.onVideoActivate();
    vi.advanceTimersByTime(5000);
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onControlsEnter();
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(true);
  });

  it('delays provider shutdown after player exit and cancels it on media reactivation', () => {
    const { controls } = mountControls(3000);

    controls.onPlayerMove();
    controls.onVideoActivate();
    controls.onPlayerLeave();
    vi.advanceTimersByTime(2999);
    expect(controls.areProviderControlsEnabled.value).toBe(true);

    controls.onVideoActivate();
    vi.advanceTimersByTime(1);
    expect(controls.areProviderControlsEnabled.value).toBe(true);

    controls.onPlayerLeave();
    vi.advanceTimersByTime(3000);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onPlayerMove();
    expect(controls.isOverlayVisible.value).toBe(true);
  });

  it('restores click activation only after the player-exit grace period', () => {
    const { controls } = mountControls(3000);

    controls.onPlayerMove();
    controls.onVideoActivate();
    controls.onPlayerLeave();
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    vi.advanceTimersByTime(2999);
    controls.onPlayerMove();
    expect(controls.areProviderControlsEnabled.value).toBe(true);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onPlayerLeave();
    vi.advanceTimersByTime(3000);
    expect(controls.areProviderControlsEnabled.value).toBe(false);
    expect(controls.isOverlayVisible.value).toBe(false);

    controls.onPlayerMove();
    expect(controls.isOverlayVisible.value).toBe(true);
  });
});

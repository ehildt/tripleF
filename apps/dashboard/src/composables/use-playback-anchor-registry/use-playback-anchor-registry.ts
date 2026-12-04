import { ref, shallowRef } from 'vue';

import type {
  AnchorCandidate,
  PlaybackDockMode,
} from './use-playback-anchor-registry.types';

/**
 * Anchor registry for the universal playback container.
 *
 * Every mounted video figure (video list cards, gallery items, hero media)
 * registers its media box here, keyed by video URL. The app-level floating
 * player reads the registry to overlay itself exactly on top of the visible
 * figure — via CSS positioning alone, never by re-parenting the iframe — so
 * the same launched video can appear inline in the chat, as the floating
 * popup, or across conversations and tab switches, all without ever
 * reloading the player.
 *
 * Module-scope singleton (rule 20): the registry holds DOM element handles,
 * so per convention it is a composable, not a Pinia store (rule 18 bans
 * component handles in stores). The "which video is launched" facts and the
 * docked-overlay derivations live in the playback session composable
 * (use-playback-session), which reads this registry. The spec resets the
 * registry and dock flags between tests.
 *
 * Named `registry` to stay distinct from the figure-local composable
 * `use-playback-anchor` that registers one figure's anchor.
 */
const anchorCandidates = shallowRef(new Map<string, AnchorCandidate[]>());

/**
 * Register a figure's media box as a playback anchor for its video URL.
 * The candidate starts optimistically in-view: a poster click that launches
 * the video implies the figure was visible, and the IntersectionObserver
 * corrects the flag on its first callback — the optimistic start prevents a
 * launch-time flicker into floating mode while the observer fires.
 */
function registerAnchorCandidate(
  videoUrl: string,
  el: HTMLElement,
  scrollRoot: HTMLElement | null,
  dockCondition?: () => boolean,
): AnchorCandidate {
  const candidate: AnchorCandidate = {
    el,
    scrollRoot,
    inView: true,
    dockCondition,
  };
  const next = new Map(anchorCandidates.value);
  const list = [...(next.get(videoUrl) ?? []), candidate];
  next.set(videoUrl, list);
  anchorCandidates.value = next;
  return candidate;
}

/** Update a candidate's visibility flag (IntersectionObserver callback). */
function setAnchorCandidateInView(
  videoUrl: string,
  candidate: AnchorCandidate,
  inView: boolean,
) {
  if (candidate.inView === inView) return;
  candidate.inView = inView;
  // Replace the entry so computed consumers re-evaluate.
  const next = new Map(anchorCandidates.value);
  next.set(videoUrl, [...(next.get(videoUrl) ?? [])]);
  anchorCandidates.value = next;
}

/** Unregister a figure's anchor (unmount, conversation/tab switch). */
function unregisterAnchorCandidate(
  videoUrl: string,
  candidate: AnchorCandidate,
) {
  const current = anchorCandidates.value.get(videoUrl);
  if (!current) return;
  const next = new Map(anchorCandidates.value);
  const remaining = current.filter((entry) => entry !== candidate);
  if (remaining.length === 0) next.delete(videoUrl);
  else next.set(videoUrl, remaining);
  anchorCandidates.value = next;
}

/**
 * Dock mode of the launched player:
 * - `auto` — follows the anchor (inline when a figure is in view, floating
 *   otherwise).
 * - `float-latched` — stays floating even when the anchor returns, until the
 *   user docks (honors popout autodock=off; mirrors the old float latch).
 * - `dock-latched` — the user explicitly docked with autodock off: stays
 *   inline while its anchor is visible and hidden while it is unavailable,
 *   never floating again until explicitly restored.
 * - `dock-dismissed` — the user dismissed the window: it stays hidden (audio
 *   keeps playing) until playback is explicitly restored.
 */
const playbackDockMode = ref<PlaybackDockMode>('auto');

/** Explicit restore intent (the playlist maximize action): follow the anchor. */
function engagePlayback() {
  playbackDockMode.value = 'auto';
}

/** A different video or ordinary re-engagement returns to auto-following. */
function resetDockForLaunch() {
  playbackDockMode.value = 'auto';
}

/**
 * Dock intent (the popup minimize button): snap inline when a figure is
 * visible; otherwise hide the window and keep audio running. With autodock
 * off, a visible anchor enters the manual dock latch so scrolling cannot
 * restore the popup. Only the session can see the launched video's anchors
 * and current autodock preference.
 */
function dockPlayback(hasVisibleAnchor: boolean, autoDockEnabled: boolean) {
  if (!hasVisibleAnchor) {
    playbackDockMode.value = 'dock-dismissed';
    return;
  }
  playbackDockMode.value = autoDockEnabled ? 'auto' : 'dock-latched';
}

/**
 * Force-hide the window while playback keeps running — the transport
 * bar's popup-visibility toggle hiding a standalone (figure-launched)
 * video, which the playlist background setting deliberately does not
 * cover.
 */
function dismissPlaybackWindow() {
  playbackDockMode.value = 'dock-dismissed';
}

/** Latch into floating mode (popout autodock=off and the anchor was lost). */
function latchFloating() {
  if (playbackDockMode.value === 'auto')
    playbackDockMode.value = 'float-latched';
}

export function usePlaybackAnchorRegistry() {
  return {
    anchorCandidates,
    registerAnchorCandidate,
    setAnchorCandidateInView,
    unregisterAnchorCandidate,
    playbackDockMode,
    engagePlayback,
    resetDockForLaunch,
    dockPlayback,
    dismissPlaybackWindow,
    latchFloating,
  };
}

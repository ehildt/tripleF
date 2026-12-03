import { describe, expect, it } from 'vitest';

import { truncatePlaylistTitle } from './truncate-playlist-title.helper';

describe('truncatePlaylistTitle', () => {
  it('keeps titles at or below 150 characters unchanged', () => {
    expect(truncatePlaylistTitle('Now playing')).toBe('Now playing');
    expect(truncatePlaylistTitle('a'.repeat(150))).toBe('a'.repeat(150));
  });

  it('uses the preceding word boundary when it is nearest', () => {
    const prefix = 'a'.repeat(144);

    expect(truncatePlaylistTitle(`${prefix} extraordinary remainder`)).toBe(
      `${prefix}…`,
    );
  });

  it('uses the following word boundary when it is nearest', () => {
    const prefix = 'a'.repeat(139);

    expect(truncatePlaylistTitle(`${prefix} extraordinary remainder`)).toBe(
      `${prefix} extraordinary…`,
    );
  });

  it('prefers the shorter boundary when both are equally distant', () => {
    const prefix = 'a'.repeat(144);

    expect(truncatePlaylistTitle(`${prefix} phenomenal remainder`)).toBe(
      `${prefix}…`,
    );
  });

  it('keeps an oversized first word intact when more content follows', () => {
    const firstWord = 'a'.repeat(160);

    expect(truncatePlaylistTitle(`${firstWord} remainder`)).toBe(
      `${firstWord}…`,
    );
  });

  it('does not split or add an ellipsis to one oversized word', () => {
    const text = 'a'.repeat(160);

    expect(truncatePlaylistTitle(text)).toBe(text);
  });
});

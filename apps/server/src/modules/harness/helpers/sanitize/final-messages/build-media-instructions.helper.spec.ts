import { describe, expect, it } from 'vitest';

import { buildMediaInstructions } from './build-media-instructions.helper.js';

describe('buildMediaInstructions', () => {
  it('renders default hero/gallery instructions with target counts', () => {
    expect(
      buildMediaInstructions({
        intent: { template: 'article' },
        imageCount: 2,
        videoCount: 1,
        imageTargetCount: 4,
        videoTargetCount: 3,
      }).join(' '),
    ).toContain('at most 4 image(s) and 3 video(s)');
  });

  it('renders the dedicated image-list contract', () => {
    expect(
      buildMediaInstructions({
        intent: { template: 'imagelist' },
        imageCount: 2,
        videoCount: 0,
        imageTargetCount: 4,
        videoTargetCount: 0,
      }).join(' '),
    ).toContain('NO hero image');
  });

  it('renders the dedicated video-list contract', () => {
    expect(
      buildMediaInstructions({
        intent: { template: 'videolist' },
        imageCount: 0,
        videoCount: 2,
        imageTargetCount: 0,
        videoTargetCount: 4,
      }).join(' '),
    ).toContain('ordered like a playlist');
  });

  it('renders product and shoplist ownership rules', () => {
    expect(
      buildMediaInstructions({
        intent: { template: 'product' },
        imageCount: 1,
        videoCount: 0,
        imageTargetCount: 1,
        videoTargetCount: 0,
      }).join(' '),
    ).toContain('NO hero video');
    expect(
      buildMediaInstructions({
        intent: { template: 'shoplist' },
        imageCount: 1,
        videoCount: 0,
        imageTargetCount: 1,
        videoTargetCount: 0,
      }).join(' '),
    ).toContain('shopOffers');
  });
});

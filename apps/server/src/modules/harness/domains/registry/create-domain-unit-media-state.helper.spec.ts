import { describe, expect, it } from 'vitest';

import { createDomainUnitMediaState } from './create-domain-unit-media-state.helper.js';

function createParent() {
  return {
    processedMeta: [
      { name: 'image.png', type: 'image/png', hash: 'image-hash', size: 4 },
    ],
    documentOriginals: [
      { name: 'doc.pdf', type: 'application/pdf', hash: 'doc-hash', size: 10 },
    ],
    buffers: [Buffer.from('image')],
  };
}

describe('createDomainUnitMediaState', () => {
  it('clones every Vision media collection without sharing parent identities', () => {
    const parent = createParent();
    const state = createDomainUnitMediaState(parent, 'vision');

    expect(state.attachments).toEqual(parent.processedMeta);
    expect(state.documents).toEqual(parent.documentOriginals);
    expect(state.buffers).toEqual(parent.buffers);
    expect(state.processedMeta).toEqual(parent.processedMeta);
    expect(state.attachments[0]).not.toBe(parent.processedMeta[0]);
    expect(state.documents[0]).not.toBe(parent.documentOriginals[0]);
    expect(state.buffers[0]).not.toBe(parent.buffers[0]);
    expect(state.processedMeta[0]).not.toBe(parent.processedMeta[0]);
    expect(state.attachments[0]).not.toBe(state.processedMeta[0]);
  });

  it('retains only cloned attachment metadata for non-Vision domains', () => {
    const parent = createParent();
    const state = createDomainUnitMediaState(parent, 'research');

    expect(state.attachments).toEqual(parent.processedMeta);
    expect(state.attachments[0]).not.toBe(parent.processedMeta[0]);
    expect(state.documents).toEqual([]);
    expect(state.buffers).toEqual([]);
    expect(state.processedMeta).toEqual([]);
  });
});

import type { InputMessage } from '@triplef/ai-sdk';

/** Inputs for attaching response-ready images to the non-system conversation. */
export interface BuildConversationWithImagesParams {
  /** Original request messages; the helper returns a new array. */
  messages: InputMessage[];
  /** Image buffers attached to the latest user turn. */
  buffers: Buffer[];
}

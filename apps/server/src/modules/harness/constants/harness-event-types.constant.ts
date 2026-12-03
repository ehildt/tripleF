/**
 * Envelope type values emitted by the harness pipeline. These are payload
 * discriminants, not Socket.IO channel names; every event retains the
 * conversation's existing channel and room routing.
 */
export const HARNESS_EVENT_TYPES = {
  activity: 'harness:activity',
  delta: 'harness:delta',
  toolCall: 'harness:tool-call',
  obsidianWorkingNote: 'harness:obsidian-working-note',
  obsidianConversationFolder: 'harness:obsidian-conversation-folder',
  chart: 'harness:chart',
  completed: 'harness:completed',
  failed: 'harness:failed',
  cancelled: 'harness:cancelled',
} as const;

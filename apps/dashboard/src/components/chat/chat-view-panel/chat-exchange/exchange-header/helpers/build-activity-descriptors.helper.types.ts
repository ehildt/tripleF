import type { AssistantActivityDescriptor } from '@/types/activity.model';

import type { ActiveToolCall } from './build-tool-activity-descriptors.helper.types';

export type BuildActivityDescriptorsParams = {
  /** Running tool calls whose categories take precedence over pipeline activity. */
  toolCalls?: ActiveToolCall[];
  /** Current pipeline descriptor used when no tool activity is available. */
  activity?: AssistantActivityDescriptor;
};

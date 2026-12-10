export interface TopicDriftNotificationProps {
  /** Proposed title shown as plain text. */
  title: string;
  /** Short model-authored description of the new topic. */
  topic: string;
  /** Disable every action while the selected durable workflow is running. */
  isBusy: boolean;
}

export type TopicDriftNotificationAction = 'rename' | 'fork' | 'ignore';

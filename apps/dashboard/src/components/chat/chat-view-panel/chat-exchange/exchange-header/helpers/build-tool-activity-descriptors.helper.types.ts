export interface ActiveToolCall {
  /** Tool name used by the generic activity-label fallback. */
  name: string;
  /** Category used to group parallel calls and select their activity label. */
  category?: string;
  /** Source query attached when every grouped call shares the same value. */
  query?: string;
}

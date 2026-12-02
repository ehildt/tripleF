/** Connection and compatibility states reported by the Obsidian health probe. */
export type ObsidianConnectionState =
  | 'ready'
  | 'disabled'
  | 'unconfigured'
  | 'unreachable'
  | 'unauthorized'
  | 'tls_error'
  | 'unsupported'
  | 'invalid_response';

/** Cached Obsidian health and version information exposed to the dashboard. */
export interface ObsidianStatusSnapshot {
  /** Effective connection or compatibility state. */
  state: ObsidianConnectionState;
  /** ISO timestamp indicating when this health result was produced. */
  checkedAt: string;
  /** Obsidian Local REST API plugin version, when supplied by the server. */
  pluginVersion?: string;
  /** Obsidian desktop version, when supplied by the plugin. */
  obsidianVersion?: string;
}

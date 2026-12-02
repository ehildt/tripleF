/** Connection states returned by the server's ObsidianStatusService. */
export type ObsidianConnectionState =
  | 'ready'
  | 'disabled'
  | 'unconfigured'
  | 'unreachable'
  | 'unauthorized'
  | 'tls_error'
  | 'unsupported'
  | 'invalid_response';

/** Client mirror of the server's safe ObsidianStatusSnapshot health DTO. */
export interface ObsidianStatusSnapshot {
  /** Normalized reachability, authentication, and compatibility state. */
  state: ObsidianConnectionState;
  /** ISO timestamp recording when the health check completed. */
  checkedAt: string;
  /** Obsidian Local REST API plugin version, when supplied by the server. */
  pluginVersion?: string;
  /** Obsidian application version, when supplied by the server. */
  obsidianVersion?: string;
}

/** Client mirror of the server's ObsidianConfig integration settings. */
export interface ObsidianIntegrationConfig {
  /** Whether the Obsidian integration is enabled. */
  enabled: boolean;
  /** Base URL of the Obsidian Local REST API instance. */
  baseUrl: string;
  /** API key, masked when returned by the server. */
  apiKey?: string;
  /** Optional PEM CA certificate used for private HTTPS certificates. */
  caCertificate?: string;
  /** Default vault folder used for newly created notes. */
  vaultFolder: string;
  /** Obsidian request timeout in milliseconds. */
  requestTimeoutMs: number;
}

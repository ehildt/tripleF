/** Content-free prompt metadata suitable for diagnostic logs. */
export interface PromptPreview {
  /** Prompt role when supplied by the client. */
  role?: string;
  /** Character count of the prompt content; never the content itself. */
  contentLength: number;
}

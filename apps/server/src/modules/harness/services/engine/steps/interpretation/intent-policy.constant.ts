/** Fallbacks for image-only templates selected without attached images. */
export const IMAGE_REQUIRED_TEMPLATE_FALLBACKS: Record<
  string,
  'evaluation' | 'summary'
> = {
  compare: 'evaluation',
  describe: 'summary',
  ocr: 'summary',
};

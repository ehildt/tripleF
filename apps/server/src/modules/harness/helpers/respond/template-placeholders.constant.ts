import {
  compareSchema,
  deriveSchemaKeys,
  describeSchema,
  imagelistSchema,
  ocrSchema,
  productSchema,
  shoplistSchema,
  stockmarketItemSchema,
  stockmarketListSchema,
  summarySchema,
  videolistSchema,
} from '@triplef/agent/schemas';

/**
 * Placeholder lists per template: which JSON keys the client renders.
 * Snippet-composed templates derive their keys from snippet presets instead.
 */
export const TEMPLATE_PLACEHOLDERS: Record<
  string,
  { required: string[]; optional: string[] }
> = {
  describe: deriveSchemaKeys(describeSchema),
  compare: deriveSchemaKeys(compareSchema),
  ocr: deriveSchemaKeys(ocrSchema),
  summary: deriveSchemaKeys(summarySchema),
  product: deriveSchemaKeys(productSchema),
  shoplist: deriveSchemaKeys(shoplistSchema),
  imagelist: deriveSchemaKeys(imagelistSchema),
  videolist: deriveSchemaKeys(videolistSchema),
  stockmarketitem: deriveSchemaKeys(stockmarketItemSchema),
  stockmarketlist: deriveSchemaKeys(stockmarketListSchema),
  text: { required: [], optional: [] },
};

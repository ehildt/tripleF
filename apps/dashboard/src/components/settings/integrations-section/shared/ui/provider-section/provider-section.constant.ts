/** Provider configuration keys rendered outside the endpoint field grid. */
export const EXCLUDED_KEYS = ['apiKey', 'enabled', 'projectId'];

/** Translation keys for supported provider endpoint fields. */
export const ENDPOINT_LABEL_KEYS: Record<string, string> = {
  web: 'common.endpointWeb',
  images: 'common.endpointImages',
  news: 'common.endpointNews',
  places: 'common.endpointPlaces',
  shopping: 'common.endpointShopping',
  videos: 'common.endpointVideos',
  scrape: 'common.endpointScrape',
  reviews: 'common.endpointReviews',
  search: 'common.endpointSearch',
  quote: 'common.endpointQuote',
  history: 'common.endpointHistory',
  technical: 'common.endpointTechnical',
  fundamentals: 'common.endpointFundamentals',
  intraday: 'common.endpointIntraday',
};

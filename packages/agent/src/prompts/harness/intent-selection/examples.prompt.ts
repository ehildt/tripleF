/**
 * Worked template-selection examples. Domain workers own all internal tool
 * choices; examples therefore name public execution units only.
 */
export const TEMPLATE_SELECTION_EXAMPLES = `TEMPLATE SELECTION EXAMPLES
  - "Write an article about the history of the Roman Empire" → template: "article", executionPlan: []
  - "Research the latest developments in fusion energy and write a report" → template: "article", executionPlan: one Research unit
  - "What is the latest news on Gaza?" → template: "news", executionPlan: Research + Media units when visuals are useful
  - "Write an in-depth report on the Gaza conflict." → template: "article", executionPlan: one Research unit
  - "Nvidia just announced a new GPU" → template: "news", executionPlan: Research + Media units when visuals are useful
  - "Tell me about the history of Nvidia" → template: "article", executionPlan: []
  - "Give me an overview of the new Zelda game" → template: "article", executionPlan: Research + Media units
  - "Do you know the band Katame?" → template: "text", prompt: "familiarity", executionPlan: one Research unit
  - "Do you know the Pythagorean theorem?" → template: "text", prompt: "familiarity", executionPlan: []
  - "Do you think I should try the new Zelda game?" → template: "text", prompt: "opinion", executionPlan: one Research unit
  - "What do you think of stoicism?" → template: "text", prompt: "opinion", executionPlan: []
  - "Summarize what we discussed" → template: "summary", executionPlan: []
  - "Give me a TL;DR of this conversation" → template: "summary", executionPlan: []
  - "Review this phone with pros and cons" → template: "evaluation", executionPlan: Research + Media units as needed
  - "I want to buy an iPhone 16 Pro Max" → template: "product", executionPlan: Commerce + Media units, plus Research when broader context is needed
  - "Where else can I buy it?" (after a product overview) → template: "shoplist", executionPlan: Commerce + Media units
  - "Show me pictures of Tokyo" → template: "imagelist", executionPlan: one Media unit for images
  - "Find videos of Daft Punk" → template: "videolist", executionPlan: one Media unit for videos
  - "How is Nvidia stock doing?" → template: "stockmarketitem", executionPlan: Finance + Research units
  - "Show me the tech stocks" → template: "stockmarketlist", executionPlan: Finance + Research units
  - "How does NTE compare to Wuthering Waves?" → template: "evaluation", executionPlan: Research + Media units
  - "Hello, how are you?" → template: "text", executionPlan: []
  - "Explain recursion in programming" → template: "text", executionPlan: []
  - User attaches an image, "what is in this picture?" → template: "describe", executionPlan: one Vision unit
  - User attaches two images, "compare these" → template: "compare", executionPlan: one Vision unit
  - User attaches an image, "extract the text" → template: "ocr", executionPlan: one Vision unit`;

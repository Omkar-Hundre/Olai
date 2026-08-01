/**
 * Node Help Modal Component
 * Displays detailed information about utility nodes with examples
 */

import { X } from 'lucide-react';
import { useThemeStore } from '@/store/themeStore';
import { motion, AnimatePresence } from 'framer-motion';

interface NodeHelpModalProps {
  nodeId: string;
  nodeName: string;
  onClose: () => void;
}

interface NodeInfo {
  description: string;
  useCases: string[];
  examples: {
    input: string;
    output: string;
    description?: string;
  }[];
  tips?: string[];
}

const NODE_INFO: Record<string, NodeInfo> = {
  'text-input': {
    description: 'The Text Input node is a starting point for workflows. It takes plain text input and passes it through to connected nodes without any processing.',
    useCases: [
      'Manually entering prompts or text for AI models',
      'Starting a workflow with user-provided text',
      'Feeding static text data into downstream nodes',
    ],
    examples: [
      {
        input: 'What is the capital of France?',
        output: 'What is the capital of France?',
        description: 'Input text is passed through unchanged',
      },
    ],
    tips: [
      'This node has no settings - it simply passes text through',
      'Connect this to any node that accepts text input',
      'You can use multiple Text Input nodes to provide different inputs to different parts of your workflow',
    ],
  },
  'delay': {
    description: 'The Delay node waits for a specified duration (in milliseconds) before passing the input through to the output. Useful for rate limiting, timing control, and pacing workflows.',
    useCases: [
      'Rate limiting API calls in workflows',
      'Adding pauses between sequential operations',
      'Simulating user interaction delays',
      'Ensuring proper timing in complex workflows',
    ],
    examples: [
      {
        input: 'Hello World',
        output: 'Hello World',
        description: 'After waiting for the configured duration (e.g., 2000ms), the input is passed through unchanged',
      },
    ],
    tips: [
      'Duration is configured in milliseconds (0-60000ms)',
      'Input from parent nodes is received, then delayed before being sent to child nodes',
      'Useful for preventing API rate limits when chaining multiple API calls',
    ],
  },
  'json-parser': {
    description: 'The JSON Parser node parses JSON strings into structured data and can extract specific fields using JSON paths. Perfect for processing API responses and structured data.',
    useCases: [
      'Parsing API responses from REST APIs',
      'Extracting specific fields from JSON data',
      'Validating and formatting JSON strings',
      'Transforming JSON structure for downstream nodes',
    ],
    examples: [
      {
        input: '{"users": [{"name": "Alice", "age": 30}, {"name": "Bob", "age": 25}]}',
        output: '{\n  "users": [\n    {\n      "name": "Alice",\n      "age": 30\n    },\n    {\n      "name": "Bob",\n      "age": 25\n    }\n  ]\n}',
        description: 'Parses and pretty-prints JSON structure',
      },
      {
        input: '{"users": [{"name": "Alice", "age": 30}, {"name": "Bob", "age": 25}]}',
        output: '[\n  {\n    "name": "Alice",\n    "age": 30\n  },\n  {\n    "name": "Bob",\n    "age": 25\n  }\n]',
        description: 'Extracts users array using path: "users"',
      },
      {
        input: '{"users": [{"name": "Alice", "age": 30}, {"name": "Bob", "age": 25}]}',
        output: '"Alice"',
        description: 'Extracts first user\'s name using path: "users[0].name"',
      },
    ],
    tips: [
      'Use JSON paths like "data.items[0].name" to extract specific values',
      'Supports dot notation (data.user.name) and array notation (items[0])',
      'Output is automatically pretty-printed for readability',
      'If parsing fails, check the error message for details',
    ],
  },
  'display-text': {
    description: 'The Display Text node formats and displays text output in various formats (plain, markdown, code). It\'s perfect for visualizing workflow outputs and debugging.',
    useCases: [
      'Visualizing AI model outputs',
      'Formatting markdown content',
      'Displaying code snippets',
      'Inspecting intermediate workflow results',
      'Creating readable output reports',
    ],
    examples: [
      {
        input: '## Hello World\nThis is **bold** text.',
        output: '## Hello World\nThis is **bold** text.',
        description: 'Plain text format (default) - displays as-is',
      },
      {
        input: '## Hello World\nThis is **bold** text.',
        output: '<h2>Hello World</h2>\nThis is <strong>bold</strong> text.',
        description: 'Markdown format - renders markdown syntax',
      },
      {
        input: 'const x = 5;',
        output: 'const x = 5;',
        description: 'Code format - displays with monospace font, suitable for code snippets',
      },
    ],
    tips: [
      'Choose format based on your content: plain for text, markdown for formatted content, code for code snippets',
      'This node is typically placed at the end of workflows to visualize results',
      'Supports large text outputs with scrollable view',
      'Use markdown format to render headers, bold, italic, and code blocks',
    ],
  },
  'csv-parser': {
    description: 'The CSV Parser node parses CSV text into structured rows and columns. It can use the first row as headers and supports common delimiters.',
    useCases: [
      'Parsing CSV exports from spreadsheets or reports',
      'Converting CSV to JSON for downstream processing',
      'Quickly inspecting CSV structure in workflows',
    ],
    examples: [
      {
        input: 'name,age\nAlice,30\nBob,25',
        output: '{\n  "header": ["name", "age"],\n  "rows": [\n    { "name": "Alice", "age": "30" },\n    { "name": "Bob", "age": "25" }\n  ]\n}',
        description: 'Parses CSV with header row into an array of objects',
      },
      {
        input: 'a;b;c\n1;2;3',
        output: '{\n  "header": ["a", "b", "c"],\n  "rows": [\n    { "a": "1", "b": "2", "c": "3" }\n  ]\n}',
        description: 'Using semicolon as delimiter',
      },
    ],
    tips: [
      'Choose delimiter based on your CSV (comma, tab, semicolon, pipe)',
      'Enable "Has header" to use first row as keys',
      'Quoted values are supported; double quotes are unescaped automatically',
    ],
  },
  'text-splitter': {
    description: 'The Text Splitter node breaks large text into smaller chunks by characters, words, sentences, or paragraphs with optional overlap between chunks.',
    useCases: [
      'Chunking text for embedding or vector databases',
      'Splitting content to respect model context limits',
      'Preprocessing documents for batch processing',
    ],
    examples: [
      {
        input: 'Sentence one. Sentence two! Sentence three?',
        output: '{\n  "parts": ["Sentence one.", "Sentence two!", "Sentence three?"]\n}',
        description: 'Split by sentences (default mode)',
      },
      {
        input: 'A B C D E F',
        output: '{\n  "parts": ["A B", "C D", "E F"]\n}',
        description: 'Split by words with chunk size 2',
      },
    ],
    tips: [
      'Increase overlap to keep context between adjacent chunks',
      'Choose mode based on your downstream model requirements',
      'Use paragraphs mode for preserving logical sections',
    ],
  },
  'text-merger': {
    description: 'The Text Merger node combines multiple text parts into a single text using a configurable separator. It understands outputs from Text Splitter.',
    useCases: [
      'Combining processed chunks back into a single document',
      'Aggregating multiple text inputs with a visual separator',
      'Post-processing pipeline outputs into a final result',
    ],
    examples: [
      {
        input: '{"parts": ["Part A", "Part B", "Part C"]}',
        output: 'Part A\n\n---\n\nPart B\n\n---\n\nPart C',
        description: 'Merges JSON parts with default separator',
      },
      {
        input: 'Part A\n\nPart B\n\nPart C',
        output: 'Part A | Part B | Part C',
        description: 'Merges by splitting on blank lines and joining with custom separator',
      },
    ],
    tips: [
      'If provided a JSON with parts array, it merges those directly',
      'Otherwise, it splits input text by blank lines and merges the segments',
      'Toggle trim to remove extra whitespace around segments before merging',
    ],
  },
  'template': {
    description: 'The Template node fills template strings with dynamic variables using AI-powered variable generation! Simply describe what you need in plain language, and AI will create the JSON variables automatically. You can also get variables from connected nodes or define them manually.',
    useCases: [
      'Generating emails, reports, or documents with dynamic content',
      'Creating personalized messages from templates',
      'Building complex strings with variable substitution',
      'Formatting output from AI models into structured templates',
      'Combining AI-generated data with template formatting',
    ],
    examples: [
      {
        input: 'Hello {{name}}, you have {{count}} messages.',
        output: 'Hello John, you have 5 messages.',
        description: 'Simple template with AI-generated variables. Type: "name John, count 5" in AI generator',
      },
      {
        input: 'Email Subject: {{subject}}\n\nDear {{name}},\n\n{{message}}\n\nBest regards,\n{{sender}}',
        output: 'Email Subject: Welcome\n\nDear Alice,\n\nWelcome to our platform!\n\nBest regards,\nSupport Team',
        description: 'Email template. Use AI generator: "subject Welcome, name Alice, message Welcome text, sender Support Team"',
      },
      {
        input: '{{#if active}}User is active{{else}}User is inactive{{/if}}',
        output: 'User is active',
        description: 'Handlebars template with conditional. Variables: {"active": true}',
      },
      {
        input: 'Items:\n{{#each items}}- {{this}}\n{{/each}}',
        output: 'Items:\n- Apple\n- Banana\n- Cherry',
        description: 'Handlebars template with loop. Variables: {"items": ["Apple", "Banana", "Cherry"]}',
      },
    ],
    tips: [
      '✨ NEW: Use AI Variable Generator - just describe what you need in plain language!',
      'Example: Type "name John, age 30, city New York" → AI generates {"name": "John", "age": 30, "city": "New York"}',
      'Variables can come from 3 sources: AI generator, manual JSON input, or connected nodes',
      'Connect an AI model node → Template node: AI output data becomes template variables automatically!',
      'Use Simple engine for basic {{variable}} syntax',
      'Handlebars engine supports conditionals (#if) and loops (#each)',
      'Missing variables use fallback value (or empty string) unless strict mode is enabled',
      'Enable strict mode to throw errors when variables are missing',
      '💡 Workflow Example: AI Model → Template Node → Display Text (AI generates data, Template formats it)',
    ],
  },
  'http-request': {
    description: 'The HTTP Request node makes HTTP requests to APIs with comprehensive error handling, authentication support, retry logic, and automatic redirect following. Supports all HTTP methods (GET, POST, PUT, PATCH, DELETE, etc.) with flexible content types and authentication schemes.',
    useCases: [
      'Fetching data from REST APIs',
      'Sending data to webhooks or external services',
      'Integrating with third-party APIs',
      'Building API-driven workflows',
      'Testing API endpoints',
      'Syncing data with external systems',
    ],
    examples: [
      {
        input: 'GET https://api.github.com/users/octocat',
        output: '{"login": "octocat", "id": 1, "avatar_url": "https://github.com/images/error/octocat_happy.gif", ...}',
        description: 'Simple GET request to fetch user data',
      },
      {
        input: 'POST https://api.example.com/data\nBody: {"name": "John", "age": 30}',
        output: '{"id": 123, "name": "John", "age": 30, "created": "2024-01-01T00:00:00Z"}',
        description: 'POST request with JSON body to create a resource',
      },
      {
        input: 'GET https://api.example.com/protected\nAuth: Bearer token123',
        output: '{"data": "protected content"}',
        description: 'Authenticated request using Bearer token',
      },
    ],
    tips: [
      'URL can be provided in settings or as input text from connected nodes',
      'Supports Bearer, Basic, API Key, and Custom authentication methods',
      'Automatically retries failed requests (configurable retry count and delay)',
      'Follows redirects automatically (301, 302, 307, 308)',
      'Validates expected status codes - throws error for unexpected codes',
      'Auto-detects content type for request/response bodies',
      'Handles CORS errors gracefully with clear error messages',
      'Request body can be JSON, form-data, URL-encoded, or plain text',
      'Response is automatically parsed as JSON, text, or XML based on Content-Type',
      'All response data (status, headers, body) is available in the output',
      '💡 Tip: Connect this to Template node to format API responses dynamically',
    ],
  },
  'web-scraper': {
    description: 'The Web Scraper node extracts data from web pages using various methods (HTML parsing, CSS selectors, XPath, JSON extraction). It supports JavaScript execution for dynamic content, custom headers, waiting for elements, and can extract text, links, images, and metadata. Perfect for data extraction, content monitoring, and web automation.',
    useCases: [
      'Extracting article titles and content from news websites',
      'Scraping product information from e-commerce sites',
      'Collecting data from public APIs or web pages',
      'Monitoring website content changes',
      'Extracting structured data from HTML pages',
      'Building data pipelines from web sources',
      'Gathering research data from multiple sources',
      'Extracting contact information from websites',
      'Scraping social media posts and comments',
      'Collecting pricing information for comparison',
    ],
    examples: [
      {
        input: 'URL: https://example.com, Method: auto, Extract Text: true',
        output: 'Text: "Welcome to Example.com. This is the main content..."',
        description: 'Basic text extraction from a webpage',
      },
      {
        input: 'URL: https://news.example.com, Selector: .article-title, Extract Text: true',
        output: 'Text: "Breaking News: Major Event Happens Today"',
        description: 'Extracting specific elements using CSS selector',
      },
      {
        input: 'URL: https://shop.example.com/products, Extract Links: true, Extract Images: true',
        output: 'Links: [{url: "/product/1", text: "Product 1"}, ...], Images: [{url: "https://...", alt: "Product image"}, ...]',
        description: 'Extracting all links and images from a product page',
      },
      {
        input: 'URL: https://dynamic.example.com, JavaScript: true, Wait For Selector: .loaded-content',
        output: 'Text: "Content loaded dynamically after JavaScript execution"',
        description: 'Scraping dynamic content that requires JavaScript execution',
      },
      {
        input: 'URL: https://api.example.com/data.json, Method: json',
        output: 'JSON: {"data": [{"id": 1, "name": "Item 1"}, ...]}',
        description: 'Extracting JSON data from API endpoints',
      },
    ],
    tips: [
      '💡 Scraping Method: Auto-detect (recommended), HTML parsing, CSS selector, XPath, JSON extraction, or text only',
      '💡 CSS Selectors: Use selectors like ".class-name", "#id", "div > p" to target specific elements',
      '💡 XPath: Use XPath expressions like "//h1", "//div[@class=\'content\']" for complex selections',
      '💡 JavaScript Execution: Enable for pages with dynamic content loaded by JavaScript (requires backend)',
      '💡 Wait For Selector: Wait for specific elements to appear before scraping (useful for dynamic content)',
      '💡 Extraction Options: Choose what to extract - text, links, images, metadata, or all',
      '💡 Custom Headers: Add headers like User-Agent to avoid blocking or access protected content',
      '💡 Retry Logic: Configure retry count and delay for handling temporary failures',
      '💡 Output Format: JSON (structured data), Text (plain text), HTML (raw HTML), or Markdown (formatted)',
      '💡 Screenshot: Enable to capture a screenshot of the page (useful for debugging or visual verification)',
      '💡 Timeout: Set appropriate timeout for slow-loading pages (default: 30 seconds)',
      '💡 Workflow Example: Web Scraper → JSON Parser → AI Model (extract and analyze web content)',
      '💡 Workflow Example: Web Scraper → Text Splitter → Multiple AI Models (process large content)',
      '💡 Workflow Example: Web Scraper → Conditional → Different actions based on scraped content',
      '💡 Rate Limiting: Use Delay node before Web Scraper to respect website rate limits',
      '💡 CORS: Web scraping is handled via backend to avoid CORS restrictions',
    ],
  },
  'image-resize': {
    description: 'The Image Resize node resizes and transforms images with various options including format conversion, rotation, flipping, color adjustments, and filters. It supports PNG, JPEG, and WebP formats with quality control and maintains aspect ratio by default. Perfect for image optimization, thumbnail generation, and batch image processing.',
    useCases: [
      'Resizing images for web optimization',
      'Creating thumbnails from full-size images',
      'Converting image formats (PNG to JPEG, etc.)',
      'Applying filters and color adjustments',
      'Rotating and flipping images',
      'Batch processing multiple images',
      'Generating social media image sizes',
      'Optimizing images for mobile devices',
      'Creating image variants for responsive design',
      'Preparing images for AI model input',
    ],
    examples: [
      {
        input: 'Image: photo.png (2000x1500)',
        output: 'Image: resized-photo.png (800x600)',
        description: 'Basic resize to 800x600 maintaining aspect ratio',
      },
      {
        input: 'Image: photo.png (2000x1500)',
        output: 'Image: resized-photo.jpeg (800x600, 85% quality)',
        description: 'Resize and convert to JPEG with compression',
      },
      {
        input: 'Image: photo.png (1000x1000)',
        output: 'Image: resized-photo.png (1000x1000, rotated 90°)',
        description: 'Rotate image 90 degrees without resizing',
      },
      {
        input: 'Image: photo.png (800x600)',
        output: 'Image: resized-photo.png (800x600, grayscale)',
        description: 'Convert to grayscale without resizing',
      },
      {
        input: 'Image: photo.png (2000x1500)',
        output: 'Image: thumbnail.webp (200x200)',
        description: 'Create square thumbnail with WebP format',
      },
    ],
    tips: [
      '💡 AI Configuration: Use the AI Configuration Generator to describe your resize needs in plain English',
      '💡 Aspect Ratio: Enable "Maintain Aspect Ratio" to prevent image distortion',
      '💡 Fit Modes: "Contain" fits inside dimensions, "Cover" fills area, "Fill" stretches to exact size',
      '💡 Format Selection: PNG for transparency, JPEG for photos, WebP for best compression',
      '💡 Quality: Lower quality (60-85%) for web, higher (90-100%) for print or archival',
      '💡 Rotation: Use positive values (90, 180, 270) for clockwise, negative for counter-clockwise',
      '💡 Filters: Combine multiple filters (grayscale + sepia, brightness + contrast)',
      '💡 Color Adjustments: Use brightness (-100 to 100) to lighten/darken images',
    ],
  },
  'image-filter': {
    description: 'The Image Filter node applies various filters and effects to images including blur, sharpen, brightness, contrast, saturation, grayscale, sepia, vintage, emboss, edge detection, and more. It supports PNG, JPEG, and WebP formats with quality control. Perfect for image enhancement, artistic effects, and creative image processing.',
    useCases: [
      'Applying artistic filters to photos',
      'Enhancing image quality with sharpening',
      'Creating vintage or retro effects',
      'Converting images to grayscale or black and white',
      'Adjusting brightness and contrast for better visibility',
      'Applying blur effects for privacy or artistic purposes',
      'Detecting edges in images for analysis',
      'Creating embossed or stylized effects',
      'Posterizing images for artistic effects',
      'Pixelating images for privacy or retro effects',
      'Noise reduction for cleaner images',
      'Color correction and saturation adjustment',
    ],
    examples: [
      {
        input: 'Image: photo.png',
        output: 'Image: filtered-photo.png (vintage effect)',
        description: 'Apply vintage filter with warm sepia tones',
      },
      {
        input: 'Image: photo.png',
        output: 'Image: filtered-photo.png (grayscale, high contrast)',
        description: 'Convert to grayscale with increased contrast',
      },
      {
        input: 'Image: photo.png',
        output: 'Image: filtered-photo.png (blur: 20, brightness: +15)',
        description: 'Apply blur and increase brightness',
      },
      {
        input: 'Image: photo.png',
        output: 'Image: filtered-photo.png (edge detection)',
        description: 'Detect edges in the image for analysis',
      },
      {
        input: 'Image: photo.png',
        output: 'Image: filtered-photo.png (emboss effect)',
        description: 'Apply emboss effect for 3D appearance',
      },
      {
        input: 'Image: photo.png',
        output: 'Image: filtered-photo.png (pixelate: 10)',
        description: 'Pixelate image for privacy or retro effect',
      },
    ],
    tips: [
      '💡 AI Configuration: Use the AI Configuration Generator to describe your filter needs in plain English (e.g., "apply vintage filter with blur")',
      '💡 Multiple Filters: You can combine multiple filters (e.g., grayscale + sepia, brightness + contrast)',
      '💡 Color Effects: Grayscale, sepia, vintage, and black & white are mutually exclusive - choose one',
      '💡 Blur & Sharpen: Use blur (0-100) to soften images, sharpen (0-100) to enhance details',
      '💡 Brightness & Contrast: Adjust brightness (-100 to 100) to lighten/darken, contrast to increase/decrease difference',
      '💡 Saturation: Increase saturation for vibrant colors, decrease for muted tones',
      '💡 Hue Rotation: Rotate hue (-180 to 180 degrees) to shift color spectrum',
      '💡 Advanced Filters: Emboss and edge detection work best on high-contrast images',
      '💡 Posterize: Reduce color levels (2-255) for artistic posterization effect',
      '💡 Pixelate: Increase pixelation size (1-50) for stronger pixelation effect',
      '💡 Noise Reduction: Use noise reduction (0-100) to clean up noisy images',
      '💡 Output Format: PNG for transparency, JPEG for photos, WebP for best compression',
    ],
  },
  'video-frame-extract': {
    description: 'The Video Frame Extractor node extracts frames (images) from video files or YouTube URLs. It supports various extraction methods including uniform distribution, keyframe detection, random selection, and interval-based extraction. Perfect for creating thumbnails, analyzing video content, extracting key moments, and processing video frames for AI models.',
    useCases: [
      'Creating video thumbnails for preview',
      'Extracting keyframes for video analysis',
      'Generating image sequences from videos',
      'Preparing video frames for AI model input',
      'Extracting frames at specific intervals',
      'Creating storyboards from videos',
      'Analyzing video content frame by frame',
      'Extracting frames from YouTube videos',
      'Batch processing video frames',
      'Creating time-lapse images from videos',
      'Extracting frames for OCR or image recognition',
      'Generating preview images for video galleries',
    ],
    examples: [
      {
        input: 'Video: video.mp4 (60 seconds)',
        output: '10 frame images (uniformly distributed)',
        description: 'Extract 10 frames uniformly distributed across the video',
      },
      {
        input: 'Video: video.mp4 (120 seconds)',
        output: '120 frame images (1 per second)',
        description: 'Extract 1 frame per second (interval: 1s, frameCount: 0)',
      },
      {
        input: 'Video: video.mp4 (60 seconds)',
        output: '30 frame images (from 10s to 40s)',
        description: 'Extract frames from 10 to 40 seconds at 1 second intervals',
      },
      {
        input: 'YouTube: https://www.youtube.com/watch?v=...',
        output: '10 frame images',
        description: 'Extract frames from YouTube video (requires backend processing)',
      },
      {
        input: 'Video: video.mp4 (60 seconds)',
        output: '5 frame images (random selection)',
        description: 'Extract 5 random frames from the video',
      },
      {
        input: 'Video: video.mp4 (60 seconds)',
        output: 'All frames at 0.5s intervals (120 frames)',
        description: 'Extract all frames at 0.5 second intervals',
      },
    ],
    tips: [
      '💡 AI Configuration: Use the AI Configuration Generator to describe your extraction needs in plain English (e.g., "extract 10 frames uniformly")',
      '💡 Frame Count: Set to 0 to extract all frames at the specified interval, or specify a number for limited extraction',
      '💡 Interval: Use smaller intervals (0.1-0.5s) for more frames, larger intervals (1-5s) for fewer frames',
      '💡 Time Range: Use startTime and endTime to extract frames from a specific portion of the video',
      '💡 Selection Methods: Uniform for even distribution, keyframes for scene changes, random for varied selection, all for complete extraction',
      '💡 YouTube URLs: Enter YouTube URLs in the YouTube URL field. Note: May require backend processing',
      '💡 Output Format: PNG for transparency, JPEG for smaller file sizes, WebP for best compression',
      '💡 Quality: Higher quality (90-100) for detailed analysis, lower (70-85) for thumbnails',
      '💡 Performance: Extracting many frames can take time - use frameCount to limit extraction',
      '💡 Workflow Example: Video Upload → Video Frame Extractor → Image Filter (apply effects to frames)',
      '💡 Workflow Example: Camera Capture (video) → Video Frame Extractor → OCR (extract text from frames)',
      '💡 Workflow Example: Video Frame Extractor → AI Model (analyze each frame)',
    ],
  },
    'audio-player': {
      description: 'The Audio Player node plays and processes audio files with comprehensive controls including volume, playback speed, loop, fade effects, and trim. It supports audio files (MP3, WAV, OGG, AAC) and YouTube URLs. Perfect for audio playback, audio processing, creating audio workflows, and testing audio outputs.',
      useCases: [
        'Playing audio files in workflows',
        'Processing audio with volume and speed controls',
        'Creating audio loops for background music',
        'Applying fade in/out effects to audio',
        'Trimming audio files to specific segments',
        'Playing audio from YouTube videos',
        'Testing audio outputs from Text-to-Speech nodes',
        'Creating audio playlists and sequences',
        'Adjusting audio playback speed for transcription',
        'Muting or controlling audio volume dynamically',
        'Converting audio formats (MP3, WAV, OGG, AAC)',
        'Processing audio with quality settings',
      ],
      examples: [
        {
          input: 'Audio: music.mp3',
          output: 'Audio: music-output.mp3 (80% volume, loop enabled)',
          description: 'Play audio file at 80% volume with loop enabled',
        },
        {
          input: 'YouTube URL: https://www.youtube.com/watch?v=...',
          output: 'Audio: extracted audio from YouTube',
          description: 'Extract and play audio from a YouTube video',
        },
        {
          input: 'Audio: speech.wav',
          output: 'Audio: speech-output.wav (1.5x speed, fade in 2s)',
          description: 'Play audio at 1.5x speed with 2-second fade in',
        },
        {
          input: 'Audio: song.mp3',
          output: 'Audio: song-trimmed.mp3 (trimmed 10s-60s)',
          description: 'Trim audio to play only from 10s to 60s',
        },
      ],
      tips: [
        '💡 AI Configuration: Use the AI Configuration Generator to describe your playback needs in plain English (e.g., "play at 80% volume with loop")',
        '💡 Volume Control: Adjust volume from 0-100% for precise audio level control',
        '💡 Playback Speed: Control playback speed from 0.25x (slow) to 4.0x (fast) for transcription or time-saving',
        '💡 Loop Playback: Enable loop for background music or continuous audio playback',
        '💡 Auto-play: Enable auto-play to start audio automatically when the node runs',
        '💡 Fade Effects: Add fade in/out (0-10 seconds) for smooth audio transitions',
        '💡 Trim Audio: Trim start and end times to play specific segments of audio',
        '💡 YouTube Support: Provide a YouTube URL to extract and play audio from videos',
        '💡 Format Conversion: Choose output format (MP3, WAV, OGG, AAC) for compatibility',
        '💡 Quality Settings: Select quality (low, medium, high) based on your needs',
        '💡 Workflow Example: Text-to-Speech → Audio Player (play generated speech)',
        '💡 Workflow Example: File Upload → Audio Player → Notification (play audio and notify)',
        '💡 Workflow Example: YouTube URL → Audio Player → Speech-to-Text (transcribe YouTube audio)',
      ],
    },
    'pdf-reader': {
      description: 'The PDF Reader node extracts text from PDF files. It supports extracting text from all pages or specific pages, preserving formatting, extracting metadata (title, author, etc.), and optionally extracting images and tables. Perfect for document processing, text analysis, data extraction, and converting PDFs to searchable text.',
    useCases: [
      'Extracting text from PDF documents',
      'Converting PDFs to searchable text',
      'Extracting metadata from PDF files',
      'Processing invoices, receipts, and forms',
      'Extracting text from research papers and articles',
      'Converting PDF books to text format',
      'Extracting data from PDF reports',
      'Processing scanned PDFs with OCR',
      'Extracting tables from PDF documents',
      'Batch processing multiple PDF files',
      'Creating searchable text from PDFs',
      'Extracting text for AI model input',
    ],
    examples: [
      {
        input: 'PDF: document.pdf (10 pages)',
        output: 'Text: All extracted text from 10 pages',
        description: 'Extract text from all pages of a PDF document',
      },
      {
        input: 'PDF: report.pdf (50 pages)',
        output: 'Text: Extracted text from pages 1-5 with metadata',
        description: 'Extract text from specific pages (1-5) with metadata',
      },
      {
        input: 'PDF: scanned-document.pdf',
        output: 'Text: OCR-extracted text from scanned PDF',
        description: 'Extract text from scanned PDF using OCR',
      },
      {
        input: 'PDF: invoice.pdf',
        output: 'Text: Extracted text with preserved formatting',
        description: 'Extract text while preserving original formatting',
      },
      {
        input: 'PDF: research-paper.pdf',
        output: 'Text: All text + metadata (title, author, etc.)',
        description: 'Extract text and metadata from research paper',
      },
      {
        input: 'PDF: table-document.pdf',
        output: 'Text: Extracted text + tables data',
        description: 'Extract text and tables from PDF',
      },
    ],
    tips: [
      '💡 AI Configuration: Use the AI Configuration Generator to describe your extraction needs in plain English (e.g., "extract all pages with metadata")',
      '💡 Page Selection: Currently supports extracting all pages. Custom page selection coming soon',
      '💡 Preserve Formatting: Enable to maintain line breaks and spacing from the original PDF',
      '💡 Metadata Extraction: Extract PDF metadata (title, author, creation date, etc.) for document organization',
      '💡 OCR for Scanned PDFs: Enable OCR to extract text from scanned/image-based PDFs',
      '💡 Language Selection: Choose the language for OCR processing (English, Spanish, French, etc.)',
      '💡 Image Extraction: Extract images from PDFs as base64-encoded data (useful for document analysis)',
      '💡 Table Extraction: Extract tables from PDFs for structured data processing',
      '💡 Large PDFs: For very large PDFs, consider extracting specific pages to reduce processing time',
      '💡 Workflow Example: PDF Reader → Text Processing → AI Model (analyze extracted text)',
      '💡 Workflow Example: PDF Reader → OCR → Text to Speech (convert PDF to audio)',
      '💡 Workflow Example: PDF Reader → Text Filter → File Writer (save extracted text)',
    ],
  },
  'conditional': {
    description: 'The Conditional node evaluates conditions on input data and routes output based on whether the condition passes or fails. It supports various comparison operators and can use fallback values when conditions fail.',
    useCases: [
      'Branching workflow logic based on input values',
      'Filtering data based on conditions',
      'Validating input before processing',
      'Creating if/else logic in workflows',
      'Route data to different nodes based on conditions',
    ],
    examples: [
      {
        input: 'Hello World',
        output: 'Hello World',
        description: 'Condition: contains "Hello" - PASSES, passes input through',
      },
      {
        input: 'Hello World',
        output: 'Default message',
        description: 'Condition: equals "Goodbye" - FAILS, uses fallback value',
      },
      {
        input: '42',
        output: '42',
        description: 'Condition: greater_than "40" - PASSES, passes input through',
      },
      {
        input: '',
        output: 'Empty input',
        description: 'Condition: is_empty - PASSES (empty string), uses fallback',
      },
    ],
    tips: [
      'When condition passes, the input is passed through to the output',
      'When condition fails, the fallback value is used as output',
      'Use "equals" for exact string/number matching',
      'Use "contains" for substring matching in text',
      'Use "is_empty" or "is_not_empty" to check for empty values',
      'Numeric operators (greater_than, less_than) work with numbers',
      'Regex operator allows pattern matching using regular expressions',
      'Case sensitive option applies to string comparisons',
    ],
  },
  'loop': {
    description: 'The Loop node iterates over array items and processes them. It supports sequential, parallel, and batch processing modes with flexible filtering, error handling, and output formatting options. Use AI Configuration Generator to automatically configure based on your array or natural language instructions.',
    useCases: [
      'Processing arrays of data items sequentially or in parallel',
      'Applying transformations to each item in an array',
      'Filtering arrays based on conditions',
      'Batch processing large datasets',
      'Iterating over API responses or file lists',
      'Parallel processing for improved performance',
      'Processing API response arrays from HTTP Request nodes',
      'Iterating through user lists or data collections',
    ],
    examples: [
      {
        input: '["apple", "banana", "cherry"]',
        output: '["apple", "banana", "cherry"]',
        description: 'Sequential mode: processes all items and returns array of results',
      },
      {
        input: '[{"name": "John", "age": 30}, {"name": "Jane", "age": 25}]',
        output: '["John", "Jane"]',
        description: 'With transform: extracts name from each object',
      },
      {
        input: '["a", "", "b", null, "c"]',
        output: '["a", "b", "c"]',
        description: 'Skip empty/null: filters out empty strings and null values',
      },
      {
        input: '[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]',
        output: '[1, 3, 5, 7, 9]',
        description: 'Step 2: processes every 2nd item (startIndex: 0, step: 2)',
      },
      {
        input: '[1, 2, 3, 4, 5]',
        output: '5',
        description: 'Output format "separate": returns only the last processed item',
      },
    ],
    tips: [
      '💡 AI Configuration: Paste an array or describe processing needs - AI will auto-configure!',
      '💡 Examples: "process sequentially", "parallel processing", "skip empty items", "process first 10 items"',
      'Input can be: JSON array string, array object, or natural language instruction',
      'Sequential mode processes items one by one (ordered, slower but predictable)',
      'Parallel mode processes all items simultaneously (faster but may be unordered)',
      'Batch mode processes items in groups of 10 (balanced performance)',
      'Use Start/End Index to process a subset of the array',
      'Use Step to skip items (e.g., step 2 processes every 2nd item)',
      'Max Iterations limits how many items to process',
      'Output Format: Array returns all items, Separate returns last item only, Merged combines all items',
      'Skip Empty/Null options filter out empty strings and null/undefined values',
      'On Error: Continue keeps processing, Stop halts on first error, Skip ignores error items',
      'Collect Results must be enabled for output formats to work',
      '💡 Real-world: Connect HTTP Request → Loop → Template to process API response arrays',
      '💡 Real-world: Loop through file lists, process each file, then merge results',
    ],
  },
  'file-reader': {
    description: 'The File Reader node reads and processes files of all types (Excel, PDF, Word, Python, JavaScript, HTML, CSS, JSON, XML, YAML, and plain text). It can extract all text, answer questions about the file content using AI, or generate summaries.',
    useCases: [
      'Reading and extracting text from various file formats',
      'Answering questions about file content using AI',
      'Generating summaries of documents',
      'Processing code files (Python, JavaScript, etc.)',
      'Extracting data from Excel spreadsheets',
      'Reading PDF documents',
      'Analyzing Word documents',
    ],
    examples: [
      {
        input: 'Upload: document.pdf',
        output: 'Full text content of the PDF document',
        description: 'Read mode: extracts all text from the file',
      },
      {
        input: 'Upload: report.docx, Query: "What are the main conclusions?"',
        output: 'AI-generated answer based on the document content',
        description: 'Query mode: answers questions about the file content',
      },
      {
        input: 'Upload: analysis.xlsx, Query: "Summarize this file"',
        output: 'AI-generated comprehensive summary of the spreadsheet',
        description: 'Summarize mode: generates a summary of the file content',
      },
      {
        input: 'Upload: script.py',
        output: 'Complete Python code as text',
        description: 'Read mode: extracts all code from Python files',
      },
      {
        input: 'Upload: data.json, Query: "What data structure does this use?"',
        output: 'AI answer explaining the JSON structure',
        description: 'Query mode: analyzes and answers questions about code/data files',
      },
    ],
    tips: [
      '💡 Supported formats: Excel (.xls, .xlsx), PDF (.pdf), Word (.doc, .docx), Code (.py, .js, .ts, .html, .css, etc.), Data (.json, .xml, .yaml), Text (.txt, .md)',
      '💡 Leave query empty to extract all text from the file',
      '💡 Ask specific questions like "What is the main topic?" or "What are the key findings?"',
      '💡 Type "summarize" or "summary" to auto-trigger summarization mode',
      '💡 Query mode uses AI to answer questions based on file content',
      '💡 Summarize mode uses AI to generate comprehensive summaries',
      '💡 Read mode extracts all text without AI processing (fastest)',
      '💡 For large files, AI operations may take longer',
      '💡 Connect File Reader output to other nodes for further processing',
      '💡 Real-world: Upload a PDF report → Query "What are the recommendations?" → Use answer in Template node',
      '💡 Real-world: Upload Excel file → Read all data → Process with Loop node → Transform with Template',
    ],
  },
  'ocr': {
    description: 'The OCR (Optical Character Recognition) node extracts text from images using free, browser-based Tesseract.js. It works completely offline, requires no API keys, and is 100% free for unlimited use. Supports multiple languages, image preprocessing, and various output formats including text, HOCR, and TSV.',
    useCases: [
      'Extracting text from scanned documents',
      'Reading text from photos and screenshots',
      'Digitizing printed documents',
      'Extracting data from forms and receipts',
      'Reading text from signs and labels in images',
      'Converting image-based text to editable text',
      'Processing handwritten text (with limited accuracy)',
      'Extracting text from PDF pages converted to images',
    ],
    examples: [
      {
        input: 'Image: Screenshot of a document with text',
        output: 'Extracted text: "This is the text content from the image..."',
        description: 'Basic OCR extraction from an image file',
      },
      {
        input: 'Image: Photo of a receipt, Language: eng',
        output: 'Extracted text: "Receipt #12345\nDate: 2024-01-15\nTotal: $29.99"',
        description: 'Extracting structured text from a receipt',
      },
      {
        input: 'Image: Multi-language document, Language: eng+fra+spa',
        output: 'Extracted text: "Hello / Bonjour / Hola"',
        description: 'Multi-language OCR with English, French, and Spanish',
      },
      {
        input: 'Image: Form with numbers, Whitelist: 0123456789',
        output: 'Extracted text: "1234567890"',
        description: 'OCR with character whitelist to extract only numbers',
      },
    ],
    tips: [
      '💡 100% Free: Uses Tesseract.js in your browser - no API keys, no costs, unlimited use!',
      '💡 Language Support: Supports 100+ languages. Use language codes like "eng", "fra", "spa", "deu", "jpn", "chi_sim"',
      '💡 Multi-language: Combine languages with "+" (e.g., "eng+fra" for English and French)',
      '💡 Image Quality: Better image quality = better OCR results. Use clear, high-resolution images when possible',
      '💡 Preprocessing: Enable image preprocessing for better results on low-quality or noisy images',
      '💡 Page Segmentation: Adjust PSM (Page Segmentation Mode) for different layouts: 6 for uniform text block, 7 for single text line, 8 for single word',
      '💡 Character Whitelist: Use whitelist to restrict recognition to specific characters (e.g., numbers only: "0123456789")',
      '💡 Output Formats: Text (default), HOCR (HTML with positioning), TSV (structured data)',
      '💡 Confidence Scores: Enable confidence scores to see how certain OCR is about each word',
      '💡 Workflow Example: Camera Capture → OCR → Text Parser → Extract specific data',
      '💡 Workflow Example: File Upload (image) → OCR → Display Text (show extracted text)',
      '💡 Workflow Example: Screen Capture → OCR → Template (format extracted text)',
      '💡 Best Results: Works best with printed text, clear fonts, good contrast, and proper lighting',
      '💡 Handwritten Text: Limited accuracy for handwritten text - works best with clear, printed handwriting',
    ],
  },
  'text-to-speech': {
    description: 'The Text to Speech node converts text into natural-sounding speech audio using multiple providers (browser, OpenAI, Google Cloud, Azure, AWS, ElevenLabs). It supports customizable voices, languages, speech rate, pitch, volume, and various audio formats. Perfect for creating voiceovers, accessibility features, and audio content generation.',
    useCases: [
      'Converting text content to audio for accessibility',
      'Creating voiceovers for videos or presentations',
      'Generating audio content for podcasts or narrations',
      'Building voice-enabled applications',
      'Creating audio feedback for user interactions',
      'Converting AI-generated text to speech',
      'Creating multilingual audio content',
      'Generating audio for e-learning or training materials',
    ],
    examples: [
      {
        input: 'Text: "Hello, welcome to OLAI!"',
        output: 'Audio file generated (MP3 format, English voice)',
        description: 'Basic text-to-speech conversion using browser TTS',
      },
      {
        input: 'Text: "Bonjour, comment allez-vous?", Language: fr-FR, Voice: French Female',
        output: 'Audio file generated (French voice, natural pronunciation)',
        description: 'Multilingual TTS with language and voice selection',
      },
      {
        input: 'Text: "Important announcement", Provider: OpenAI, Voice: nova, Speed: 1.2',
        output: 'High-quality audio file (OpenAI TTS, faster speech rate)',
        description: 'Using OpenAI TTS with premium voice and custom speed',
      },
      {
        input: 'Text: "Welcome message", Provider: Google, Emotion: excited, Pitch: high',
        output: 'Audio file with emotional tone and higher pitch',
        description: 'Advanced TTS with emotional expression and prosody control',
      },
    ],
    tips: [
      '💡 Provider Selection: Browser (free, no API key), OpenAI (high quality, requires API key), Google (multilingual, requires API key)',
      '💡 Voice Selection: Each provider offers different voices - OpenAI: alloy, echo, fable, onyx, nova, shimmer',
      '💡 Language Support: Browser TTS supports system-installed voices, cloud providers support 100+ languages',
      '💡 Speed Control: Adjust speech rate (0.5x to 2.0x) - slower for clarity, faster for efficiency',
      '💡 Pitch Control: Modify pitch (0.5 to 2.0) to change voice characteristics',
      '💡 Audio Formats: MP3 (universal), WAV (high quality), OGG (web-friendly), WebM (browser-native)',
      '💡 AI Configuration: Use AI config to automatically select optimal voice and settings based on text content',
      '💡 Workflow Example: AI Model → Text to Speech → Audio Player (generate and play audio)',
      '💡 Workflow Example: Text Input → Text to Speech → File Writer (save audio to file)',
      '💡 API Keys: For cloud providers, configure API keys in settings or use environment variables',
      '💡 SSML Support: Advanced providers support SSML for fine-grained control over pronunciation and prosody',
      '💡 Auto-play: Enable auto-play to immediately play generated audio',
      '💡 Save to File: Automatically save generated audio with customizable filenames',
    ],
  },
  'speech-to-text': {
    description: 'The Speech to Text node converts speech audio to text using multiple providers (browser Web Speech API, OpenAI Whisper, Google Cloud Speech-to-Text). It supports multiple languages, automatic punctuation, word-level timestamps, confidence scores, and phrase hints for improved accuracy. Perfect for transcribing meetings, interviews, voice notes, and audio content.',
    useCases: [
      'Transcribing meeting recordings and interviews',
      'Converting voice notes to text',
      'Creating captions and subtitles for videos',
      'Extracting text from audio podcasts',
      'Building voice-controlled applications',
      'Converting phone call recordings to text',
      'Transcribing lectures and presentations',
      'Creating searchable text from audio archives',
      'Real-time speech recognition for live transcription',
      'Multi-language audio transcription',
    ],
    examples: [
      {
        input: 'Audio file: meeting-recording.mp3, Language: en-US',
        output: 'Text: "Welcome everyone to today\'s meeting. Let\'s start by reviewing the agenda..."',
        description: 'Basic speech-to-text transcription using browser or OpenAI provider',
      },
      {
        input: 'Audio file: spanish-interview.wav, Language: es-ES, Provider: OpenAI',
        output: 'Text: "Hola, ¿cómo estás? Me llamo María y trabajo en tecnología."',
        description: 'Multilingual transcription with Spanish language support',
      },
      {
        input: 'Audio file: lecture.mp3, Provider: OpenAI, Enable Word Timestamps: true',
        output: 'Text with timestamps: [0.0-2.5] "Welcome to today\'s lecture", [2.5-5.0] "We will cover..."',
        description: 'Transcription with word-level timestamps for subtitle generation',
      },
      {
        input: 'Microphone input (browser provider), Language: en-US, Continuous: true',
        output: 'Real-time transcription: "Hello, this is a live transcription test..."',
        description: 'Real-time speech recognition using browser microphone (requires permission)',
      },
      {
        input: 'Audio file: technical-talk.mp3, Provider: OpenAI, Phrase Hints: "machine learning, neural network, API"',
        output: 'Text with improved accuracy for technical terms: "Today we\'ll discuss machine learning and neural networks..."',
        description: 'Using phrase hints to improve recognition accuracy for specific terms',
      },
    ],
    tips: [
      '💡 Browser Provider: Free, works with microphone input, but requires user permission and has limited accuracy',
      '💡 OpenAI Provider: High accuracy, supports many languages, requires API key, best for file transcription',
      '💡 Google Provider: Excellent accuracy, supports speaker diarization, requires API key',
      '💡 Language Selection: Choose the correct language for best accuracy (auto-detect available for some providers)',
      '💡 Phrase Hints: Add domain-specific terms or phrases to improve recognition accuracy',
      '💡 Word Timestamps: Enable for subtitle generation or precise audio alignment',
      '💡 Confidence Scores: Check confidence to identify uncertain transcriptions',
      '💡 Output Format: Choose text for simple output, JSON for detailed results with metadata',
      '💡 Multiple Files: Process multiple audio files in batch - results are combined',
      '💡 Audio Formats: Supports MP3, WAV, FLAC, OGG, WebM, M4A, and other common formats',
      '💡 File Size: Large files may take longer to process - consider splitting very long recordings',
    ],
  },
  'notification': {
    description: 'The Notification node displays browser notifications with customizable title, body, icon, type, and behavior options. It supports multiple channels (browser, in-app, webhook, or both), rich media (images, badges), vibration patterns for mobile devices, and automatic permission handling.',
    useCases: [
      'Alert users about workflow completion',
      'Notify about errors or warnings',
      'Show success messages',
      'Display workflow progress updates',
      'Send alerts for important events',
      'Inform users about background processes',
      'Send notifications to external services via webhooks',
      'Display notifications in activity feed',
      'Send notifications to multiple channels simultaneously',
    ],
    examples: [
      {
        input: 'Title: "Task Complete", Body: "Your workflow finished successfully!"',
        output: 'Browser notification displayed',
        description: 'Shows a simple success notification',
      },
      {
        input: 'Type: "error", Title: "Workflow Failed", Body: "Connection timeout"',
        output: 'Error notification displayed',
        description: 'Shows an error notification that requires user interaction',
      },
      {
        input: 'Type: "warning", Duration: 5000, Body: "Low memory detected"',
        output: 'Warning notification displayed (auto-closes in 5 seconds)',
        description: 'Shows a warning notification that auto-closes',
      },
      {
        input: 'Send notification to webhook at https://api.example.com/webhook with Authorization header',
        output: 'Webhook notification sent successfully',
        description: 'Sends notification to external service via webhook',
      },
      {
        input: 'Success: Task completed! Show in browser and activity feed with pulse vibration',
        output: 'Notification displayed in both browser and activity feed with vibration',
        description: 'Shows notification in multiple channels with vibration pattern',
      },
      {
        input: 'Info: New update available. Show with rich media image at https://example.com/update.png',
        output: 'Rich media notification displayed with image',
        description: 'Shows notification with large image (rich media)',
      },
    ],
    tips: [
      '💡 Browser will ask for permission on first use (if not already granted)',
      '💡 Use different types (info, success, warning, error) for visual distinction',
      '💡 Set duration to 0 for manual close, or specify milliseconds (e.g., 5000 for 5 seconds)',
      '💡 Use tags to replace previous notifications with the same tag',
      '💡 Enable "require interaction" for important notifications that must be acknowledged',
      '💡 Use "sticky" mode to keep notifications until manually closed',
      '💡 Silent notifications don\'t play sound (useful for non-intrusive updates)',
      '💡 Body text will automatically use input from connected nodes if left empty',
      '💡 Use "both" channel to show notification in browser and activity feed simultaneously',
      '💡 Vibration patterns work on mobile devices (short, long, pulse, alert, urgent, etc.)',
      '💡 Rich media (images, badges) makes notifications more engaging',
      '💡 Webhook notifications send payload to external services for integration',
      '💡 Real-world: Connect AI model output → Notification → Alert user when processing completes',
      '💡 Real-world: Connect HTTP Request → Notification → Notify about API responses',
      '💡 Real-world: Connect workflow completion → Notification (webhook) → Send to Slack/Discord',
    ],
  },
  'jwt-generate': {
    description: 'The JWT Generate node creates JSON Web Tokens (JWT) with customizable payload, secret key, algorithm, and expiration. It supports standard JWT claims (iss, aud, sub, jti, exp, nbf, iat) and can generate tokens for authentication, authorization, and API access.',
    useCases: [
      'Generating authentication tokens for user sessions',
      'Creating API access tokens',
      'Generating tokens for third-party integrations',
      'Creating temporary access tokens',
      'Generating tokens for microservices communication',
      'Creating tokens for OAuth flows',
      'Generating tokens for webhook authentication',
    ],
    examples: [
      {
        input: 'Payload: {"userId": "123", "email": "user@example.com"}, Secret: mysecret, Expires: 1h',
        output: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIxMjMiLCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJpYXQiOjE3MDkzMDAwMDAsImV4cCI6MTcwOTMwMzYwMH0.signature',
        description: 'Generates JWT token with user claims and 1 hour expiration',
      },
      {
        input: 'Payload: {"role": "admin", "permissions": ["read", "write"]}, Secret: mykey, Algorithm: HS512, Expires: 7d',
        output: 'eyJhbGciOiJIUzUxMiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYWRtaW4iLCJwZXJtaXNzaW9ucyI6WyJyZWFkIiwid3JpdGUiXSwiaWF0IjoxNzA5MzAwMDAwLCJleHAiOjE3MDk5MDQ4MDB9.signature',
        description: 'Generates JWT token with admin role using HS512 algorithm and 7 day expiration',
      },
      {
        input: 'Payload: {"apiKey": "key123"}, Secret: secret, Issuer: myapp, Audience: api',
        output: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhcGlLZXkiOiJrZXkxMjMiLCJpc3MiOiJteWFwcCIsImF1ZCI6ImFwaSIsImlhdCI6MTcwOTMwMDAwMH0.signature',
        description: 'Generates JWT token with issuer and audience claims',
      },
    ],
    tips: [
      '💡 Payload can be provided as JSON string or will be merged from input of connected nodes',
      '💡 Secret key is required and should be kept secure (use environment variables in production)',
      '💡 HS256 is most commonly used, HS384/HS512 provide stronger security',
      '💡 Expiration format: "1h" (1 hour), "7d" (7 days), "3600" (seconds), or empty for no expiration',
      '💡 Standard claims: iss (issuer), aud (audience), sub (subject), jti (JWT ID), exp (expiration), nbf (not before), iat (issued at)',
      '💡 Token is automatically signed with the secret key using the specified algorithm',
      '💡 Output includes the token, decoded header/payload, and metadata (expiration, issuer, etc.)',
      '💡 Real-world: Connect user data → JWT Generate → Create authentication token → Use in HTTP Request headers',
      '💡 Real-world: Connect API response → JWT Generate → Create API access token',
      '💡 Real-world: Generate token with user ID and role → Use for API authentication',
    ],
  },
  'jwt-verify': {
    description: 'The JWT Verify node verifies JSON Web Tokens (JWT) with secret key, algorithm validation, and optional claim verification. It checks token signature, expiration, not-before, issuer, audience, subject, and JWT ID to ensure token authenticity and validity.',
    useCases: [
      'Verifying authentication tokens from users',
      'Validating API access tokens',
      'Checking tokens from third-party services',
      'Verifying tokens in microservices communication',
      'Validating tokens in OAuth flows',
      'Checking tokens for webhook authentication',
      'Validating tokens before processing requests',
    ],
    examples: [
      {
        input: 'Token: eyJhbGc..., Secret: mysecret',
        output: 'JWT token verified successfully',
        description: 'Verifies JWT token with secret key',
      },
      {
        input: 'Token: eyJhbGc..., Secret: mykey, Expected issuer: myapp',
        output: 'JWT token verified successfully (issuer matches)',
        description: 'Verifies token and checks issuer claim',
      },
      {
        input: 'Token: eyJhbGc..., Secret: mykey, Ignore expiration: true',
        output: 'JWT token verified successfully (expiration ignored)',
        description: 'Verifies token while ignoring expiration check',
      },
    ],
    tips: [
      '💡 Token can be provided in input or configured in settings',
      '💡 Secret key is required and must match the key used to sign the token',
      '💡 Algorithm auto-detection reads the algorithm from the token header',
      '💡 Manual algorithm selection overrides auto-detection',
      '💡 Expiration and not-before checks are enforced by default',
      '💡 Use "ignore expiration" to verify expired tokens (for testing)',
      '💡 Use "ignore not before" to verify tokens that are not yet valid',
      '💡 Issuer, audience, subject, and JWT ID checks are optional',
      '💡 Verification fails if any expected claim doesn\'t match',
      '💡 Output includes decoded header/payload and validation results',
      '💡 Real-world: Connect HTTP Request (Authorization header) → JWT Verify → Validate user token',
      '💡 Real-world: Connect JWT Generate → JWT Verify → Test token generation and verification',
      '💡 Real-world: Verify token before allowing access to protected resources',
    ],
  },
  'password-hash': {
    description: 'The Password Hash node securely hashes passwords using PBKDF2 with SHA-256, automatic salt generation, and password strength checking. It provides industry-standard security with configurable iterations, salt length, key length, and multiple output formats. Includes automatic password strength analysis to help ensure strong passwords.',
    useCases: [
      'Hashing passwords for user authentication',
      'Storing secure password hashes in databases',
      'Creating password hashes for API authentication',
      'Generating password hashes for third-party integrations',
      'Hashing passwords in registration workflows',
      'Secure password storage and verification',
      'Password strength validation',
    ],
    examples: [
      {
        input: 'Password: mypassword123',
        output: 'Password hashed successfully using PBKDF2 (strength: good)',
        description: 'Hashes password with automatic salt generation and strength check',
      },
      {
        input: 'Password: mypass, High security, 200000 iterations',
        output: 'Password hashed successfully using PBKDF2 (strength: fair)',
        description: 'Hashes password with high security settings (200k iterations)',
      },
      {
        input: 'Password: secret123, Format: hex',
        output: 'Password hashed successfully using PBKDF2 (strength: good) - hash in hex format',
        description: 'Hashes password and outputs hash in hexadecimal format',
      },
    ],
    tips: [
      '💡 Password can be provided in input or configured in settings',
      '💡 Automatic random salt generation ensures maximum security (recommended)',
      '💡 Default iterations (100,000) provide good security-performance balance',
      '💡 Higher iterations (200k+) increase security but slow down hashing',
      '💡 Salt length 16 bytes is standard, 32 bytes for high security',
      '💡 Key length 32 bytes is standard, 64 bytes for high security',
      '💡 Password strength check analyzes length, character variety, and complexity',
      '💡 Base64 format is most common, hex is readable, base64url is URL-safe',
      '💡 PBKDF2 with SHA-256 is industry-standard and browser-compatible',
      '💡 Constant-time comparison prevents timing attacks during verification',
      '💡 Output includes hash, salt, algorithm, iterations, and strength analysis',
      '💡 Real-world: Connect user registration form → Password Hash → Store hash in database',
      '💡 Real-world: Connect login form → Password Hash → Compare with stored hash',
      '💡 Real-world: Use with JWT Generate → Create secure authentication system',
    ],
  },
  'dns-lookup': {
    description: 'The DNS Lookup node performs DNS lookups for domains and IP addresses using DNS-over-HTTPS (DoH). It supports all DNS record types (A, AAAA, MX, TXT, CNAME, NS, SRV, PTR, SOA) and provides detailed record information including TTL, priority, and value. It also supports reverse DNS lookups (PTR records) for IP addresses and custom DNS servers.',
    useCases: [
      'Checking domain DNS records',
      'Verifying email server configuration (MX records)',
      'Reverse DNS lookups for IP addresses',
      'Checking SPF/DKIM records (TXT records)',
      'Finding name servers for domains',
      'Network troubleshooting and diagnostics',
      'Verifying DNS configuration',
      'Checking domain availability and configuration',
    ],
    examples: [
      {
        input: 'Hostname: example.com, Record Type: A',
        output: 'DNS lookup for example.com (A): 1 record(s) found (93.184.216.34)',
        description: 'Looks up IPv4 address (A record) for a domain',
      },
      {
        input: 'Hostname: google.com, Record Type: MX',
        output: 'DNS lookup for google.com (MX): 5 record(s) found (smtp.google.com with priority 10)',
        description: 'Looks up mail exchange servers (MX records) for email routing',
      },
      {
        input: 'Hostname: 8.8.8.8, Record Type: PTR',
        output: 'DNS lookup for 8.8.8.8 (PTR): 1 record(s) found (dns.google)',
        description: 'Performs reverse DNS lookup to find domain name for IP address',
      },
    ],
    tips: [
      '💡 Hostname can be provided in input or configured in settings',
      '💡 A records return IPv4 addresses, AAAA records return IPv6 addresses',
      '💡 MX records include priority for email server selection',
      '💡 TXT records often contain SPF, DKIM, and other text data',
      '💡 PTR records perform reverse DNS lookups (IP to domain)',
      '💡 CNAME records are domain aliases, NS records are name servers',
      '💡 SRV records specify service locations with port numbers',
      '💡 SOA records contain zone authority information',
      '💡 Custom DNS servers can be specified for specific lookups',
      '💡 Timeout can be adjusted for slow DNS servers',
      '💡 Output includes all record details (type, value, TTL, priority)',
      '💡 Real-world: Connect HTTP Request → DNS Lookup → Verify domain before connecting',
      '💡 Real-world: Use MX record lookups to verify email server configuration',
      '💡 Real-world: Use PTR lookups to verify IP ownership and reverse DNS setup',
    ],
  },
  'ping-test': {
    description: 'The Ping Test node tests network connectivity and latency to a host using HTTP-based ping methods. Since browsers don\'t support ICMP ping, it uses HTTP HEAD requests and alternative methods to measure latency. It provides detailed statistics including min/max/avg response times, packet loss, and automatic network quality assessment with smart recommendations.',
    useCases: [
      'Testing network connectivity to servers',
      'Measuring latency and response times',
      'Diagnosing network connectivity issues',
      'Monitoring network quality',
      'Testing API endpoint availability',
      'Verifying server reachability',
      'Network performance analysis',
      'Troubleshooting connection problems',
    ],
    examples: [
      {
        input: 'Hostname: google.com, Count: 4',
        output: 'Ping to google.com: 4/4 successful, avg 45ms, 0% packet loss (excellent)',
        description: 'Pings a domain multiple times and reports statistics',
      },
      {
        input: 'Hostname: 8.8.8.8, Count: 10',
        output: 'Ping to 8.8.8.8: 10/10 successful, avg 12ms, 0% packet loss (excellent)',
        description: 'Pings an IP address multiple times for thorough testing',
      },
      {
        input: 'Hostname: unreachable.example.com, Count: 4',
        output: 'Ping test failed: All ping attempts failed',
        description: 'Detects unreachable hosts and reports failures',
      },
    ],
    tips: [
      '💡 Hostname can be provided in input or configured in settings',
      '💡 Multiple ping attempts provide more accurate statistics',
      '💡 Average, min, and max response times show network performance',
      '💡 Packet loss percentage indicates connection stability',
      '💡 Automatic network quality assessment (excellent/good/fair/poor/unreachable)',
      '💡 Smart recommendations based on ping results',
      '💡 Configurable timeout per ping for slow networks',
      '💡 Adjustable interval between pings for testing patterns',
      '💡 Works with domains, IP addresses, and URLs',
      '💡 Uses multiple fallback methods for accurate latency measurement',
      '💡 Output includes detailed statistics and quality assessment',
      '💡 Real-world: Connect HTTP Request → Ping Test → Monitor API endpoint availability',
      '💡 Real-world: Use ping tests to diagnose network issues before making requests',
      '💡 Real-world: Monitor server connectivity as part of health check workflows',
    ],
  },
  'camera-capture': {
    description: 'The Camera Capture node captures images and records videos from webcam or device camera with flexible configuration. It provides real-time preview, one-click image capture, video recording with audio/no-audio options, and supports front/back/left/right facing cameras with customizable resolution, quality, format (JPEG, PNG, WebP for images; WebM, MP4 for video), and aspect ratio. It also supports video streaming (WebRTC, server, local) for building vision AI projects, document scanning, monitoring systems, and video communication applications.',
    useCases: [
      'Capturing images for vision AI models',
      'Document scanning and digitization',
      'Face detection and recognition projects',
      'Object detection and classification',
      'Real-time image processing',
      'Creating photo workflows',
      'Quality control and inspection',
      'Security and monitoring applications',
      'Video recording for analysis or storage',
      'Video streaming for live communication (e.g., Google Meet-like apps)',
    ],
    examples: [
      {
        input: 'Camera: Front, Format: JPEG, Quality: High',
        output: 'Image captured: 1920x1080 (JPG)',
        description: 'Captures high-quality photo with front camera',
      },
      {
        input: 'Camera: Back, Resolution: 1920x1080, Format: PNG',
        output: 'Image captured: 1920x1080 (PNG)',
        description: 'Captures PNG image with back camera at specific resolution',
      },
      {
        input: 'Record video with audio for 60 seconds, high quality MP4',
        output: 'Video recorded: 1920x1080 (MP4), 60 seconds',
        description: 'Records a high-quality video with audio for a specified duration',
      },
      {
        input: 'Stream video to peer with high quality',
        output: 'Video streaming started: WebRTC mode, high quality',
        description: 'Starts real-time video streaming with high quality settings',
      },
    ],
    tips: [
      '💡 Real-time camera preview shows live feed in config panel',
      '💡 One-click capture button for instant image capture',
      '💡 Video recording supports audio, max duration, various formats (WebM, MP4), quality, bitrate, and framerate',
      '💡 Video streaming supports WebRTC (peer-to-peer), server, and local modes with quality and codec options',
      '💡 Supports front (user), back (environment), left, and right facing cameras',
      '💡 Flexible resolution settings - leave empty for auto-detection',
      '💡 Aspect ratio can be configured for specific proportions',
      '💡 Multiple image formats: JPEG for photos, PNG for transparency, WebP for modern web',
      '💡 Quality setting (0-1) affects JPEG and WebP compression',
      '💡 Perfect for vision AI projects - connect to image/video analysis models',
      '💡 Document scanning workflows - capture and process documents',
      '💡 Face detection - capture images for facial recognition',
      '💡 Object detection - capture images for object classification',
      '💡 Real-world: Camera Capture → Vision AI Model → Process and analyze',
      '💡 Real-world: Camera Capture → File Writer → Save captured images/videos',
      '💡 Real-world: Camera Capture → HTTP Request → Send to API for processing',
      '💡 AI-powered configuration makes setup effortless',
      '💡 Browser permissions required for camera access',
    ],
  },
  'screen-capture': {
    description: 'The Screen Capture node captures screenshots or screen recordings with flexible configuration. It provides real-time screen preview, one-click screenshot capture, screen recording with audio/no-audio options, and supports full screen, window, browser tab, or specific window capture with customizable resolution, quality, format (JPEG, PNG, WebP for screenshots; WebM, MP4 for video), cursor visibility, and frame rate control. Perfect for creating tutorials, demos, documentation, bug reporting, and content creation workflows.',
    useCases: [
      'Creating tutorials and documentation',
      'Recording software demos',
      'Bug reporting with screenshots',
      'Screen sharing applications',
      'Creating video walkthroughs',
      'Quality assurance testing',
      'Remote assistance workflows',
      'Content creation workflows',
    ],
    examples: [
      {
        input: 'Capture full screen screenshot in PNG format',
        output: 'Screenshot captured: 1920x1080 (PNG)',
        description: 'Captures full screen as PNG image',
      },
      {
        input: 'Record screen with audio for 60 seconds',
        output: 'Screen recording: 1920x1080 (WebM), 60 seconds',
        description: 'Records screen with system audio for specified duration',
      },
      {
        input: 'Capture browser tab at high quality',
        output: 'Screenshot captured: 1920x1080 (PNG, High Quality)',
        description: 'Captures current browser tab at high quality',
      },
    ],
    tips: [
      '💡 Real-time screen preview shows live feed in config panel',
      '💡 One-click screenshot capture for instant image capture',
      '💡 Screen recording supports audio (system, microphone, or both), max duration, various formats (WebM, MP4), quality, bitrate, and framerate',
      '💡 Choose between full screen, window, browser window, or current tab capture',
      '💡 Cursor visibility can be toggled on/off',
      '💡 Multiple screenshot formats: PNG (lossless, transparency), JPEG (compressed), WebP (modern web)',
      '💡 Quality setting (0-1) affects JPEG and WebP compression',
      '💡 Perfect for creating tutorials and documentation',
      '💡 Bug reporting workflows - capture screenshots with context',
      '💡 Content creation - record demos and walkthroughs',
      '💡 Real-world: Screen Capture → File Writer → Save screenshots/recordings',
      '💡 Real-world: Screen Capture → OCR → Extract text from screenshots',
      '💡 Real-world: Screen Capture → Vision AI Model → Analyze screen content',
      '💡 AI-powered configuration makes setup effortless',
      '💡 Browser permissions required for screen sharing',
    ],
  },
  'microphone-record': {
    description: 'The Microphone Record node captures audio from the user\'s microphone with flexible configuration. It provides real-time audio visualization, one-click recording, and supports various audio formats (WebM, WAV, MP3, OGG) with customizable quality, bitrate, sample rate, and channel count. It also supports audio streaming (WebRTC, server, local) for building voice AI projects, audio processing workflows, and real-time communication applications.',
    useCases: [
      'Voice recording for speech-to-text models',
      'Audio processing and analysis workflows',
      'Voice commands and voice assistants',
      'Podcast and interview recording',
      'Real-time audio streaming for communication apps',
      'Creating audio datasets for AI training',
      'Monitoring ambient sound for event detection',
      'Building custom audio effects pipelines',
    ],
    examples: [
      {
        input: 'Record high-quality audio with noise suppression',
        output: 'Audio recorded: 44.1kHz stereo, 192kbps, 10 seconds',
        description: 'Records high-quality audio with automatic noise suppression enabled',
      },
      {
        input: 'Stream mono audio at 16kHz with low latency',
        output: 'Audio streaming started: WebRTC mode, 16kHz mono, low latency',
        description: 'Starts real-time audio streaming with specific quality and latency settings',
      },
      {
        input: 'Record 30 seconds of audio in MP3 format',
        output: 'Audio recorded: 44.1kHz stereo, MP3, 30 seconds',
        description: 'Records audio for a fixed duration in MP3 format',
      },
    ],
    tips: [
      '💡 Real-time audio visualization shows input levels in the config panel',
      '💡 One-click record button for instant audio capture',
      '💡 Supports multiple microphone devices - select from dropdown',
      '💡 Flexible audio formats: WebM (default, good for web), WAV (uncompressed), MP3 (compressed), OGG (open standard)',
      '💡 Quality settings (low, medium, high, ultra) affect bitrate and file size',
      '💡 Custom bitrate and sample rate control for advanced users',
      '💡 Echo cancellation, noise suppression, and auto gain control improve audio quality',
      '💡 Audio streaming (WebRTC, Server, Local) enables real-time communication features',
      '💡 Perfect for voice AI projects - connect to speech-to-text or voice analysis models',
      '💡 Browser permissions required for microphone access',
      '💡 AI-powered configuration makes setup effortless - just describe your needs!',
      '💡 Real-world: Microphone Record → Speech-to-Text AI Model → Process voice commands',
      '💡 Real-world: Microphone Record → File Writer → Save recorded audio files',
      '💡 Real-world: Microphone Record → WebRTC Streaming → Build a voice chat application',
    ],
  },
  'file-upload': {
    description: 'The File Upload node uploads files from the local system with smart processing and validation. It provides multi-file drag-and-drop upload, supports all file types (images, videos, audio, documents, code), automatic file type detection, smart file validation and size limits, automatic thumbnail generation, image compression and optimization, progress tracking with resumable uploads, and batch file processing. Perfect for file processing workflows, batch file imports, media asset management, and content creation workflows.',
    useCases: [
      'Uploading documents for processing',
      'Batch file imports',
      'Media asset management',
      'Content creation workflows',
      'Data import pipelines',
      'File backup and storage',
      'Multi-format file handling',
      'File transformation workflows',
    ],
    examples: [
      {
        input: 'Upload images with compression enabled',
        output: 'Files uploaded: 3 images (2.5MB total, compressed to 1.8MB)',
        description: 'Uploads and compresses images automatically',
      },
      {
        input: 'Upload PDF documents with metadata extraction',
        output: 'Files uploaded: 2 PDFs (metadata extracted, 5.2MB total)',
        description: 'Uploads PDFs and extracts document metadata',
      },
      {
        input: 'Upload multiple code files',
        output: 'Files uploaded: 10 code files (JavaScript, Python, TypeScript)',
        description: 'Batch uploads code files with type detection',
      },
    ],
    tips: [
      '💡 Drag and drop files directly onto the upload area',
      '💡 Click to browse and select multiple files',
      '💡 Supported formats: Images (JPEG, PNG, GIF, WebP, SVG), Videos (MP4, WebM, AVI, MOV), Audio (MP3, WAV, OGG, AAC), Documents (PDF, DOCX, TXT, CSV), Code (JS, TS, PY, HTML, CSS, JSON, XML, YAML)',
      '💡 Automatic compression reduces file sizes for images',
      '💡 Thumbnails generated automatically for images and videos',
      '💡 Progress tracking shows upload status',
      '💡 Resumable uploads for large files',
      '💡 Perfect for feeding files into other workflow nodes',
      '💡 AI-powered configuration makes setup effortless',
      '💡 Real-world: File Upload → File Reader → Process uploaded documents',
      '💡 Real-world: File Upload → Vision AI Model → Analyze uploaded images',
      '💡 Real-world: File Upload → File Writer → Transform and save files',
    ],
  },
  'file-writer': {
    description: 'The File Writer node intelligently writes content to files with smart formatting, auto-detection, and automatic downloads. It supports various file formats (JSON, CSV, TXT, XML, HTML, etc.) and can auto-format content, detect file types from extensions, and automatically download files when written.',
    useCases: [
      'Saving workflow outputs to files',
      'Exporting data in various formats (JSON, CSV, TXT)',
      'Creating formatted reports and documents',
      'Saving API responses to files',
      'Exporting processed data',
      'Creating log files',
      'Saving configuration files',
      'Backing up workflow results',
    ],
    examples: [
      {
        input: 'Content: {"name": "John", "age": 30}, Filename: user.json',
        output: 'File written: user.json (formatted JSON, auto-downloaded)',
        description: 'Auto-formats JSON and writes to file with automatic download',
      },
      {
        input: 'Content: "Data,Value\\n1,100\\n2,200", Filename: data.csv',
        output: 'File written: data.csv (CSV format, auto-downloaded)',
        description: 'Writes CSV data to file with auto-detected format',
      },
      {
        input: 'Content: "Report content", Filename: report.txt',
        output: 'File written: report.txt (plain text, auto-downloaded)',
        description: 'Writes plain text to file',
      },
      {
        input: 'Content: [{"id": 1}, {"id": 2}], Filename: items.json',
        output: 'File written: items.json (prettified JSON, auto-downloaded)',
        description: 'Auto-formats JSON arrays and writes to file',
      },
      {
        input: 'Content: Any text, Filename: output-2024-01-15.txt (with increment mode)',
        output: 'File written: output-2024-01-15-1.txt (numbered version)',
        description: 'Creates numbered file versions when increment mode is enabled',
      },
    ],
    tips: [
      '💡 Format auto-detects from filename extension (.json, .csv, .txt, .xml, .html, .md, .yaml)',
      '💡 Auto-format option prettifies JSON and structures data automatically',
      '💡 Auto-download option automatically downloads files when node runs',
      '💡 Smart filename generator suggests filenames based on content and timestamp',
      '💡 Overwrite mode replaces existing files, Append mode adds to files, Increment mode creates numbered versions',
      '💡 Supports JSON, CSV, XML, HTML, Markdown, YAML, and plain text formats',
      '💡 Real-world: Connect AI model output → File Writer → Saves formatted JSON response',
      '💡 Real-world: Connect HTTP Request → File Writer → Saves API response to file',
      '💡 Real-world: Connect Loop output → File Writer → Saves processed array to CSV',
      '💡 Real-world: Connect Template output → File Writer → Saves generated content to file',
      '💡 Leave filename empty to auto-generate smart filenames',
      '💡 Works with any text or data input from previous nodes',
    ],
    },
    'mongodb-query': {
      description: 'The MongoDB Query node executes queries on MongoDB databases. It supports all major MongoDB operations including find, insert, update, delete, aggregate, count, and list operations. Perfect for database operations, data retrieval, data manipulation, analytics, and integrating MongoDB into your workflows.',
      useCases: [
        'Querying MongoDB databases for data retrieval',
        'Inserting new documents into collections',
        'Updating existing documents in collections',
        'Deleting documents based on criteria',
        'Running complex aggregation pipelines',
        'Counting documents matching criteria',
        'Listing available collections and databases',
        'Building data-driven workflows',
        'Integrating MongoDB with AI models',
        'Creating database-backed applications',
        'Performing data analytics and reporting',
        'Synchronizing data between systems',
      ],
      examples: [
        {
          input: 'Query: Find all active users',
          output: 'JSON: Array of user documents with status "active"',
          description: 'Find all documents where status field equals "active"',
        },
        {
          input: 'Query: Insert new user',
          output: 'JSON: {insertedId: "...", insertedCount: 1}',
          description: 'Insert a new user document into the users collection',
        },
        {
          input: 'Query: Update user status',
          output: 'JSON: {matchedCount: 1, modifiedCount: 1}',
          description: 'Update documents matching filter criteria',
        },
        {
          input: 'Query: Aggregate by category',
          output: 'JSON: Aggregated results grouped by category',
          description: 'Run aggregation pipeline to group and analyze data',
        },
        {
          input: 'Query: Count pending orders',
          output: 'JSON: {count: 42}',
          description: 'Count documents matching specific criteria',
        },
        {
          input: 'Query: List all collections',
          output: 'JSON: Array of collection names and metadata',
          description: 'List all collections in the database',
        },
      ],
      tips: [
        '💡 AI Configuration: Use the AI Configuration Generator to describe your query in plain English (e.g., "find all active users", "insert a new user")',
        '💡 Connection Setup: Add MongoDB connections in Settings → API Keys before using this node',
        '💡 Operation Types: Choose the right operation - Find (query), Insert (add), Update (modify), Delete (remove), Aggregate (complex queries), Count (count), List (discover)',
        '💡 Filter Syntax: Use MongoDB query syntax in JSON format (e.g., {"status": "active", "age": {"$gte": 18}})',
        '💡 Update Operations: Use MongoDB update operators like $set, $inc, $push, $pull in your update document',
        '💡 Aggregation Pipelines: Build complex queries using aggregation pipeline stages ($match, $group, $sort, etc.)',
        '💡 Find Options: Use limit, skip, sort, and projection to control query results',
        '💡 Input Override: You can provide query parameters in the input text field as JSON to override settings',
        '💡 Error Handling: Check node output for detailed error messages if queries fail',
        '💡 Performance: Use indexes on frequently queried fields for better performance',
        '💡 Workflow Example: MongoDB Query (find) → Text Generation (process data) → MongoDB Query (update)',
        '💡 Workflow Example: File Upload → MongoDB Query (insert) → Notification (notify on success)',
        '💡 Workflow Example: MongoDB Query (aggregate) → Display Text (show analytics)',
      ],
    },
    'postgresql-query': {
      description: 'Run SQL securely against PostgreSQL databases. Supports reads, writes, parameterized queries, metadata exploration (databases, schemas, tables, columns), AI-assisted SQL generation, and safe connection management.',
      useCases: [
        'Running analytical queries on operational data',
        'Automating inserts/updates/deletes inside workflows',
        'Building dashboards with SELECT statements',
        'Exploring schemas and documenting table structures',
        'Executing maintenance scripts or reporting jobs',
        'Joining PostgreSQL results with AI nodes or downstream services',
        'Migrating data between systems',
      ],
      examples: [
        {
          input: 'SQL: SELECT id, email FROM public.users WHERE status = $1 ORDER BY created_at DESC LIMIT 20; Params: ["active"]',
          output: 'Table + JSON containing rows, columns, and rowCount',
          description: 'Fetch latest active users with parameterized SQL',
        },
        {
          input: 'SQL: INSERT INTO public.orders (id, total, status) VALUES ($1, $2, $3) RETURNING *; Params: [\'ord_123\', 199.99, \'pending\']',
          output: 'JSON object with inserted row',
          description: 'Insert a new order and return generated row',
        },
        {
          input: 'SQL: UPDATE public.orders SET status = $1 WHERE id = $2 RETURNING *; Params: ["shipped", "ord_123"]',
          output: 'JSON showing updated row',
          description: 'Update order status safely using parameters',
        },
        {
          input: 'SQL: SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1; Params: ["users"]',
          output: 'Column metadata for documentation',
          description: 'Document schema metadata directly in the workflow',
        },
      ],
      tips: [
        '💡 Always prefer parameterized queries (use $1, $2...) to prevent SQL injection',
      ],
    },
    'device-battery': {
      description: 'The Device Battery Monitor node reads battery level and charging status from multiple sources: web browser (using Battery API), Android devices (via ADB), and system (laptop/desktop). Perfect for monitoring device power status, creating battery-aware workflows, and building power management applications.',
      useCases: [
        'Monitor browser battery level for web applications',
        'Check Android device battery status via ADB',
        'Monitor laptop/desktop battery level',
        'Create battery-aware workflows that adapt based on power level',
        'Build power management applications',
        'Track battery health and charging status',
        'Create alerts when battery is low',
        'Monitor multiple devices simultaneously',
        'Integrate battery data with other workflow nodes',
        'Build device monitoring dashboards',
      ],
      examples: [
        {
          input: 'Monitor browser battery',
          output: 'JSON: {level: 85, charging: false, chargingTime: undefined, dischargingTime: 7200, deviceType: "browser", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get battery information from the web browser using Battery API',
        },
        {
          input: 'Check Android device battery',
          output: 'JSON: {level: 75, charging: true, voltage: 4.2, temperature: 32.5, health: "good", technology: "Li-ion", deviceType: "android", deviceId: "emulator-5554"}',
          description: 'Get detailed battery information from Android device via ADB',
        },
        {
          input: 'Monitor system battery',
          output: 'JSON: {level: 60, charging: false, voltage: 12.5, deviceType: "system", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get battery information from laptop/desktop system',
        },
        {
          input: 'Monitor all devices',
          output: 'JSON Array: [browser battery info, system battery info, android battery info]',
          description: 'Get battery information from all available devices simultaneously',
        },
      ],
      tips: [
        '💡 Browser Battery: Uses the Battery API (navigator.getBattery()) - available in modern browsers',
        '💡 Android Devices: Requires ADB (Android Debug Bridge) to be installed and device connected via USB with USB debugging enabled',
        '💡 System Battery: Works on Windows, macOS, and Linux systems with battery (laptops, tablets)',
        '💡 Device Selection: You can monitor one or multiple device types at once',
        '💡 ADB Setup: Install ADB from Android SDK Platform Tools and ensure it\'s in your system PATH',
        '💡 Android Connection: Enable USB debugging on your Android device (Settings → Developer Options)',
        '💡 Multiple Devices: When monitoring "all", you\'ll get battery info from browser and system by default',
        '💡 Output Format: Returns JSON array with battery information from each selected device',
        '💡 Real-time Data: Battery information is fetched in real-time when the node runs',
        '💡 Workflow Example: Battery Monitor → Conditional (if level < 20) → Notification (low battery alert)',
        '💡 Workflow Example: Battery Monitor → Display Text (show battery status)',
        '💡 Workflow Example: Battery Monitor → HTTP Request (send battery data to server)',
        '💡 AI Configuration: Use AI Configuration Generator to describe what battery info you need',
      ],
    },
    'network-status': {
      description: 'The Network Status Monitor node tracks network connectivity and connection information from both browser (using Network Information API) and system-level (OS network monitoring). It provides online/offline status, connection type (Wi-Fi/Ethernet/Cellular), bandwidth estimates, latency, IP address, MAC address, and network interface details. Perfect for monitoring network health, detecting connection changes, and building network-aware applications.',
      useCases: [
        'Monitor online/offline status for web applications',
        'Detect network connection type (Wi-Fi, Ethernet, Cellular)',
        'Get IP address and MAC address information',
        'Monitor network bandwidth and latency',
        'Build network-aware workflows that adapt based on connection quality',
        'Create alerts when network connection changes',
        'Track network interface information',
        'Monitor data saver mode status',
      ],
      examples: [
        {
          input: 'Check browser network status',
          output: 'JSON: {online: true, connectionType: "wifi", effectiveType: "4g", downlink: 10, rtt: 50, deviceType: "browser", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get network information from browser using Network Information API',
        },
        {
          input: 'Get system IP address',
          output: 'JSON: {online: true, connectionType: "ethernet", ipAddress: "192.168.1.100", macAddress: "00:11:22:33:44:55", interfaceName: "Ethernet", deviceType: "system", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get detailed network information from system including IP and MAC address',
        },
        {
          input: 'Monitor all network sources',
          output: 'JSON Array: [browser network info, system network info]',
          description: 'Get network information from both browser and system simultaneously',
        },
      ],
      tips: [
        '💡 Browser Network API: Uses the Network Information API (navigator.connection) - available in modern browsers',
        '💡 System Network: Works on Windows (PowerShell/WMIC), macOS (networksetup/ifconfig), and Linux (ip/ifconfig)',
        '💡 Fallback: If browser Network Information API is not available, the system automatically uses system-level monitoring',
        '💡 Connection Types: Detects Wi-Fi, Ethernet, and Cellular connections',
        '💡 IP Address: Shows the active network interface IP address',
        '💡 MAC Address: Provides the physical network adapter MAC address',
        '💡 Bandwidth: Browser API provides estimated downlink speed in Mbps',
        '💡 Latency: Browser API provides round-trip time (RTT) in milliseconds',
        '💡 Workflow Example: Network Monitor → Conditional (if offline) → Notification (connection lost)',
        '💡 Workflow Example: Network Monitor → Display Text (show IP address)',
        '💡 Workflow Example: Network Monitor → HTTP Request (send network status to server)',
        '💡 AI Configuration: Use AI Configuration Generator to describe what network info you need',
      ],
    },
    'gyroscope-reader': {
      description: 'The Gyroscope Reader node monitors device angular velocity and rotation using gyroscope sensors. Optimized for mobile devices with support for DeviceOrientationEvent (widely supported) and modern Gyroscope API (more accurate). Provides real-time rotation data (alpha, beta, gamma) and angular velocity (x, y, z). Perfect for motion detection, orientation tracking, mobile gaming, and gesture recognition applications.',
      useCases: [
        'Monitor device rotation and orientation on mobile devices',
        'Track angular velocity for motion-based applications',
        'Detect device tilt and rotation for gaming',
        'Build gesture recognition workflows',
        'Create motion-controlled interfaces',
        'Monitor device orientation changes',
        'Track device movement patterns',
        'Build augmented reality applications',
      ],
      examples: [
        {
          input: 'Monitor device rotation',
          output: 'JSON: {alpha: 45.5, beta: -12.3, gamma: 8.7, deviceType: "browser", available: true, timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get rotation angles (alpha, beta, gamma) from device orientation',
        },
        {
          input: 'Track angular velocity',
          output: 'JSON: {x: 0.1234, y: -0.0567, z: 0.0890, deviceType: "browser", available: true, timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get angular velocity in rad/s from modern Gyroscope API',
        },
        {
          input: 'Monitor all gyroscope data',
          output: 'JSON: {alpha: 45.5, beta: -12.3, gamma: 8.7, x: 0.1234, y: -0.0567, z: 0.0890, deviceType: "browser", available: true}',
          description: 'Get both rotation angles and angular velocity simultaneously',
        },
      ],
      tips: [
        '💡 Mobile Optimization: Works best on mobile devices with built-in gyroscope sensors',
        '💡 Browser APIs: Uses DeviceOrientationEvent (widely supported) and Gyroscope API (modern, more accurate)',
        '💡 Permissions: iOS 13+ requires permission grant for DeviceOrientationEvent',
        '💡 Rotation Angles: Alpha (0-360°), Beta (-180 to 180°), Gamma (-90 to 90°)',
        '💡 Angular Velocity: X, Y, Z axes in radians per second (rad/s)',
        '💡 Real-time Updates: Data updates every 2 seconds automatically when node is in playground',
        '💡 Mobile Devices: Gyroscope sensors are standard on modern smartphones and tablets',
        '💡 Desktop: Limited support - may require user interaction to grant permissions',
        '💡 Workflow Example: Gyroscope Reader → Conditional (if beta > 45) → Notification (device tilted)',
        '💡 Workflow Example: Gyroscope Reader → Display Text (show rotation angles)',
        '💡 Workflow Example: Gyroscope Reader → HTTP Request (send motion data to server)',
        '💡 AI Configuration: Use AI Configuration Generator to describe what gyroscope data you need',
      ],
    },
    'accelerometer-reader': {
      description: 'The Accelerometer Reader node monitors device acceleration data along X, Y, and Z axes using accelerometer sensors. Optimized for mobile devices with support for DeviceMotionEvent (widely supported) and modern Accelerometer API (more accurate). Provides real-time acceleration data in m/s². Perfect for motion detection, shake detection, tilt sensing, activity recognition, and gesture-based applications.',
      useCases: [
        'Monitor device acceleration on mobile devices',
        'Detect shake gestures for user interactions',
        'Track device movement and orientation changes',
        'Build motion-controlled interfaces',
        'Detect device tilt and orientation',
        'Monitor activity patterns and movement',
        'Build fitness and activity tracking applications',
        'Create gesture recognition workflows',
      ],
      examples: [
        {
          input: 'Monitor device acceleration',
          output: 'JSON: {x: 0.12, y: -0.45, z: 9.81, deviceType: "browser", available: true, timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get acceleration values along X, Y, Z axes in m/s² from device accelerometer',
        },
        {
          input: 'Detect shake',
          output: 'JSON: {x: 2.5, y: -3.1, z: 1.8, deviceType: "browser", available: true}',
          description: 'Detect shake gestures by monitoring acceleration spikes above threshold',
        },
        {
          input: 'Track movement',
          output: 'JSON: {x: 0.05, y: 0.12, z: 9.78, deviceType: "browser", available: true}',
          description: 'Track continuous movement patterns and device orientation',
        },
      ],
      tips: [
        '💡 Mobile Optimization: Works best on mobile devices with built-in accelerometer sensors',
        '💡 Browser APIs: Uses DeviceMotionEvent (widely supported) and Accelerometer API (modern, more accurate)',
        '💡 Permissions: iOS 13+ requires permission grant for DeviceMotionEvent',
        '💡 Acceleration Units: Values are in meters per second squared (m/s²)',
        '💡 Gravity: Z-axis typically shows ~9.81 m/s² when device is stationary (gravity)',
        '💡 Real-time Updates: Data updates every 2 seconds automatically when node is in playground',
        '💡 Mobile Devices: Accelerometer sensors are standard on modern smartphones and tablets',
        '💡 Desktop: Limited support - may require user interaction to grant permissions',
        '💡 Workflow Example: Accelerometer Reader → Conditional (if |x| > 2) → Notification (shake detected)',
        '💡 Workflow Example: Accelerometer Reader → Display Text (show acceleration values)',
        '💡 Workflow Example: Accelerometer Reader → HTTP Request (send motion data to server)',
        '💡 AI Configuration: Use AI Configuration Generator to describe what accelerometer data you need',
      ],
    },
    'compass-reader': {
      description: 'The Compass Reader node monitors device heading and orientation using compass sensors. Optimized for mobile devices with support for DeviceOrientationEvent (widely supported) and modern Magnetometer API (more accurate). Provides real-time compass heading (0-360°), magnetic field data, and orientation information. Perfect for navigation, direction finding, orientation-based applications, and augmented reality.',
      useCases: [
        'Monitor device heading and direction on mobile devices',
        'Build navigation and wayfinding applications',
        'Detect device orientation and direction changes',
        'Create compass-based user interfaces',
        'Track device rotation relative to magnetic north',
        'Build augmented reality applications',
        'Create direction-finding workflows',
        'Monitor magnetic field strength and direction',
      ],
      examples: [
        {
          input: 'Monitor device heading',
          output: 'JSON: {heading: 45.5, alpha: 45.5, deviceType: "browser", available: true, timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get compass heading in degrees (0-360°) from device orientation',
        },
        {
          input: 'Get magnetic field data',
          output: 'JSON: {x: 12.5, y: -8.3, z: 45.2, deviceType: "browser", available: true}',
          description: 'Get magnetic field components in microtesla (µT) from Magnetometer API',
        },
        {
          input: 'Track compass direction',
          output: 'JSON: {heading: 180.0, magneticHeading: 180.0, deviceType: "browser", available: true}',
          description: 'Track continuous compass direction and orientation',
        },
      ],
      tips: [
        '💡 Mobile Optimization: Works best on mobile devices with built-in compass sensors',
        '💡 Browser APIs: Uses DeviceOrientationEvent (widely supported) and Magnetometer API (modern, more accurate)',
        '💡 Permissions: iOS 13+ requires permission grant for DeviceOrientationEvent',
        '💡 Heading: Values are in degrees (0-360°), where 0° is North, 90° is East, 180° is South, 270° is West',
        '💡 Magnetic Field: Values are in microtesla (µT) when using Magnetometer API',
        '💡 Real-time Updates: Data updates every 2 seconds automatically when node is in playground',
        '💡 Mobile Devices: Compass sensors are standard on modern smartphones and tablets',
        '💡 Desktop: Limited support - may require user interaction to grant permissions',
        '💡 Workflow Example: Compass Reader → Conditional (if heading > 90 && heading < 270) → Notification (facing south)',
        '💡 Workflow Example: Compass Reader → Display Text (show current heading)',
        '💡 Workflow Example: Compass Reader → HTTP Request (send direction data to server)',
        '💡 AI Configuration: Use AI Configuration Generator to describe what compass data you need',
      ],
    },
    'geolocation-tracker': {
      description: 'The Geolocation Tracker node monitors device location using GPS and geolocation sensors. Optimized for mobile devices with support for browser Geolocation API. Provides real-time latitude, longitude, altitude, accuracy, heading, and speed. Perfect for location tracking, navigation, mapping, location-based services, and GPS applications.',
      useCases: [
        'Track device location and GPS coordinates on mobile devices',
        'Build navigation and mapping applications',
        'Monitor device movement and travel patterns',
        'Create location-based workflows and services',
        'Track device position changes in real-time',
        'Build fitness and activity tracking applications',
        'Create geofencing and location-aware applications',
        'Monitor device speed and heading during travel',
      ],
      examples: [
        {
          input: 'Get current location',
          output: 'JSON: {latitude: 37.7749, longitude: -122.4194, accuracy: 10.5, deviceType: "browser", available: true, timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Get current GPS coordinates (latitude, longitude) with accuracy',
        },
        {
          input: 'Track location with altitude',
          output: 'JSON: {latitude: 37.7749, longitude: -122.4194, altitude: 15.2, accuracy: 10.5, deviceType: "browser", available: true}',
          description: 'Get location including altitude above sea level',
        },
        {
          input: 'Monitor movement',
          output: 'JSON: {latitude: 37.7749, longitude: -122.4194, heading: 45.0, speed: 5.2, deviceType: "browser", available: true}',
          description: 'Track location with heading (direction) and speed',
        },
      ],
      tips: [
        '💡 Mobile Optimization: Works best on mobile devices with GPS capability',
        '💡 Browser API: Uses standard Geolocation API (navigator.geolocation)',
        '💡 Permissions: Location permissions are required and must be granted by user',
        '💡 GPS Accuracy: Mobile devices with GPS provide high accuracy (5-10 meters), desktop uses IP-based location (less accurate)',
        '💡 Coordinates: Latitude and longitude in decimal degrees (e.g., 37.7749, -122.4194)',
        '💡 Real-time Updates: Data updates every 5 seconds automatically when node is in playground (optimized for battery)',
        '💡 Mobile Devices: GPS sensors provide accurate location data on smartphones and tablets',
        '💡 Desktop: Uses IP-based geolocation (less accurate, typically city-level)',
        '💡 HTTPS Required: Geolocation API requires HTTPS connection (except localhost)',
        '💡 Workflow Example: Geolocation Tracker → Conditional (if latitude > 40) → Notification (entered new region)',
        '💡 Workflow Example: Geolocation Tracker → Display Text (show current coordinates)',
        '💡 Workflow Example: Geolocation Tracker → HTTP Request (send location to server)',
        '💡 AI Configuration: Use AI Configuration Generator to describe what location data you need',
      ],
    },
    'qr-code-scanner': {
      description: 'The QR Code Scanner node scans QR codes through the device camera or from uploaded images. Automatically processes dropped images without requiring extra buttons. Perfect for quick QR code scanning, URL detection, contact information extraction, WiFi credentials, and automated data entry.',
      useCases: [
        'Scan QR codes from device camera in real-time',
        'Scan QR codes from uploaded image files',
        'Extract URLs, contact information, or WiFi credentials from QR codes',
        'Automate data entry by scanning QR codes',
        'Process QR codes from screenshots or photos',
        'Build QR code-based authentication or access control',
        'Create workflows that respond to QR code data',
        'Extract information from product QR codes',
      ],
      examples: [
        {
          input: 'Camera scanning',
          output: 'JSON: {data: "https://example.com", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Scan QR code using device camera - automatically detects and extracts data',
        },
        {
          input: 'Upload image with QR code',
          output: 'JSON: {data: "WIFI:T:WPA;S:MyNetwork;P:password123;;", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Upload an image file containing a QR code - automatically scanned on drop',
        },
        {
          input: 'Drop image file',
          output: 'JSON: {data: "BEGIN:VCARD\nVERSION:3.0\nFN:John Doe\nEND:VCARD", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Drop an image file on the node - automatically processes without extra buttons',
        },
      ],
      tips: [
        '💡 Automatic Processing: Images are automatically scanned when dropped - no extra buttons needed',
        '💡 Camera Mode: Uses device camera for real-time QR code scanning (mobile-optimized)',
        '💡 Upload Mode: Upload image files and they are automatically processed',
        '💡 File Support: Supports PNG, JPG, GIF, WebP, and other common image formats',
        '💡 Real-time Scanning: Camera mode continuously scans for QR codes',
        '💡 Mobile Devices: Works best on mobile devices with cameras',
        '💡 Permissions: Camera access requires user permission',
        '💡 HTTPS Required: Camera access requires HTTPS connection (except localhost)',
        '💡 Workflow Example: QR Code Scanner → Conditional (if data starts with "http") → HTTP Request (open URL)',
        '💡 Workflow Example: QR Code Scanner → Display Text (show scanned data)',
        '💡 Workflow Example: QR Code Scanner → JSON Parser (parse QR code data)',
        '💡 QR Code Types: Supports URLs, WiFi credentials, contact cards (vCard), plain text, and more',
      ],
    },
    'barcode-scanner': {
      description: 'The Barcode Scanner node scans barcodes through the device camera or from uploaded images. Automatically processes dropped images without requiring extra buttons. Supports multiple barcode formats including EAN-13, CODE-128, UPC-A, CODE-39, ITF, CODABAR, RSS-14, and more. Perfect for product identification, inventory management, automated data entry, and retail applications.',
      useCases: [
        'Scan product barcodes from device camera in real-time',
        'Scan barcodes from uploaded image files',
        'Extract product codes, serial numbers, or identifiers from barcodes',
        'Automate inventory management by scanning barcodes',
        'Process barcodes from product photos or screenshots',
        'Build barcode-based product lookup systems',
        'Create workflows that respond to barcode data',
        'Extract information from product packaging barcodes',
      ],
      examples: [
        {
          input: 'Camera scanning',
          output: 'JSON: {data: "1234567890123", format: "EAN_13", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Scan barcode using device camera - automatically detects and extracts data with format information',
        },
        {
          input: 'Upload image with barcode',
          output: 'JSON: {data: "123456789012", format: "UPC_A", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Upload an image file containing a barcode - automatically scanned on drop',
        },
        {
          input: 'Drop image file',
          output: 'JSON: {data: "ABC123XYZ", format: "CODE_128", timestamp: "2024-01-01T12:00:00Z"}',
          description: 'Drop an image file on the node - automatically processes without extra buttons',
        },
      ],
      tips: [
        '💡 Automatic Processing: Images are automatically scanned when dropped - no extra buttons needed',
        '💡 Camera Mode: Uses device camera for real-time barcode scanning (mobile-optimized)',
        '💡 Upload Mode: Upload image files and they are automatically processed',
        '💡 File Support: Supports PNG, JPG, GIF, WebP, and other common image formats',
        '💡 Real-time Scanning: Camera mode continuously scans for barcodes',
        '💡 Barcode Formats: Supports EAN-13, CODE-128, UPC-A, CODE-39, ITF, CODABAR, RSS-14, RSS-EXPANDED, and more',
        '💡 Mobile Devices: Works best on mobile devices with cameras',
        '💡 Permissions: Camera access requires user permission',
        '💡 HTTPS Required: Camera access requires HTTPS connection (except localhost)',
        '💡 Workflow Example: Barcode Scanner → HTTP Request (lookup product by barcode)',
        '💡 Workflow Example: Barcode Scanner → Display Text (show barcode data)',
        '💡 Workflow Example: Barcode Scanner → Conditional (if format === "EAN_13") → Database Query (find product)',
        '💡 Barcode Types: Supports product codes (EAN-13, UPC-A), alphanumeric codes (CODE-128, CODE-39), and more',
      ],
    },
    'qr-code-generator': {
      description: 'The QR Code Generator node generates QR codes from text, URLs, contact information, WiFi credentials, or any other data. Supports customizable size, error correction levels, colors, and output formats (PNG, SVG, UTF-8). Perfect for creating QR codes for URLs, contact cards (vCard), WiFi networks, plain text, and more. The generated QR code is output as an image file that can be used in workflows or downloaded.',
      useCases: [
        'Generate QR codes for URLs and web links',
        'Create QR codes for contact cards (vCard format)',
        'Generate WiFi network QR codes for easy connection',
        'Create QR codes for plain text messages',
        'Generate QR codes for product information or serial numbers',
        'Create QR codes for event tickets or access codes',
        'Generate QR codes for payment information',
        'Create QR codes for location coordinates (geo: URLs)',
      ],
      examples: [
        {
          input: 'https://example.com',
          output: 'Image: PNG QR code image file',
          description: 'Generate QR code for a URL - outputs PNG image file that can be scanned to open the URL',
        },
        {
          input: 'BEGIN:VCARD\nVERSION:3.0\nFN:John Doe\nTEL:+1234567890\nEND:VCARD',
          output: 'Image: PNG QR code image file',
          description: 'Generate QR code for contact card (vCard) - outputs QR code that can be scanned to add contact',
        },
        {
          input: 'WIFI:T:WPA;S:MyNetwork;P:mypassword;;',
          output: 'Image: PNG QR code image file',
          description: 'Generate QR code for WiFi network - outputs QR code that can be scanned to connect to WiFi',
        },
        {
          input: 'Hello, World!',
          output: 'Image: PNG QR code image file',
          description: 'Generate QR code for plain text - outputs QR code containing the text message',
        },
      ],
      tips: [
        '💡 Real-time Preview: QR code preview updates automatically as you type or change settings',
        '💡 Customizable Size: Adjust QR code size from 100 to 1000 pixels',
        '💡 Error Correction: Choose error correction level (L/M/Q/H) - higher levels allow more damage recovery',
        '💡 Custom Colors: Set custom dark and light colors for branded QR codes',
        '💡 Multiple Formats: Output as PNG (image), SVG (vector), or UTF-8 (text)',
        '💡 Margin Control: Adjust margin (quiet zone) around QR code for better scanning',
        '💡 URL Format: URLs are automatically detected and formatted correctly',
        '💡 vCard Support: Generate QR codes for contact cards using vCard format',
        '💡 WiFi Format: Use WIFI:T:WPA;S:NetworkName;P:Password;; format for WiFi QR codes',
        '💡 Workflow Example: Text Input → QR Code Generator → File Writer (save QR code)',
        '💡 Workflow Example: HTTP Request → QR Code Generator → Display Text (show QR code)',
        '💡 Workflow Example: Template → QR Code Generator → Image Resize (customize QR code)',
        '💡 Error Correction: Use H (High) for QR codes that may be damaged or partially obscured',
        '💡 Size Guidelines: 200-300px is good for web, 500-1000px for print materials',
      ],
    },
    'geocoding': {
      description: 'The Geocoding node converts addresses to latitude/longitude coordinates (forward geocoding) or coordinates to formatted addresses (reverse geocoding). Supports multiple providers including OpenStreetMap Nominatim (free), Google Geocoding API, and Mapbox Geocoding API. Provides detailed address information including city, state, country, postal code, and more. Perfect for location-based applications, address validation, coordinate conversion, and geographic data processing.',
      useCases: [
        'Convert street addresses to GPS coordinates',
        'Convert GPS coordinates to formatted addresses',
        'Validate and normalize addresses',
        'Find locations by name or address',
        'Get detailed address information from coordinates',
        'Geocode multiple addresses in batch',
        'Filter geocoding results by country',
        'Get addresses in specific languages',
      ],
      examples: [
        {
          input: '1600 Amphitheatre Parkway, Mountain View, CA',
          output: 'Coordinates: 37.422408, -122.085609\nAddress: 1600 Amphitheatre Parkway, Mountain View, CA 94043, United States\nType: premise',
          description: 'Forward geocoding - converts address to coordinates with detailed address information',
        },
        {
          input: '37.422408, -122.085609',
          output: '1600 Amphitheatre Parkway, Mountain View, CA 94043, United States\nCoordinates: 37.422408, -122.085609\nAddress: 1600 Amphitheatre Parkway, Mountain View, CA 94043, United States\nType: premise',
          description: 'Reverse geocoding - converts coordinates to formatted address',
        },
        {
          input: 'Lat: 40.7128, Lng: -74.0060',
          output: 'New York, NY 10004, United States\nCoordinates: 40.7128, -74.0060\nAddress: New York, NY 10004, United States\nType: city',
          description: 'Reverse geocoding from Geolocation Tracker format - converts coordinates to address',
        },
        {
          input: 'Eiffel Tower',
          output: 'Champ de Mars, 5 Avenue Anatole France, 75007 Paris, France\nCoordinates: 48.8584, 2.2945\nAddress: Champ de Mars, 5 Avenue Anatole France, 75007 Paris, France\nType: tourism',
          description: 'Forward geocoding by landmark name - finds coordinates for famous locations',
        },
      ],
      tips: [
        '💡 Auto-detect Mode: Use "auto" mode to automatically detect if input is an address or coordinates based on the format.',
        '💡 Forward Geocoding: Convert addresses, place names, or landmarks to coordinates. Perfect for finding GPS locations.',
        '💡 Reverse Geocoding: Convert coordinates (lat, lng) to formatted addresses. Great for displaying user-friendly locations.',
        '💡 Free Provider: OpenStreetMap Nominatim is free and works great for most use cases. No API key required!',
        '💡 Rate Limits: Nominatim is rate-limited to 1 request per second. For higher limits, use Google or Mapbox with API keys.',
        '💡 Multiple Results: Set "Max Results" to get multiple matches for ambiguous addresses (e.g., "Springfield" returns multiple cities).',
        '💡 Country Filtering: Use country code (e.g., "US", "IN", "GB") to restrict results to a specific country.',
        '💡 Language Support: Set language code (e.g., "en", "fr", "es") to get results in your preferred language.',
        '💡 Input Formats: Accepts addresses as text, coordinates as "lat, lng", or Geolocation Tracker format "Lat: X, Lng: Y".',
        '💡 Detailed Results: Output includes formatted address, coordinates, address components (city, state, country, postal code), place type, and bounding box.',
        '💡 Workflow Example: Geolocation Tracker → Geocoding (reverse) → Display Text (show address)',
        '💡 Workflow Example: Text Input (address) → Geocoding (forward) → Map Renderer (show on map)',
        '💡 Workflow Example: Database Query (addresses) → Geocoding (forward) → Map Renderer (visualize locations)',
        '💡 Provider Comparison: Nominatim (free, 1 req/sec), Google (paid, high accuracy), Mapbox (paid, good balance).',
        '💡 API Keys: Google and Mapbox require API keys from their developer consoles. Store them securely in settings.',
        '💡 Batch Processing: Process multiple addresses by connecting a loop node that iterates over an array of addresses.',
        '💡 Error Handling: If no results found, try a different provider, check spelling, or use a more specific address.',
        '💡 Coordinate Formats: Supports decimal degrees (40.7128, -74.0060), "Lat: X, Lng: Y" format, and JSON coordinates.',
      ],
    },
    'random-data-generator': {
      description: 'The Random Data Generator node generates mock data for testing and development purposes. Supports multiple data types including names, emails, numbers, GUIDs/UUIDs, phone numbers, addresses, dates, colors, URLs, passwords, lorem ipsum text, and JSON objects. Features include customizable counts, formats, locales (English, French, Spanish, German), ranges for numbers, and length options for passwords and lorem text. Perfect for creating test data, populating databases, generating sample content, and testing applications.',
      useCases: [
        'Generate test data for database seeding',
        'Create mock user profiles with names and emails',
        'Generate sample phone numbers and addresses',
        'Create test passwords for security testing',
        'Generate GUIDs/UUIDs for unique identifiers',
        'Create lorem ipsum text for content placeholders',
        'Generate random numbers within specific ranges',
        'Create sample JSON objects for API testing',
        'Generate test URLs and colors for UI testing',
        'Create date values for time-based testing',
      ],
      examples: [
        {
          input: '',
          output: 'John Smith',
          description: 'Generate a random name - outputs a full name (first + last)',
        },
        {
          input: '',
          output: 'john.smith123@example.com',
          description: 'Generate a random email - outputs a valid email address format',
        },
        {
          input: '',
          output: '42',
          description: 'Generate a random number - outputs a number between min and max (default: 0-100)',
        },
        {
          input: '',
          output: '550e8400-e29b-41d4-a716-446655440000',
          description: 'Generate a GUID/UUID - outputs a standard UUID v4 format',
        },
        {
          input: '',
          output: 'lorem ipsum dolor sit amet consectetur adipiscing elit',
          description: 'Generate lorem text - outputs lorem ipsum words, sentences, or paragraphs',
        },
        {
          input: '',
          output: JSON.stringify({ id: '...', name: '...', email: '...', age: 25 }, null, 2),
          description: 'Generate JSON object - outputs a structured JSON object with multiple fields',
        },
      ],
      tips: [
        '💡 Multiple Data Types: Choose from 12 different data types including names, emails, numbers, GUIDs, phone numbers, addresses, dates, colors, URLs, passwords, lorem text, and JSON objects.',
        '💡 Batch Generation: Set count to generate multiple items at once. For example, generate 100 names or 50 emails in one go.',
        '💡 Locale Support: Names, phone numbers, and addresses support multiple locales (English, French, Spanish, German) for international testing.',
        '💡 Number Ranges: Set min and max values for number generation to control the range of generated numbers.',
        '💡 Password Options: Configure password length (1-128) and choose whether to include special characters for security testing.',
        '💡 Lorem Text Types: Choose between words, sentences, or paragraphs for lorem ipsum text generation.',
        '💡 Format Options: Dates support ISO 8601, timestamp, or locale formats. Colors support hex, RGB, or named color formats.',
        '💡 Name Formats: Generate full names, first names only, or last names only based on format selection.',
        '💡 JSON Objects: Generate structured JSON objects with realistic data including IDs, names, emails, ages, phone numbers, addresses, and timestamps.',
        '💡 No Input Required: This node generates data independently without requiring input from parent nodes.',
        '💡 Workflow Example: Random Data Generator (names) → Display Text (show generated names)',
        '💡 Workflow Example: Random Data Generator (emails) → HTTP Request (test email validation API)',
        '💡 Workflow Example: Random Data Generator (JSON) → Database Query (insert test records)',
        '💡 Workflow Example: Random Data Generator (passwords) → Password Hash (test password hashing)',
        '💡 Testing Use Cases: Perfect for unit testing, integration testing, database seeding, API testing, and UI mockups.',
        '💡 Count Limits: Maximum count is 1000 items. For lorem text, count controls the number of words/sentences/paragraphs.',
        '💡 Realistic Data: Generated data follows realistic patterns (e.g., valid email formats, proper phone number formats, realistic addresses).',
        '💡 Locale-Specific: Names, phone numbers, and addresses are locale-aware, generating data appropriate for the selected language/region.',
      ],
    },
    'uuid-generator': {
      description: 'The UUID Generator node creates universally unique identifiers (UUIDs) following RFC 4122 standards. Supports UUID v1 (time-based) and v4 (random) versions with collision-safe guarantees. Features include batch generation (up to 1000 UUIDs), multiple output formats (standard lowercase, uppercase, no-hyphens), and UUID validation. Perfect for creating unique identifiers, database primary keys, session IDs, distributed system identifiers, and any scenario requiring globally unique values.',
      useCases: [
        'Generate unique identifiers for database records',
        'Create session IDs and authentication tokens',
        'Generate unique keys for distributed systems',
        'Create unique identifiers for API requests',
        'Generate transaction IDs and tracking numbers',
        'Create unique identifiers for file uploads',
        'Generate unique identifiers for workflow instances',
        'Create unique identifiers for cache keys',
        'Generate unique identifiers for event tracking',
        'Create unique identifiers for message queues',
      ],
      examples: [
        {
          input: '',
          output: '550e8400-e29b-41d4-a716-446655440000',
          description: 'Generate a single UUID v4 - outputs a standard format UUID (lowercase with hyphens)',
        },
        {
          input: '',
          output: '550E8400-E29B-41D4-A716-446655440000',
          description: 'Generate UUID in uppercase format - outputs uppercase UUID with hyphens',
        },
        {
          input: '',
          output: '550e8400e29b41d4a716446655440000',
          description: 'Generate UUID without hyphens - outputs 32 hex characters without separators',
        },
        {
          input: '',
          output: '550e8400-e29b-41d4-a716-446655440000\n6ba7b810-9dad-11d1-80b4-00c04fd430c8\n6ba7b811-9dad-11d1-80b4-00c04fd430c8',
          description: 'Generate multiple UUIDs - outputs multiple UUIDs (one per line)',
        },
        {
          input: '',
          output: '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
          description: 'Generate UUID v1 (time-based) - outputs a time-based UUID that includes timestamp information',
        },
      ],
      tips: [
        '💡 UUID v4 (Random): Recommended for most use cases. Uses cryptographically secure random numbers. No predictable patterns, perfect for security-sensitive applications.',
        '💡 UUID v1 (Time-based): Includes timestamp and MAC address information. Sortable by creation time, useful for distributed systems where time ordering matters.',
        '💡 Batch Generation: Generate up to 1000 UUIDs at once. Perfect for bulk operations, database seeding, or testing scenarios.',
        '💡 Format Options: Choose between standard (lowercase with hyphens), uppercase (with hyphens), or no-hyphens (32 hex characters) formats.',
        '💡 Collision Safety: Both v1 and v4 UUIDs are designed to be collision-safe. The probability of generating duplicate UUIDs is astronomically low.',
        '💡 RFC 4122 Compliant: All generated UUIDs follow the RFC 4122 standard, ensuring compatibility with systems expecting standard UUID formats.',
        '💡 No Input Required: This node generates UUIDs independently without requiring input from parent nodes.',
        '💡 Database Primary Keys: UUIDs are perfect for distributed database systems where auto-incrementing IDs would cause conflicts.',
        '💡 Session Management: Use UUIDs for session IDs, authentication tokens, and user tracking identifiers.',
        '💡 Workflow Example: UUID Generator → Display Text (show generated UUID)',
        '💡 Workflow Example: UUID Generator (multiple) → Database Query (insert records with UUIDs)',
        '💡 Workflow Example: UUID Generator → HTTP Request (use UUID as request ID)',
        '💡 Workflow Example: UUID Generator → File Writer (use UUID as filename)',
        '💡 Version Selection: Use v4 for most cases (random, secure). Use v1 when you need time-based ordering or timestamp information.',
        '💡 Format Selection: Standard format is most compatible. Uppercase for display purposes. No-hyphens for compact storage or URLs.',
        '💡 Validation: The node can validate UUID formats to ensure they conform to RFC 4122 standards.',
        '💡 Performance: UUID generation is fast and efficient, suitable for high-throughput applications.',
        '💡 Distributed Systems: UUIDs are ideal for distributed systems where centralized ID generation is not feasible.',
      ],
    },
    'fuzzy-search': {
      description: 'The Fuzzy Search node performs approximate string matching using multiple algorithms (Levenshtein, Jaro-Winkler, Damerau-Levenshtein, Jaccard, Cosine, Hamming). Supports various input sources (text, files, JSON arrays), multiple search modes (fuzzy, exact, substring, starts-with, ends-with), configurable similarity thresholds, case sensitivity, result highlighting, and detailed scoring. Perfect for implementing search functionality, data deduplication, typo tolerance, approximate matching, and finding similar strings in large datasets.',
      useCases: [
        'Implement search functionality with typo tolerance',
        'Find similar strings in datasets',
        'Data deduplication and record matching',
        'Search in large text documents',
        'Find approximate matches in databases',
        'Implement autocomplete with fuzzy matching',
        'Search through logs and error messages',
        'Find similar product names or descriptions',
        'Match user input to known values with typos',
        'Search through JSON arrays and objects',
      ],
      examples: [
        {
          input: 'query: john\ncontent: John Smith, Jane Doe, Johnny Appleseed, Johnathan',
          output: 'Found 3 match(es) for "john":\n1. Score: 100.00% - John Smith\n2. Score: 66.67% - Johnny Appleseed\n3. Score: 50.00% - Johnathan',
          description: 'Fuzzy search for "john" in a list of names - finds exact and approximate matches with scores',
        },
        {
          input: JSON.stringify({ query: 'apple', content: ['apple', 'apples', 'aple', 'orange', 'banana'] }, null, 2),
          output: 'Found 3 match(es) for "apple":\n1. Score: 100.00% - apple\n2. Score: 83.33% - apples\n3. Score: 80.00% - aple',
          description: 'Fuzzy search in JSON array - finds exact match and typos with similarity scores',
        },
        {
          input: 'query: search term\ncontent: This is a long text document with multiple sentences. The search term appears here. Another sentence.',
          output: 'Found 1 match(es) for "search term":\n1. Score: 100.00% - The search term appears here.',
          description: 'Fuzzy search in text document - finds sentences containing the search term',
        },
        {
          input: 'query: cat\ncontent: cat, dog, rat, bat, hat, mat',
          output: 'Found 6 match(es) for "cat":\n1. Score: 100.00% - cat\n2. Score: 66.67% - rat\n3. Score: 66.67% - bat\n4. Score: 66.67% - hat\n5. Score: 66.67% - mat\n6. Score: 33.33% - dog',
          description: 'Fuzzy search with low threshold - finds all similar words with edit distance scoring',
        },
      ],
      tips: [
        '💡 Multiple Algorithms: Choose from 6 different algorithms - Levenshtein (edit distance), Jaro-Winkler (string similarity), Damerau-Levenshtein (with transpositions), Jaccard (n-grams), Cosine (vector similarity), and Hamming (equal-length strings).',
        '💡 Levenshtein Distance: Best for general fuzzy matching. Measures minimum edits (insertions, deletions, substitutions) needed to transform one string into another.',
        '💡 Jaro-Winkler: Excellent for names and short strings. Gives higher scores to strings that share common prefixes.',
        '💡 Damerau-Levenshtein: Like Levenshtein but includes transpositions (character swaps). Better for detecting typos like "teh" → "the".',
        '💡 Jaccard & Cosine: Use character n-grams for similarity. Good for longer strings and document similarity.',
        '💡 Search Modes: Choose between fuzzy (score-based), exact (perfect match), substring (contains), starts-with, or ends-with matching.',
        '💡 Similarity Threshold: Set minimum similarity score (0-1) to filter results. Lower threshold = more results, higher = more precise.',
        '💡 Multiple Input Sources: Accepts text input, JSON arrays/objects, files, or content from parent nodes.',
        '💡 Input Format: Use "query: search term\\ncontent: text to search" or JSON with query/content fields, or provide via connected nodes.',
        '💡 Case Sensitivity: Toggle case-sensitive matching. When disabled, search is case-insensitive.',
        '💡 Result Highlighting: Enable to highlight matching parts in results for better visibility.',
        '💡 Normalization: Automatically trims and lowercases strings (if not case-sensitive) for consistent matching.',
        '💡 Max Results: Limit the number of results returned. Results are automatically sorted by score (highest first).',
        '💡 Min Score: Additional filter to only include results above a certain score threshold.',
        '💡 Detailed Scoring: Each result includes similarity score, edit distance (for distance-based algorithms), and match positions.',
        '💡 Workflow Example: Text Input (content) → Fuzzy Search (query from user) → Display Text (show matches)',
        '💡 Workflow Example: File Reader → Fuzzy Search (search in document) → Display Text (highlighted results)',
        '💡 Workflow Example: Database Query → Fuzzy Search (find similar records) → Database Query (update matches)',
        '💡 Workflow Example: HTTP Request (get data) → Fuzzy Search (search in response) → Display Text (show results)',
        '💡 Typo Tolerance: Lower threshold (0.3-0.5) allows more typos. Higher threshold (0.7-0.9) requires closer matches.',
        '💡 Algorithm Selection: Use Levenshtein for general use, Jaro-Winkler for names, Damerau-Levenshtein for typos, Jaccard/Cosine for documents.',
        '💡 Batch Processing: Search through large datasets by connecting a loop node that processes chunks of data.',
        '💡 JSON Support: Automatically extracts string values from JSON objects and arrays for searching.',
        '💡 Performance: Algorithms are optimized for performance. For very large datasets, consider using maxResults to limit processing.',
      ],
    },
    'data-diff': {
      description: 'The Data Diff node computes differences between JSON or text documents with multiple output formats. Supports deep JSON comparison (objects, arrays, nested structures), line-by-line text comparison, unified diff format (like git diff), JSON Patch format (RFC 6902), detailed formatted output, and minimal change detection. Features include configurable options (ignore whitespace, ignore case), context lines for unified diff, and detailed change tracking (added, removed, modified, unchanged items). Perfect for version control, change detection, data validation, document comparison, and tracking modifications between data versions.',
      useCases: [
        'Compare JSON configurations between versions',
        'Detect changes in API responses',
        'Compare text documents line-by-line',
        'Generate JSON patches for data updates',
        'Validate data consistency between sources',
        'Track changes in configuration files',
        'Compare database records before and after updates',
        'Generate unified diffs for code or text files',
        'Detect modifications in structured data',
        'Compare workflow outputs between runs',
      ],
      examples: [
        {
          input: 'source: {"name": "John", "age": 30}\ntarget: {"name": "John", "age": 31}',
          output: '=== JSON Diff ===\nModified:\n  ~ age:\n    Old: 30\n    New: 31',
          description: 'JSON diff - detects modified field with old and new values',
        },
        {
          input: JSON.stringify({ source: { a: 1, b: 2 }, target: { a: 1, b: 2, c: 3 } }, null, 2),
          output: '=== JSON Diff ===\nAdded:\n  + c: 3',
          description: 'JSON diff - detects added field in target object',
        },
        {
          input: 'source: Line 1\nLine 2\nLine 3\ntarget: Line 1\nLine 2 Modified\nLine 3',
          output: '--- source\n+++ target\n- Line 2\n+ Line 2 Modified',
          description: 'Text diff - unified diff format showing line changes',
        },
        {
          input: 'source: {"id": 1, "status": "active"}\ntarget: {"id": 1, "status": "inactive"}',
          output: JSON.stringify([{ op: 'replace', path: '/status', value: 'inactive' }], null, 2),
          description: 'JSON Patch - generates RFC 6902 patch format for programmatic updates',
        },
      ],
      tips: [
        '💡 JSON Diff: Performs deep comparison of JSON objects and arrays, tracking changes at any nesting level with full path information.',
        '💡 Text Diff: Line-by-line comparison of text documents, perfect for code, logs, or plain text files.',
        '💡 Unified Diff: Standard diff format (like git diff) showing context lines around changes. Great for code reviews and version control.',
        '💡 JSON Patch: RFC 6902 format for programmatically applying changes. Perfect for API updates and data synchronization.',
        '💡 Detailed Format: Human-readable formatted output showing all added, removed, and modified items with clear labels.',
        '💡 Minimal Format: Just indicates whether changes exist or not. Useful for quick change detection without details.',
        '💡 Auto-detect Format: Automatically determines if input is JSON or text based on parsing. Handles both seamlessly.',
        '💡 Ignore Whitespace: Useful for comparing code or text where whitespace differences are not meaningful.',
        '💡 Ignore Case: Case-insensitive comparison for text. Useful when case differences are not important.',
        '💡 Context Lines: Number of unchanged lines to show around changes in unified diff. Helps understand context of modifications.',
        '💡 Display Options: Control which types of changes to show (added, removed, unchanged) for cleaner output.',
        '💡 Multiple Input Sources: Accepts text input, JSON objects, or content from parent nodes.',
        '💡 Input Format: Use "source: ...\\ntarget: ..." or JSON with source/target fields, or provide via connected nodes.',
        '💡 Deep Comparison: JSON diff recursively compares nested objects and arrays, tracking changes at any depth.',
        '💡 Path Tracking: JSON diff provides full paths (e.g., "user.profile.email") for all changes, making it easy to locate modifications.',
        '💡 Workflow Example: File Reader (source) → File Reader (target) → Data Diff → Display Text (show changes)',
        '💡 Workflow Example: HTTP Request (get data) → Data Diff (compare with previous) → Conditional (if changes detected)',
        '💡 Workflow Example: Database Query (before) → Database Query (after) → Data Diff → Generate Report',
        '💡 Workflow Example: JSON Parser (config v1) → JSON Parser (config v2) → Data Diff (JSON Patch) → Apply Patch',
        '💡 Change Detection: Use minimal format for quick change detection, then switch to detailed format for full analysis.',
        '💡 Version Control: Generate unified diffs for tracking changes in configuration files, code, or documents.',
        '💡 Data Validation: Compare expected vs actual data to detect discrepancies and validate data integrity.',
        '💡 Performance: JSON diff is optimized for performance, handling large nested structures efficiently.',
      ],
    },
    'data-normalizer': {
      description: 'The Data Normalizer node cleans and standardizes data records with comprehensive normalization options. Supports case normalization (lowercase, uppercase, title case, sentence case), whitespace trimming and normalization, format standardization (dates to ISO 8601, numbers, phone numbers, emails, URLs), JSON key normalization, special character removal, accent removal, and detailed change tracking. Perfect for data cleaning, ETL pipelines, data validation, preparing data for downstream processing, and ensuring consistent data formats across systems.',
      useCases: [
        'Clean and standardize user input data',
        'Normalize data from multiple sources before merging',
        'Prepare data for database insertion',
        'Standardize case and formatting in records',
        'Clean text data by removing special characters',
        'Normalize phone numbers and email addresses',
        'Format dates to ISO 8601 standard',
        'Normalize JSON object keys for consistency',
        'Remove accents and diacritics from text',
        'Prepare data for API requests or responses',
      ],
      examples: [
        {
          input: '{"Name": "  JOHN DOE  ", "Email": "  John@Example.COM  ", "Phone": "123-456-7890"}',
          output: '{"name": "john doe", "email": "john@example.com", "phone": "(123) 456-7890"}',
          description: 'Normalize JSON - lowercase keys, trim whitespace, lowercase email, format phone number',
        },
        {
          input: '  Hello   World  \n\n  Test  ',
          output: 'Hello World\nTest',
          description: 'Normalize text - trim whitespace, normalize multiple spaces, remove empty lines',
        },
        {
          input: '{"date": "2024-01-15", "price": "1,234.56"}',
          output: '{"date": "2024-01-15T00:00:00.000Z", "price": 1234.56}',
          description: 'Format dates and numbers - convert date to ISO 8601, remove commas from numbers',
        },
        {
          input: 'Café résumé naïve',
          output: 'Cafe resume naive',
          description: 'Remove accents - converts accented characters to ASCII equivalents',
        },
        {
          input: '{"User Name": "John", "user_email": "john@example.com"}',
          output: '{"user name": "john", "user_email": "john@example.com"}',
          description: 'Normalize JSON keys - lowercase and trim object keys for consistency',
        },
      ],
      tips: [
        '💡 Case Normalization: Choose from none (preserve), lowercase, uppercase, title case (First Letter Of Each Word), or sentence case (First letter of sentence).',
        '💡 Whitespace Trimming: Automatically removes leading and trailing whitespace from all text values. Essential for data cleaning.',
        '💡 Whitespace Normalization: Converts multiple consecutive spaces to a single space. Useful for cleaning messy text data.',
        '💡 Empty Line Removal: Removes empty lines from text, making output cleaner and more compact.',
        '💡 Line Break Normalization: Converts Windows (CRLF) and Mac (CR) line breaks to Unix (LF) format for consistency.',
        '💡 Number Formatting: Removes commas and standardizes decimal formatting. Converts string numbers to numeric types.',
        '💡 Date Formatting: Converts dates to ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ) for standard date representation.',
        '💡 Phone Formatting: Formats phone numbers to standard format: (123) 456-7890 for 10-digit numbers, +1 (123) 456-7890 for 11-digit.',
        '💡 Email Formatting: Converts emails to lowercase and trims whitespace. Ensures consistent email format.',
        '💡 URL Formatting: Converts URLs to lowercase and adds https:// protocol if missing. Ensures valid URL format.',
        '💡 Special Character Removal: Removes all non-alphanumeric characters except spaces. Useful for cleaning text data.',
        '💡 Accent Removal: Converts accented characters (é, ñ, ü) to ASCII equivalents (e, n, u). Useful for internationalization.',
        '💡 JSON Key Normalization: Normalizes object keys (case, trim) for consistency. Useful when merging data from multiple sources.',
        '💡 Structure Preservation: Preserves JSON structure (objects/arrays) instead of converting to strings. Essential for structured data.',
        '💡 Change Tracking: Provides detailed log of all changes made with paths (e.g., "user.email", "items[0].name").',
        '💡 Multiple Input Sources: Accepts text input, JSON objects/arrays, or content from parent nodes.',
        '💡 Workflow Example: Text Input → Data Normalizer (trim, lowercase) → Display Text (show cleaned data)',
        '💡 Workflow Example: HTTP Request → Data Normalizer (format dates, emails) → Database Query (insert normalized data)',
        '💡 Workflow Example: File Reader → Data Normalizer (remove accents, special chars) → Text Analysis',
        '💡 Workflow Example: Database Query → Data Normalizer (normalize keys, format) → API Request (send standardized data)',
        '💡 Batch Processing: Normalize large datasets by connecting a loop node that processes chunks of data.',
        '💡 Data Validation: Use normalization to ensure data meets format requirements before processing.',
        '💡 ETL Pipelines: Essential step in ETL (Extract, Transform, Load) pipelines for data standardization.',
        '💡 Performance: Normalization is optimized for performance, handling large JSON structures efficiently.',
        '💡 Selective Normalization: Enable only the normalization options you need. Not all options need to be enabled.',
        '💡 JSON vs Text: Automatically detects JSON vs text. JSON normalization preserves structure, text normalization works line-by-line.',
      ],
    },
    'similarity-matcher': {
      description: 'The Similarity Matcher node compares text, JSON, or vectors to determine semantic similarity using multiple algorithms (cosine, Jaccard, Euclidean, Manhattan, Pearson, Dice, Overlap). Supports automatic type detection, configurable thresholds, case sensitivity, normalization, and detailed similarity scoring with interpretation. Perfect for duplicate detection, content matching, recommendation systems, similarity-based search, and finding related items in datasets.',
      useCases: [
        'Detect duplicate or similar content',
        'Find similar documents or records',
        'Compare user profiles or preferences',
        'Match similar products or items',
        'Recommend similar content based on similarity',
        'Compare JSON configurations for similarity',
        'Match vectors in machine learning pipelines',
        'Find similar text passages or sentences',
        'Compare data structures for similarity',
        'Identify near-duplicate records in databases',
      ],
      examples: [
        {
          input: 'source: The quick brown fox jumps over the lazy dog\ntarget: A quick brown fox jumps over a lazy dog',
          output: 'Similarity Score: 95.24%\nAlgorithm: cosine\nType: text\nInterpretation: Very High Similarity - Nearly identical',
          description: 'Text similarity - compares two similar sentences with high similarity score',
        },
        {
          input: JSON.stringify({ source: { name: 'John', age: 30 }, target: { name: 'John', age: 31 } }, null, 2),
          output: 'Similarity Score: 85.00%\nAlgorithm: cosine\nType: json\nKey Similarity: 100.00%',
          description: 'JSON similarity - compares objects with similar structure and mostly same values',
        },
        {
          input: 'source: [0.1, 0.2, 0.3, 0.4, 0.5]\ntarget: [0.11, 0.21, 0.31, 0.41, 0.51]',
          output: 'Similarity Score: 99.90%\nAlgorithm: cosine\nType: vector\nDimension: 5',
          description: 'Vector similarity - compares numeric vectors with cosine similarity',
        },
        {
          input: 'source: apple banana cherry\ntarget: apple orange grape',
          output: 'Similarity Score: 33.33%\nAlgorithm: jaccard\nCommon Elements: 1\nTotal Elements: 5',
          description: 'Set-based similarity - compares word sets using Jaccard similarity',
        },
      ],
      tips: [
        '💡 Cosine Similarity: Measures angle between vectors. Best for text (character n-grams) and high-dimensional vectors. Range: 0-1.',
        '💡 Jaccard Similarity: Set-based similarity (intersection over union). Excellent for comparing word sets, tokens, or categorical data. Range: 0-1.',
        '💡 Euclidean Distance: Geometric distance between points. Good for spatial data and numeric vectors. Converted to similarity (0-1).',
        '💡 Manhattan Distance: Sum of absolute differences. Good for sparse vectors and when differences matter more than direction. Converted to similarity (0-1).',
        '💡 Pearson Correlation: Linear correlation coefficient. Good for measuring linear relationships between numeric vectors. Range: -1 to 1 (converted to 0-1).',
        '💡 Dice Coefficient: Twice the intersection over sum. Good for binary data and sets. Similar to Jaccard but gives more weight to common elements.',
        '💡 Overlap Coefficient: Overlap between sets. Good for finding subset relationships. Measures how much one set overlaps with another.',
        '💡 Auto-detect Type: Automatically determines if input is text, JSON, or vector based on structure. Vectors are detected as arrays of numbers.',
        '💡 Text Comparison: Uses character n-grams (trigrams) for cosine similarity, or word tokens for set-based algorithms (Jaccard, Dice, Overlap).',
        '💡 JSON Comparison: Combines content similarity (70%) with key structure similarity (30%) for comprehensive comparison.',
        '💡 Vector Comparison: Requires vectors of the same dimension. Supports cosine, euclidean, manhattan, and pearson algorithms.',
        '💡 Similarity Threshold: Set minimum similarity score (0-1). Results below threshold are set to 0. Useful for filtering low-similarity matches.',
        '💡 Case Sensitivity: Toggle case-sensitive matching for text. When disabled, text is compared case-insensitively.',
        '💡 Normalization: Automatically lowercases and trims text before comparison. Ensures consistent comparison regardless of formatting.',
        '💡 Score Interpretation: 90%+ = Very High (nearly identical), 70-90% = High (very similar), 50-70% = Moderate (somewhat similar), 30-50% = Low (somewhat different), <30% = Very Low (very different).',
        '💡 Multiple Input Sources: Accepts text input, JSON objects/arrays, vectors, or content from parent nodes.',
        '💡 Input Format: Use "source: ...\\ntarget: ..." or JSON with source/target fields, or provide via connected nodes.',
        '💡 Workflow Example: Text Input (source) → Text Input (target) → Similarity Matcher → Conditional (if similarity > 0.8)',
        '💡 Workflow Example: Database Query (get records) → Similarity Matcher (compare with query) → Filter (high similarity)',
        '💡 Workflow Example: Vector Embedding (source) → Vector Embedding (target) → Similarity Matcher (cosine) → Display Text (show score)',
        '💡 Workflow Example: JSON Parser (config 1) → JSON Parser (config 2) → Similarity Matcher → Display Text (show similarity)',
        '💡 Duplicate Detection: Use high threshold (0.9+) to find near-duplicates. Use moderate threshold (0.7-0.9) for similar items.',
        '💡 Recommendation Systems: Compare user preferences or item features using vector similarity to find similar items.',
        '💡 Content Matching: Use text similarity to find similar documents, articles, or content pieces.',
        '💡 Performance: Algorithms are optimized for performance. For very large datasets, consider using threshold to filter results early.',
        '💡 Algorithm Selection: Use Cosine for text/vectors, Jaccard for sets/tokens, Euclidean/Manhattan for spatial data, Pearson for correlations.',
      ],
    },
    'cache-manager': {
      description: 'The Cache Manager node provides a unified interface for storing, retrieving, deleting, invalidating, listing, and monitoring cached workflow data. It supports namespaces, TTL, tags, tag-based invalidation, max-entry eviction, and simple stats so you can reuse expensive results, share state between nodes, or throttle downstream calls.',
      useCases: [
        'Memoize API responses or computation-heavy results',
        'Share intermediate workflow state between branches',
        'Implement rate-limiting by caching last-run timestamps',
        'Tag and invalidate data when a record changes',
        'Inspect cache contents to debug workflows',
      ],
      examples: [
        {
          input: 'operation: set\nnamespace: users\nkey: profile:123\nvalue: {"plan":"pro","quota":500}\nttl: 3600',
          output: 'Entry stored in namespace "users" with TTL 3600s',
          description: 'Caches a user profile for one hour to reuse across nodes.',
        },
        {
          input: 'operation: get\nnamespace: users\nkey: profile:123\nfallback: {"plan":"free"}',
          output: 'Hit: true\nValue: {"plan":"pro","quota":500}',
          description: 'Retrieves the cached profile with a fallback if it has expired.',
        },
        {
          input: 'operation: invalidate\nnamespace: users\ntags: profile,customer-123',
          output: 'Entries removed: 4',
          description: 'Invalidates all cached entries tagged with profile/customer-123 after an update.',
        },
      ],
      tips: [
        '💡 Namespaces isolate cache data by workflow or feature. Use clear/invalidate during deployments.',
        '💡 Tags let you expire groups of keys (e.g. all entries for a user) with one operation.',
        '💡 TTL = 0 keeps entries indefinitely; extend TTL on reads to keep hot data fresh.',
        '💡 Listing entries is useful for debugging—enable “include values” only when safe.',
        '💡 Describe the desired action in the AI assistant to auto-fill operation, namespace, key, TTL, and tags.',
      ],
    },
    'rules-engine': {
      description: 'The Rules Engine node evaluates JSON-defined business rules and decision logic. Each rule supports priority, all/any condition groups, stop-on-match, rich operators (equals, contains, regex, numerical comparisons, in/notIn, exists, etc.), and structured outputs for downstream nodes. Perfect for approvals, routing, personalization, and dynamic branching.',
      useCases: [
        'Approval workflows (loans, expenses, vacation requests)',
        'Routing users to different experiences based on attributes',
        'Dynamic pricing/discount logic',
        'Risk scoring and fraud detection',
        'Feature flag and rollout logic without writing code',
      ],
      examples: [
        {
          input: JSON.stringify({
            data: { vip: true, spend: 1200 },
            rules: [
              {
                id: 'vip-discount',
                conditionType: 'all',
                conditions: [
                  { fact: 'vip', operator: 'equals', value: true },
                  { fact: 'spend', operator: 'greaterThan', value: 1000 },
                ],
                result: { tier: 'gold', discount: 0.15 },
                stopOnMatch: true,
              },
            ],
          }, null, 2),
          output: 'Top Match: vip-discount\nResult: {"tier":"gold","discount":0.15}',
          description: 'VIP customers spending >1000 route to the gold tier with 15% discount.',
        },
        {
          input: JSON.stringify({
            data: { region: 'EU', spend: 300 },
            rules: [
              {
                id: 'standard-eu',
                conditionType: 'any',
                conditions: [
                  { fact: 'region', operator: 'equals', value: 'EU' },
                  { fact: 'spend', operator: 'lessThan', value: 500 },
                ],
                result: { tier: 'standard', discount: 0.05 },
              },
            ],
          }, null, 2),
          output: 'Matched Rules: 1\nTop Match: standard-eu\nResult: {"tier":"standard","discount":0.05}',
          description: 'Users from EU or spending less than 500 receive standard tier pricing.',
        },
      ],
      tips: [
        '💡 Operators: equals, notEquals, contains, greater/less than, regex, exists/notExists, in/notIn, startsWith, endsWith, etc.',
        '💡 Use rule `priority` and `stopOnMatch` to emulate decision table ordering.',
        '💡 Merge mode lets you add manual context (e.g., policy thresholds) while still consuming live workflow data.',
        '💡 Enable “include evaluation details” when debugging to see which conditions passed/failed.',
        '💡 Keep rules in version-controlled JSON so non-developers can update business logic safely.',
      ],
    },
    'state-machine': {
      description: 'The State Machine node simulates finite state machines: define states, events, guards, and entry/exit/actions to orchestrate workflows. It merges runtime context with manual data, processes an event queue, records transition logs, and outputs updated context plus execution traces.',
      useCases: [
        'Model approval processes and escalation paths',
        'Drive onboarding / user journeys with discrete states',
        'Handle order lifecycles (idle → processing → shipped → delivered)',
        'Throttle retries with guard-based transitions',
        'Implement long-running workflow orchestration without code',
      ],
      examples: [
        {
          input: JSON.stringify({
            machine: {
              initialState: 'idle',
              states: [
                { name: 'idle', on: [{ event: 'START', target: 'processing' }] },
                {
                  name: 'processing',
                  on: [
                    { event: 'APPROVED', target: 'completed', actions: [{ type: 'assign', path: 'status', value: 'approved' }] },
                    { event: 'REJECTED', target: 'failed', actions: [{ type: 'assign', path: 'status', value: 'rejected' }] },
                  ],
                },
                { name: 'completed' },
                { name: 'failed' },
              ],
            },
            events: [{ type: 'START' }, { type: 'APPROVED' }],
          }, null, 2),
          output: 'Final State: completed\nVisited States: idle → processing → completed',
          description: 'Simple order flow with START then APPROVED events.',
        },
      ],
      tips: [
        '💡 Guards support equals/contains/comparisons and can read from context, incoming workflow data, or event payloads.',
        '💡 Entry/exit/actions let you mutate context (assign) or emit log messages for observability.',
        '💡 Stop on unhandled events to fail fast, or disable to continue processing remaining events.',
        '💡 Use merge mode to overlay static policy defaults on top of live parent input.',
        '💡 Capture transition logs to debug, visualize, or feed downstream analytics.',
      ],
    },
    'map-renderer': {
      description: 'The Map Renderer node provides both live interactive maps and static map image generation. Features include customizable markers, styles, zoom levels, and support for Google Maps, Mapbox, and OpenStreetMap providers. In live mode, the map is displayed directly in the node with full interactivity (pan, zoom, click to add markers). In static mode, generates PNG images for use in workflows, reports, or presentations. Perfect for location visualization, route mapping, and geographic data display.',
      useCases: [
        'Generate maps for location visualization',
        'Create maps with custom markers for points of interest',
        'Generate route maps showing multiple locations',
        'Create maps for reports and presentations',
        'Visualize geographic data on maps',
        'Generate maps for delivery tracking or logistics',
        'Create maps for event locations or venues',
        'Generate maps for real estate listings',
      ],
      examples: [
        {
          input: '40.7128, -74.0060',
          output: 'Image: PNG map image file centered on New York City',
          description: 'Generate map from coordinates - outputs map image centered on the specified latitude and longitude',
        },
        {
          input: JSON.stringify({ lat: 40.7128, lng: -74.0060, label: 'New York City' }, null, 2),
          output: 'Image: PNG map image file with labeled location',
          description: 'Generate map from JSON location data - outputs map with labeled center point',
        },
        {
          input: JSON.stringify({ markers: [{ lat: 40.7580, lng: -73.9855, label: 'Times Square' }, { lat: 40.7829, lng: -73.9654, label: 'Central Park' }] }, null, 2),
          output: 'Image: PNG map image file with multiple markers',
          description: 'Generate map with markers - outputs map showing multiple locations with markers',
        },
        {
          input: '',
          output: 'Image: PNG map image file using default settings',
          description: 'Generate map without input - uses center coordinates and settings from node configuration',
        },
      ],
      tips: [
        '💡 Live Interactive Maps: Toggle between "Live Interactive" and "Static Image" modes. Live mode shows an interactive map directly in the node that you can pan, zoom, and interact with.',
        '💡 Click to Add Markers: In live mode, click anywhere on the map to add a marker at that location. Click existing markers to remove them.',
        '💡 Real-time Updates: The live map updates instantly as you change settings (zoom, style, provider, center location).',
        '💡 AI Configuration: Use AI-powered configuration to describe your map and auto-generate settings from natural language.',
        '💡 Provider Selection: OpenStreetMap is free and works great. Google Maps and Mapbox require API keys but offer more features.',
        '💡 Input Formats: Accepts coordinates as text ("lat, lng") or JSON with location/marker data. Can also parse addresses (with geocoding).',
        '💡 Zoom Levels: 0-21 range (0 = world view, 21 = building level detail). Use the slider or zoom controls on the map.',
        '💡 Map Styles: Choose from Roadmap, Satellite, Terrain, or Hybrid styles. Each provider supports different styles.',
        '💡 Custom Dimensions: Set width and height (1-1280px) for static image generation.',
        '💡 Markers: Add markers by clicking the map, via input JSON, or configure in settings. Each marker can have a label, color, and size.',
        '💡 Marker Format: Use {"lat": number, "lng": number, "label": string, "color": string, "size": "small|medium|large"}',
        '💡 Center Location: Set center using latitude/longitude inputs, click on the map, or provide via text/JSON input.',
        '💡 API Keys: Google Maps and Mapbox require API keys from their developer consoles. Store them securely in settings.',
        '💡 Workflow Example: Geolocation Tracker → Map Renderer (show current location on live map)',
        '💡 Workflow Example: HTTP Request (get locations) → Map Renderer (visualize locations with markers)',
        '💡 Workflow Example: Database Query → Map Renderer (visualize data points on map)',
        '💡 Default Center: Defaults to New York City (40.7128, -74.0060) if no coordinates provided.',
        '💡 Marker Management: View all markers in the list, edit labels, or remove individual markers. Clear all with one click.',
        '💡 360° Flexibility: Switch between live and static modes anytime. Live maps are perfect for exploration, static images for workflows.',
      ],
    },
    'task-scheduler': {
      description: 'The Task Scheduler node evaluates cron expressions and interval timers to determine execution schedules. It calculates next/previous execution times, checks if the current time matches the schedule, and provides detailed scheduling metadata. Supports timezone-aware scheduling, start/end date ranges, and multiple execution time calculations. Perfect for triggering workflows at specific times, recurring intervals, or conditional execution based on schedule.',
      useCases: [
        'Schedule workflows to run at specific times (e.g., daily reports, weekly backups)',
        'Implement recurring interval-based execution (e.g., every 5 minutes, every hour)',
        'Conditional workflow execution based on schedule matching',
        'Calculate next execution times for downstream planning',
        'Timezone-aware scheduling for global applications',
        'Time-limited schedules with start/end dates',
      ],
      examples: [
        {
          input: 'scheduleType: cron\ncronExpression: "0 9 * * *"\ntimezone: "America/New_York"',
          output: 'Next Execution: 2025-01-15 09:00:00\nTime Until Next: 12h 30m 15s\nIs Scheduled Time: false',
          description: 'Daily schedule at 9 AM in New York timezone - calculates next execution time',
        },
        {
          input: 'scheduleType: interval\nintervalValue: 5\nintervalUnit: "minutes"',
          output: 'Next Execution: 2025-01-14 20:35:00\nTime Until Next: 5m 0s\nIs Scheduled Time: false',
          description: 'Interval-based schedule every 5 minutes - calculates next run time',
        },
        {
          input: 'scheduleType: cron\ncronExpression: "*/30 * * * *"\nstartDate: "2025-01-01T00:00:00Z"\nendDate: "2025-12-31T23:59:59Z"',
          output: 'Next Execution: 2025-01-14 20:30:00\nTime Until Next: 15m 0s\nSchedule Valid: true',
          description: 'Time-limited schedule (every 30 minutes, valid only in 2025)',
        },
      ],
      tips: [
        '💡 Cron Format: Use standard cron syntax: `minute hour day month weekday` (e.g., "0 9 * * *" = daily at 9 AM, "*/5 * * * *" = every 5 minutes)',
        '💡 Interval Timers: Set fixed intervals (seconds, minutes, hours, days) for recurring execution',
        '💡 Timezone Support: Use IANA timezone identifiers (e.g., "America/New_York", "Europe/London", "UTC")',
        '💡 Date Ranges: Use start/end dates to limit schedule validity (e.g., promotional campaigns, seasonal schedules)',
        '💡 Reference Time: Override current time for evaluation. Can be provided from parent node input (as ISO string or object with timestamp/referenceTime field)',
        '💡 Next/Previous Runs: Configure how many future/past execution times to calculate (0-100)',
        '💡 Is Scheduled Time: Output indicates if current/reference time matches the schedule (within 1 second tolerance)',
        '💡 Time Calculations: Output includes time until next execution and time since previous execution in human-readable format',
        '💡 Workflow Example: Task Scheduler (check if it\'s time to run) → Conditional (route based on schedule match) → HTTP Request (fetch data)',
        '💡 Workflow Example: Task Scheduler (calculate next run) → Delay (wait until next execution) → Process Data',
        '💡 Workflow Example: HTTP Request (get schedule config) → Task Scheduler (evaluate schedule) → Display Text (show next execution)',
        '💡 Input Support: Reference time can be provided from parent nodes as ISO date string or object with timestamp/referenceTime field',
        '💡 Validation: Invalid cron expressions or intervals are caught and reported with detailed error messages',
        '💡 Multiple Runs: Use "Include Next Runs" to get a list of upcoming execution times for planning',
        '💡 Schedule Info: Output includes complete schedule metadata (cron expression, interval, timezone, date range)',
      ],
    },
    'circuit-breaker': {
      description: 'The Circuit Breaker node implements the circuit breaker pattern to protect workflows from cascading failures. It monitors operation success/failure rates and automatically opens the circuit when failures exceed a threshold, blocking further requests until the service recovers. Supports CLOSED (normal), OPEN (blocking), and HALF_OPEN (testing recovery) states with configurable thresholds and automatic state transitions.',
      useCases: [
        'Protect workflows from failing external APIs or services',
        'Prevent cascading failures in distributed systems',
        'Automatically test service recovery after failures',
        'Monitor and control access to unreliable integrations',
        'Implement graceful degradation in workflows',
        'Rate limit or throttle requests to failing services',
      ],
      examples: [
        {
          input: 'operation: execute\ncircuitId: api-service\nfailureThreshold: 5',
          output: 'State: CLOSED\nCan Execute: Yes ✓\nFailure Count: 0\nSuccess Count: 0',
          description: 'Check if execution is allowed - circuit is closed, so requests are allowed',
        },
        {
          input: 'operation: recordFailure\ncircuitId: api-service\nerror: "Connection timeout"',
          output: 'State: OPEN\nCan Execute: No ✗\nFailure Count: 5\nMessage: Circuit opened due to failures',
          description: 'Record a failure - after 5 failures, circuit opens and blocks further requests',
        },
        {
          input: 'operation: recordSuccess\ncircuitId: api-service',
          output: 'State: HALF_OPEN\nCan Execute: Yes ✓\nSuccess Count: 2\nMessage: Circuit closed - service recovered',
          description: 'Record success in HALF_OPEN state - after 2 successes, circuit closes and normal operation resumes',
        },
      ],
      tips: [
        '💡 Circuit States: CLOSED (normal), OPEN (blocked), HALF_OPEN (testing recovery)',
        '💡 Failure Threshold: Number of consecutive failures before opening the circuit (default: 5)',
        '💡 Success Threshold: Number of successes needed in HALF_OPEN to close the circuit (default: 2)',
        '💡 Timeout: Time in milliseconds before trying HALF_OPEN after circuit opens (default: 60000 = 1 minute)',
        '💡 Circuit ID: Use unique IDs for different services/integrations to isolate failures',
        '💡 Operation Types: execute (check), recordSuccess, recordFailure, reset, getState, getStats',
        '💡 Automatic Transitions: Circuit automatically moves OPEN → HALF_OPEN after timeout, HALF_OPEN → CLOSED after success threshold',
        '💡 Input Support: Error messages can be provided via input text or JSON (error/message field) for recordFailure operation',
        '💡 Workflow Pattern: HTTP Request → Circuit Breaker (execute) → Conditional (route based on canExecute) → Record Success/Failure',
        '💡 Workflow Pattern: External API → Circuit Breaker (recordFailure on error) → Fallback Service',
        '💡 Monitoring: Use getState/getStats operations to monitor circuit health and statistics',
        '💡 Reset: Use reset operation to manually close a circuit and clear all statistics',
        '💡 Best Practice: Place circuit breaker before external service calls to protect downstream nodes',
        '💡 Best Practice: Record failures immediately after failed operations, successes after successful operations',
        '💡 Recovery: Circuit automatically tests recovery in HALF_OPEN state - no manual intervention needed',
      ],
    },
    'redis-query': {
      description: 'The Redis Query node allows you to interact with Redis key-value stores. It supports a wide range of Redis operations including string operations (GET, SET, DEL), hash operations (HGET, HSET, HGETALL), list operations (LPUSH, RPUSH, LRANGE), set operations (SADD, SMEMBERS), sorted set operations (ZADD, ZRANGE), and more. Perfect for caching, session storage, real-time data, and distributed systems.',
      useCases: [
        'Cache frequently accessed data for faster retrieval',
        'Store and manage user sessions',
        'Implement real-time leaderboards and rankings',
        'Build pub/sub messaging systems',
        'Create distributed locks and rate limiting',
        'Store temporary data with automatic expiration',
        'Manage queues and job processing',
        'Track real-time analytics and counters',
      ],
      examples: [
        {
          input: 'operation: GET\nkey: user:123\nconnectionString: redis://localhost:6379',
          output: 'Operation: Success ✓\nData Type: string\nData: {"name": "John", "email": "john@example.com"}',
          description: 'Retrieve a value from Redis - returns the stored data or null if key doesn\'t exist',
        },
        {
          input: 'operation: SET\nkey: session:abc\nvalue: {"userId": 123, "role": "admin"}\nttl: 3600',
          output: 'Operation: Success ✓\nData Type: string\nData: OK',
          description: 'Store a value in Redis with expiration - sets the key with a TTL of 3600 seconds (1 hour)',
        },
        {
          input: 'operation: HGETALL\nkey: user:123\nconnectionString: redis://localhost:6379',
          output: 'Operation: Success ✓\nData Type: object\nData:\n  name: John\n  email: john@example.com\n  age: 30',
          description: 'Get all fields from a Redis hash - returns all key-value pairs in the hash',
        },
        {
          input: 'operation: LRANGE\nkey: tasks\nstart: 0\nstop: 10',
          output: 'Operation: Success ✓\nData Type: array\nData (3 items):\n  [0]: task1\n  [1]: task2\n  [2]: task3',
          description: 'Get a range of items from a Redis list - returns items from index 0 to 10',
        },
        {
          input: 'operation: ZADD\nkey: leaderboard\nscore: 1000\nmember: player1',
          output: 'Operation: Success ✓\nData Type: number\nData: 1',
          description: 'Add a member to a sorted set with a score - perfect for leaderboards and rankings',
        },
      ],
      tips: [
        '💡 Connection String: Use format "redis://localhost:6379" or "redis://:password@host:port/db"',
        '💡 String Operations: GET (retrieve), SET (store), DEL (delete), EXISTS (check), EXPIRE (set TTL), TTL (get TTL), INCR/DECR (increment/decrement)',
        '💡 Hash Operations: HGET (get field), HSET (set field), HGETALL (get all), HDEL (delete field), HMSET (set multiple)',
        '💡 List Operations: LPUSH/RPUSH (add to left/right), LPOP/RPOP (remove from left/right), LRANGE (get range), LLEN (get length)',
        '💡 Set Operations: SADD (add member), SREM (remove member), SMEMBERS (get all), SISMEMBER (check membership), SCARD (count)',
        '💡 Sorted Set Operations: ZADD (add with score), ZREM (remove), ZRANGE (get range by rank), ZRANK (get rank), ZCARD (count)',
        '💡 Keys Operations: KEYS (find by pattern, e.g., "user:*"), TYPE (get data type)',
        '💡 TTL: Set expiration time in seconds using EXPIRE or include ttl parameter in SET operation',
        '💡 Input Value: For SET operations, provide value in input text or JSON format',
        '💡 Hash Fields: For HMSET, provide fields as JSON object in the fields parameter',
        '💡 List Ranges: Use start and stop parameters for LRANGE (0-based indexing, -1 for end)',
        '💡 Sorted Set Scores: Use score parameter for ZADD to set the ranking score',
        '💡 Pattern Matching: Use KEYS operation with pattern like "user:*" to find all keys matching pattern',
        '💡 Connection ID: Use unique connection IDs to manage multiple Redis connections',
        '💡 Best Practice: Always set TTL for temporary data to prevent memory leaks',
        '💡 Best Practice: Use hashes for structured data instead of JSON strings for better performance',
        '💡 Best Practice: Use sorted sets for leaderboards and time-series data',
        '💡 Best Practice: Use lists for queues and job processing',
        '💡 Error Handling: Check success field in response and handle connection errors gracefully',
      ],
    },
    'google-cloud-storage': {
      description: 'The Google Cloud Storage node allows you to upload, download, delete, list, and manage files in Google Cloud Storage buckets. It supports public and private files, custom metadata, signed URLs, automatic content type detection, and file operations. Perfect for cloud file storage, CDN, backups, media hosting, and distributed file management.',
      useCases: [
        'Upload files to cloud storage for backup and archival',
        'Host static assets and media files for web applications',
        'Create CDN endpoints for fast file delivery',
        'Store user-generated content (images, videos, documents)',
        'Backup database exports and logs',
        'Distribute files across multiple regions',
        'Manage file versions and metadata',
        'Build file sharing and collaboration features',
      ],
      examples: [
        {
          input: 'operation: upload\nbucketName: my-bucket\nfileName: images/photo.jpg\nmakePublic: true',
          output: 'Operation: Success ✓\nFile Name: images/photo.jpg\nBucket: my-bucket\nSize: 245.3 KB\nURL: https://storage.googleapis.com/my-bucket/images/photo.jpg',
          description: 'Upload a file to GCS bucket - file becomes publicly accessible via the returned URL',
        },
        {
          input: 'operation: download\nbucketName: my-bucket\nfileName: data.json',
          output: 'Operation: Success ✓\nFile Name: data.json\nBucket: my-bucket\nSize: 1.2 KB\nContent Type: application/json\nData: (base64 encoded)',
          description: 'Download a file from GCS bucket - returns file data as base64 encoded string',
        },
        {
          input: 'operation: list\nbucketName: my-bucket\nprefix: images/\nmaxResults: 50',
          output: 'Operation: Success ✓\nBucket: my-bucket\nFiles Count: 25\nFiles:\n  1. images/photo1.jpg (245.3 KB)\n  2. images/photo2.png (189.2 KB)',
          description: 'List files in bucket with prefix filter - returns array of file names and metadata',
        },
        {
          input: 'operation: getMetadata\nbucketName: my-bucket\nfileName: document.pdf',
          output: 'Operation: Success ✓\nFile Name: document.pdf\nSize: 2.5 MB\nContent Type: application/pdf\nTime Created: 2024-01-15T10:00:00Z',
          description: 'Get file metadata without downloading - returns size, content type, creation time, and custom metadata',
        },
        {
          input: 'operation: delete\nbucketName: my-bucket\nfileName: old-file.txt',
          output: 'Operation: Success ✓\nFile Name: old-file.txt\nBucket: my-bucket\nDeleted: true',
          description: 'Delete a file from bucket - permanently removes the file',
        },
      ],
      tips: [
        '💡 Authentication: Use keyFilename (path to JSON key file), credentials object, or GOOGLE_APPLICATION_CREDENTIALS environment variable',
        '💡 Bucket Name: Required for all operations - must be a valid GCS bucket name',
        '💡 Upload Operation: File data can come from input files, text input, or JSON input - automatically converted to base64',
        '💡 Public Files: Set makePublic to true for files that should be publicly accessible via URL',
        '💡 Private Files: Private files get signed URLs valid for 1 hour - use for secure file sharing',
        '💡 Content Type: Auto-detected from file extension or input file type - can be manually specified',
        '💡 Metadata: Add custom key-value pairs for file organization and search',
        '💡 List Operation: Use prefix to filter files (e.g., "images/" lists only files in images folder)',
        '💡 File Input: Connect File Upload or File Reader node to provide file data for upload',
        '💡 File Paths: Use forward slashes for paths (e.g., "folder/subfolder/file.txt")',
        '💡 Connection ID: Use unique connection IDs to manage multiple GCS projects/buckets',
        '💡 Project ID: Optional - GCS SDK can auto-detect from credentials',
        '💡 Best Practice: Use meaningful file names and organize with folder-like prefixes',
        '💡 Best Practice: Set appropriate content types for proper browser handling',
        '💡 Best Practice: Use metadata to store additional file information (author, version, tags)',
        '💡 Best Practice: Make files public only when necessary for security',
        '💡 Best Practice: Use list with prefix to organize and filter large numbers of files',
        '💡 Error Handling: Check success field in response - common errors include bucket not found, file not found, permission denied',
        '💡 File Size: GCS supports files up to 5TB - but consider chunked uploads for very large files',
      ],
    },
    'huggingface-inference': {
      description: 'The Hugging Face Inference node allows you to run inference on any model from the Hugging Face Hub. It supports text generation, classification, sentiment analysis, question answering, summarization, translation, image classification, object detection, and more. Works with any model type and accepts flexible inputs (text, images, audio, structured data). Perfect for AI-powered workflows, NLP tasks, computer vision, and multimodal AI applications.',
      useCases: [
        'Generate text with language models (GPT-2, DialoGPT, etc.)',
        'Classify text sentiment, topics, or categories',
        'Answer questions using question-answering models',
        'Summarize long documents or articles',
        'Translate text between languages',
        'Classify images or detect objects in images',
        'Extract information from structured data',
        'Build AI-powered chatbots and assistants',
        'Perform zero-shot classification tasks',
        'Run custom fine-tuned models from Hugging Face Hub',
      ],
      examples: [
        {
          input: 'modelId: gpt2\ninputs: "The future of AI is"\nparameters: {"temperature": 0.7, "max_length": 50}',
          output: 'Status: Success ✓\nModel: gpt2\nOutput: The future of AI is bright and full of possibilities. As technology continues to advance...',
          description: 'Generate text continuation using GPT-2 model with temperature and max_length parameters',
        },
        {
          input: 'modelId: cardiffnlp/twitter-roberta-base-sentiment-latest\ninputs: "I love this product!"',
          output: 'Status: Success ✓\nModel: cardiffnlp/twitter-roberta-base-sentiment-latest\nOutput: [{"label": "POSITIVE", "score": 0.95}]',
          description: 'Classify sentiment of text - returns label and confidence score',
        },
        {
          input: 'modelId: deepset/roberta-base-squad2\ninputs: {"question": "What is AI?", "context": "Artificial Intelligence is..."}',
          output: 'Status: Success ✓\nModel: deepset/roberta-base-squad2\nOutput: {"answer": "Artificial Intelligence", "score": 0.89}',
          description: 'Answer questions using question-answering model with context',
        },
        {
          input: 'modelId: facebook/bart-large-cnn\ninputs: "Long article text here..."\nparameters: {"max_length": 100, "min_length": 30}',
          output: 'Status: Success ✓\nModel: facebook/bart-large-cnn\nOutput: "Summarized text here..."',
          description: 'Summarize long text using BART model with length constraints',
        },
        {
          input: 'modelId: google/vit-base-patch16-224\ninputs: (base64 image data)',
          output: 'Status: Success ✓\nModel: google/vit-base-patch16-224\nOutput: [{"label": "golden retriever", "score": 0.92}]',
          description: 'Classify images using Vision Transformer model',
        },
      ],
      tips: [
        '💡 Model Selection: Use model IDs in format "organization/model-name" (e.g., "microsoft/DialoGPT-medium")',
        '💡 API Token: Optional for public models, but recommended for higher rate limits and private models',
        '💡 Input Flexibility: Inputs can be text strings, JSON objects, arrays, or base64-encoded images/audio',
        '💡 Parameters: Adjust temperature (0.0-2.0), max_length, top_p, top_k for text generation models',
        '💡 Options: Set wait_for_model: true to wait if model is loading (useful for first request)',
        '💡 Error Handling: Check for 503 errors (model loading) and retry with wait_for_model option',
        '💡 Rate Limits: Use API token for higher rate limits (30 requests/second vs 10 requests/second)',
        '💡 Model Discovery: Browse models at https://huggingface.co/models and copy the model ID',
        '💡 Best Practice: Cache results when possible using use_cache option',
        '💡 Best Practice: Use appropriate models for your task (text generation vs classification vs vision)',
        '💡 Input from Nodes: Leave inputs empty to use data from connected nodes automatically',
        '💡 Error Handling: Check success field in response and handle model-specific errors gracefully',
      ],
    },
    'cohere-embed': {
      description: 'The Cohere Embed node generates high-quality text embeddings using Cohere\'s state-of-the-art embedding models. Embeddings are vector representations of text that capture semantic meaning, making them perfect for semantic search, similarity matching, recommendation systems, and vector databases. Supports both English and multilingual models with optimized input types for different use cases.',
      useCases: [
        'Semantic search: Find documents similar to a query',
        'Similarity matching: Compare texts and find similar content',
        'Recommendation systems: Recommend similar items based on embeddings',
        'Vector databases: Store embeddings for fast similarity search',
        'Classification: Use embeddings as features for ML models',
        'Clustering: Group similar texts together',
        'Content deduplication: Find duplicate or similar content',
        'Question answering: Match questions to relevant documents',
        'Multilingual search: Search across multiple languages',
      ],
      examples: [
        {
          input: 'apiKey: co-xxx\nmodel: embed-english-v3.0\ntexts: "What is artificial intelligence?"\ninputType: search_query',
          output: 'Status: Success ✓\nTexts Processed: 1\nEmbeddings Generated: 1\nEmbedding Dimensions: 1024\nSample Embeddings:\n  [1] What is artificial intelligence?\n      Dimensions: 1024\n      First 5 values: [0.1234, -0.5678, 0.9012, ...]',
          description: 'Generate embedding for a search query - returns a 1024-dimensional vector',
        },
        {
          input: 'apiKey: co-xxx\nmodel: embed-english-v3.0\ntexts: ["Document 1 text", "Document 2 text", "Document 3 text"]\ninputType: search_document',
          output: 'Status: Success ✓\nTexts Processed: 3\nEmbeddings Generated: 3\nEmbedding Dimensions: 1024',
          description: 'Generate embeddings for multiple documents - returns array of embeddings',
        },
        {
          input: 'apiKey: co-xxx\nmodel: embed-multilingual-v3.0\ntexts: "Bonjour le monde"',
          output: 'Status: Success ✓\nTexts Processed: 1\nEmbeddings Generated: 1\nEmbedding Dimensions: 1024',
          description: 'Generate multilingual embedding - works with any language',
        },
        {
          input: 'apiKey: co-xxx\nmodel: embed-english-v3.0\ntexts: "User feedback text"\ninputType: classification',
          output: 'Status: Success ✓\nTexts Processed: 1\nEmbeddings Generated: 1\nEmbedding Dimensions: 1024',
          description: 'Generate embedding optimized for classification tasks',
        },
      ],
      tips: [
        '💡 Model Selection: Use embed-english-v3.0 for English text, embed-multilingual-v3.0 for multiple languages',
        '💡 Input Type: Use search_document for documents to be searched, search_query for search queries',
        '💡 Batch Processing: Pass multiple texts as array for efficient batch embedding generation',
        '💡 Vector Dimensions: Embeddings are 1024-dimensional vectors - perfect for vector databases',
        '💡 Similarity: Use cosine similarity to compare embeddings (higher = more similar)',
        '💡 Performance: Batch multiple texts together for better performance and lower costs',
        '💡 Truncation: Use truncate option if texts exceed model maximum length',
        '💡 Use Cases: Perfect for semantic search, recommendation systems, and similarity matching',
        '💡 Integration: Embeddings work great with vector databases like Pinecone, Weaviate, or Qdrant',
      ],
    },
    'telegram-send-message': {
      description: 'The Telegram Send Message node allows you to send messages via Telegram Bot API. You can send text messages with HTML or Markdown formatting, reply to existing messages, send silent notifications, and control link previews. Perfect for notifications, alerts, automated messaging, and chatbot integrations. Note: This works with Telegram chat IDs or usernames, not phone numbers. The recipient must have started a chat with your bot first.',
      useCases: [
        'Send notifications and alerts to users',
        'Automated messaging and chatbot responses',
        'Send formatted messages with HTML or Markdown',
        'Reply to specific messages in conversations',
        'Send silent notifications without disturbing users',
        'Control link previews in messages',
        'Integrate with workflows for automated communication',
        'Send messages to groups or channels',
        'Broadcast messages to multiple recipients',
      ],
      examples: [
        {
          input: 'botToken: 123456789:ABC...\nchatId: @username\nmessage: "Hello, this is a test message!"',
          output: 'Status: Success ✓\nMessage ID: 12345\nChat ID: 123456789\nChat Type: private\nDate: 1/1/2024, 12:00:00 PM\n\nMessage Text:\nHello, this is a test message!',
          description: 'Send a simple text message to a user - returns message ID and chat information',
        },
        {
          input: 'botToken: 123456789:ABC...\nchatId: 123456789\nmessage: "<b>Bold</b> and <i>italic</i> text"\nparseMode: HTML',
          output: 'Status: Success ✓\nMessage ID: 12346\nChat ID: 123456789\nChat Type: private',
          description: 'Send a formatted message with HTML - text will be rendered with bold and italic formatting',
        },
        {
          input: 'botToken: 123456789:ABC...\nchatId: @channel\nmessage: "Alert: System is down!"\ndisableNotification: true',
          output: 'Status: Success ✓\nMessage ID: 12347\nChat ID: -1001234567890\nChat Type: channel',
          description: 'Send a silent notification - message is sent without notification sound',
        },
        {
          input: 'botToken: 123456789:ABC...\nchatId: 123456789\nmessage: "This is a reply"\nreplyToMessageId: 12345',
          output: 'Status: Success ✓\nMessage ID: 12348\nChat ID: 123456789\nChat Type: private',
          description: 'Reply to an existing message - message will be shown as a reply to the specified message',
        },
      ],
      tips: [
        '💡 Bot Token: Get your bot token from @BotFather on Telegram. Create a bot and copy the token.',
        '💡 Chat ID: Use numeric ID (e.g., "123456789") for private chats or username (e.g., "@username") for public chats. Get your chat ID from @userinfobot.',
        '⚠️ Important: Cannot send to phone numbers. Telegram Bot API only works with chat IDs or usernames. The user must have started a chat with your bot first.',
        '💡 Parse Mode: Use HTML for rich formatting (bold, italic, links), Markdown for simple formatting, or leave empty for plain text.',
        '💡 Message Length: Telegram messages have a maximum length of 4096 characters. Split longer messages if needed.',
        '💡 Silent Messages: Set disableNotification to true to send messages without notification sound (useful for alerts).',
        '💡 Link Previews: Set disableWebPagePreview to true to disable automatic link previews in messages.',
        '💡 Reply To Messages: Use replyToMessageId to reply to a specific message in a conversation.',
        '💡 Groups and Channels: Use group/channel ID (negative numbers) or username (e.g., "@channel") to send to groups/channels.',
        '💡 Error Handling: Check for common errors like "chat not found" (bot not in chat) or "bot blocked" (user blocked bot).',
        '💡 Input from Nodes: Leave message field empty to use input from connected nodes automatically.',
      ],
    },
};

export const NodeHelpModal = ({ nodeId, nodeName, onClose }: NodeHelpModalProps) => {
  const { theme } = useThemeStore();
  const nodeInfo = NODE_INFO[nodeId];

  if (!nodeInfo) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60000]"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className={`w-full max-w-2xl max-h-[80vh] overflow-hidden rounded-lg shadow-2xl flex flex-col ${
            theme === 'light' ? 'bg-white' : 'bg-gray-900'
          }`}
        >
          {/* Header */}
          <div
            className={`flex items-center justify-between px-6 py-4 border-b ${
              theme === 'light' ? 'border-gray-200' : 'border-white/10'
            }`}
          >
            <h2 className={`text-lg font-semibold ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
              {nodeName} - How it Works
            </h2>
            <button
              onClick={onClose}
              className={`p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
                theme === 'light' ? 'text-gray-400 hover:text-gray-600' : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="space-y-6">
              {/* Description */}
              <div>
                <h3 className={`text-sm font-medium mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  Description
                </h3>
                <p className={`text-sm ${theme === 'light' ? 'text-gray-600' : 'text-gray-300'}`}>
                  {nodeInfo.description}
                </p>
              </div>

              {/* Use Cases */}
              <div>
                <h3 className={`text-sm font-medium mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  Common Use Cases
                </h3>
                <ul className={`space-y-1 ${theme === 'light' ? 'text-gray-600' : 'text-gray-300'}`}>
                  {nodeInfo.useCases.map((useCase, index) => (
                    <li key={index} className="text-sm flex items-start">
                      <span className={`mr-2 ${theme === 'light' ? 'text-purple-600' : 'text-purple-400'}`}>•</span>
                      <span>{useCase}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Examples */}
              <div>
                <h3 className={`text-sm font-medium mb-3 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                  Examples
                </h3>
                <div className="space-y-4">
                  {nodeInfo.examples.map((example, index) => (
                    <div
                      key={index}
                      className={`rounded-lg border ${
                        theme === 'light' ? 'bg-gray-50 border-gray-200' : 'bg-gray-800/50 border-white/10'
                      }`}
                    >
                      {example.description && (
                        <div className={`px-3 py-2 border-b ${
                          theme === 'light' ? 'border-gray-200' : 'border-white/10'
                        }`}>
                          <p className={`text-xs ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
                            {example.description}
                          </p>
                        </div>
                      )}
                      <div className="p-3 space-y-2">
                        <div>
                          <label className={`text-xs font-medium mb-1 block ${
                            theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                          }`}>
                            Input:
                          </label>
                          <pre
                            className={`text-xs p-2 rounded overflow-x-auto ${
                              theme === 'light'
                                ? 'bg-white border border-gray-200 text-gray-900'
                                : 'bg-gray-900 border border-white/10 text-gray-100'
                            }`}
                          >
                            {example.input}
                          </pre>
                        </div>
                        <div>
                          <label className={`text-xs font-medium mb-1 block ${
                            theme === 'light' ? 'text-gray-700' : 'text-gray-300'
                          }`}>
                            Output:
                          </label>
                          <pre
                            className={`text-xs p-2 rounded overflow-x-auto ${
                              theme === 'light'
                                ? 'bg-white border border-gray-200 text-gray-900'
                                : 'bg-gray-900 border border-white/10 text-gray-100'
                            }`}
                          >
                            {example.output}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tips */}
              {nodeInfo.tips && nodeInfo.tips.length > 0 && (
                <div>
                  <h3 className={`text-sm font-medium mb-2 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
                    💡 Tips
                  </h3>
                  <ul className={`space-y-1 ${theme === 'light' ? 'text-gray-600' : 'text-gray-300'}`}>
                    {nodeInfo.tips.map((tip, index) => (
                      <li key={index} className="text-sm flex items-start">
                        <span className={`mr-2 ${theme === 'light' ? 'text-blue-600' : 'text-blue-400'}`}>•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
          
          {/* Footer */}
          <div
            className={`px-6 py-4 border-t ${
              theme === 'light' ? 'border-gray-200' : 'border-white/10'
            }`}
          >
            <button
              onClick={onClose}
              className={`w-full px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                theme === 'light'
                  ? 'bg-purple-600 hover:bg-purple-700 text-white'
                  : 'bg-purple-600 hover:bg-purple-700 text-white'
              }`}
            >
              Got it!
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};


/**
 * Comprehensive list of API providers and their authentication requirements
 */

export interface APIProviderField {
  name: string;
  label: string;
  type: 'text' | 'password' | 'url' | 'email' | 'textarea' | 'number';
  placeholder: string;
  required: boolean;
  description?: string;
  validation?: RegExp;
}

export interface APIProvider {
  id: string;
  name: string;
  category: 'ai' | 'social' | 'cloud' | 'database' | 'analytics' | 'other';
  icon: string;
  description: string;
  website: string;
  docsUrl: string;
  fields: APIProviderField[];
  models?: Array<{ id: string; name: string; description: string; }>;
  popular?: boolean;
}

export const API_PROVIDERS: APIProvider[] = [
  // ===== AI PROVIDERS =====
  {
    id: 'openai',
    name: 'OpenAI',
    category: 'ai',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/0/04/ChatGPT_logo.svg',
    description: 'GPT-4, GPT-4o, GPT-3.5, DALL-E, Whisper, and more',
    website: 'https://openai.com',
    docsUrl: 'https://platform.openai.com/docs',
    popular: true,
    models: [
      { id: 'gpt-4o', name: 'GPT-4o', description: 'Most advanced GPT-4 model with vision capabilities' },
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini', description: 'Faster, cheaper GPT-4o variant' },
      { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', description: 'High-performance GPT-4 with 128k context' },
      { id: 'gpt-4', name: 'GPT-4', description: 'Original GPT-4 model' },
      { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', description: 'Fast and efficient GPT-3.5 model' },
      { id: 'dall-e-3', name: 'DALL-E 3', description: 'Latest image generation model' },
      { id: 'dall-e-2', name: 'DALL-E 2', description: 'Previous image generation model' },
      { id: 'whisper-1', name: 'Whisper', description: 'Speech-to-text model' },
    ],
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'sk-proj-...',
        required: true,
        description: 'Your OpenAI API key from platform.openai.com',
        validation: /^sk-proj-[a-zA-Z0-9_-]+$/,
      },
      {
        name: 'organizationId',
        label: 'Organization ID (Optional)',
        type: 'text',
        placeholder: 'org-...',
        required: false,
        description: 'Optional organization ID for team accounts',
      },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    category: 'ai',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/4/4d/Anthropic_logo.svg',
    description: 'Claude 3.5 Sonnet, Claude 3 Opus, Claude 3 Haiku, and more',
    website: 'https://anthropic.com',
    docsUrl: 'https://docs.anthropic.com',
    popular: true,
    models: [
      { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', description: 'Most capable Claude model with advanced reasoning' },
      { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', description: 'Fast and efficient Claude model' },
      { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', description: 'Most powerful Claude 3 model' },
      { id: 'claude-3-sonnet-20240229', name: 'Claude 3 Sonnet', description: 'Balanced Claude 3 model' },
      { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku', description: 'Fastest Claude 3 model' },
    ],
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'sk-ant-...',
        required: true,
        description: 'Your Anthropic API key from console.anthropic.com',
        validation: /^sk-ant-[a-zA-Z0-9_-]+$/,
      },
    ],
  },
  {
    id: 'google-gemini',
    name: 'Google Gemini',
    category: 'ai',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/0/09/Google_Gemini_logo.svg',
    description: 'Gemini 2.5 Flash, Gemini 2.0 Flash, Gemini 1.5 Pro, and more',
    website: 'https://ai.google.dev',
    docsUrl: 'https://ai.google.dev/docs',
    popular: true,
    models: [
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', description: 'Latest Gemini 2.5 Flash model with enhanced capabilities (v1beta)' },
      { id: 'gemini-2.0-flash-exp', name: 'Gemini 2.0 Flash (Experimental)', description: 'Latest experimental Gemini 2.0 model (v1beta)' },
      { id: 'gemini-exp-1206', name: 'Gemini Experimental 1206', description: 'Experimental Gemini model (Dec 2024) (v1beta)' },
      { id: 'gemini-2.0-flash-thinking-exp-1219', name: 'Gemini 2.0 Flash Thinking', description: 'Gemini 2.0 with extended thinking capabilities (v1beta)' },
      { id: 'gemini-1.5-pro-latest', name: 'Gemini 1.5 Pro (Latest)', description: 'Most capable Gemini 1.5 model with 2M context (v1)' },
      { id: 'gemini-1.5-pro', name: 'Gemini 1.5 Pro', description: 'Stable Gemini 1.5 Pro model (v1)' },
      { id: 'gemini-1.5-flash-latest', name: 'Gemini 1.5 Flash (Latest)', description: 'Fast and efficient Gemini 1.5 model (v1)' },
      { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', description: 'Stable Gemini 1.5 Flash model (v1)' },
      { id: 'gemini-1.5-flash-8b', name: 'Gemini 1.5 Flash 8B', description: 'Lightweight Gemini 1.5 Flash variant (v1)' },
    ],
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'AIzaSy...',
        required: true,
        description: 'Your Google AI API key from makersuite.google.com',
        validation: /^AIzaSy[a-zA-Z0-9_-]+$/,
      },
    ],
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    category: 'ai',
    icon: 'https://huggingface.co/datasets/huggingface/brand-assets/resolve/main/hf-logo.svg',
    description: 'Access thousands of open-source models',
    website: 'https://huggingface.co',
    docsUrl: 'https://huggingface.co/docs',
    popular: true,
    models: [
      { id: 'meta-llama/Llama-3.1-8B-Instruct', name: 'Llama 3.1 8B', description: 'Meta Llama 3.1 8B Instruct model' },
      { id: 'meta-llama/Llama-3.1-70B-Instruct', name: 'Llama 3.1 70B', description: 'Meta Llama 3.1 70B Instruct model' },
      { id: 'microsoft/DialoGPT-medium', name: 'DialoGPT', description: 'Microsoft conversational AI model' },
      { id: 'google/flan-t5-large', name: 'FLAN-T5', description: 'Google instruction-tuned T5 model' },
    ],
    fields: [
      {
        name: 'apiKey',
        label: 'Access Token',
        type: 'password',
        placeholder: 'hf_...',
        required: true,
        description: 'Your Hugging Face access token',
        validation: /^hf_[a-zA-Z0-9]+$/,
      },
    ],
  },
  {
    id: 'cohere',
    name: 'Cohere',
    category: 'ai',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/4/4e/Cohere_AI_logo.svg',
    description: 'Command R+, Embed, and Rerank models',
    website: 'https://cohere.com',
    docsUrl: 'https://docs.cohere.com',
    popular: true,
    models: [
      { id: 'command-r-plus', name: 'Command R+', description: 'Most capable Cohere model for complex tasks' },
      { id: 'command-r', name: 'Command R', description: 'Balanced Cohere model for general use' },
      { id: 'command', name: 'Command', description: 'Fast Cohere model for simple tasks' },
      { id: 'command-light', name: 'Command Light', description: 'Lightweight Cohere model' },
      { id: 'embed-english-v3.0', name: 'Embed English v3.0', description: 'Latest English embedding model' },
      { id: 'embed-multilingual-v3.0', name: 'Embed Multilingual v3.0', description: 'Latest multilingual embedding model' },
    ],
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'co-...',
        required: true,
        description: 'Your Cohere API key from dashboard.cohere.com',
        validation: /^co-[a-zA-Z0-9_-]+$/,
      },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    category: 'ai',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/9/9a/Mistral_AI_logo.svg',
    description: 'Mistral Large, Mistral Medium, and more',
    website: 'https://mistral.ai',
    docsUrl: 'https://docs.mistral.ai',
    popular: true,
    models: [
      { id: 'mistral-large-latest', name: 'Mistral Large', description: 'Most capable Mistral model' },
      { id: 'mistral-medium-latest', name: 'Mistral Medium', description: 'Balanced Mistral model' },
      { id: 'mistral-small-latest', name: 'Mistral Small', description: 'Fast and efficient Mistral model' },
      { id: 'mistral-tiny', name: 'Mistral Tiny', description: 'Lightweight Mistral model' },
      { id: 'codestral-latest', name: 'Codestral', description: 'Code generation model' },
    ],
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'Your Mistral API key',
        required: true,
        description: 'Your Mistral AI API key',
        validation: /^[a-zA-Z0-9_-]+$/,
      },
    ],
  },
  {
    id: 'replicate',
    name: 'Replicate',
    category: 'ai',
    icon: 'https://replicate.com/static/images/logo.png',
    description: 'Run open-source models in the cloud',
    website: 'https://replicate.com',
    docsUrl: 'https://replicate.com/docs',
    models: [
      { id: 'meta/llama-2-70b-chat', name: 'Llama 2 70B Chat', description: 'Meta Llama 2 70B model' },
      { id: 'stability-ai/stable-diffusion', name: 'Stable Diffusion', description: 'Text-to-image generation' },
      { id: 'openai/whisper', name: 'Whisper', description: 'Speech-to-text model' },
      { id: 'meta/llama-2-13b-chat', name: 'Llama 2 13B Chat', description: 'Meta Llama 2 13B model' },
    ],
    fields: [
      {
        name: 'apiKey',
        label: 'API Token',
        type: 'password',
        placeholder: 'r8_...',
        required: true,
        description: 'Your Replicate API token',
        validation: /^r8_[a-zA-Z0-9]+$/,
      },
    ],
  },
  {
    id: 'stability-ai',
    name: 'Stability AI',
    category: 'ai',
    icon: 'https://stability.ai/wp-content/uploads/2023/12/stability-ai-logo.svg',
    description: 'Stable Diffusion and image generation',
    website: 'https://stability.ai',
    docsUrl: 'https://platform.stability.ai/docs',
    models: [
      { id: 'stable-diffusion-xl-1024-v1-0', name: 'SDXL 1.0', description: 'High-quality image generation' },
      { id: 'stable-diffusion-v1-6', name: 'SD 1.6', description: 'Stable Diffusion 1.6' },
      { id: 'stable-video-diffusion', name: 'SVD', description: 'Video generation model' },
      { id: 'stable-diffusion-3-medium', name: 'SD3 Medium', description: 'Latest Stable Diffusion 3' },
    ],
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'sk-...',
        required: true,
        description: 'Your Stability AI API key',
        validation: /^sk-[a-zA-Z0-9]+$/,
      },
    ],
  },
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    category: 'ai',
    icon: '🎙️',
    description: 'AI voice generation and text-to-speech',
    website: 'https://elevenlabs.io',
    docsUrl: 'https://elevenlabs.io/docs',
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'Your ElevenLabs API key',
        required: true,
        description: 'Your ElevenLabs API key',
      },
    ],
  },
  {
    id: 'azure-openai',
    name: 'Azure OpenAI',
    category: 'ai',
    icon: '☁️',
    description: 'OpenAI models on Azure',
    website: 'https://azure.microsoft.com/en-us/products/ai-services/openai-service',
    docsUrl: 'https://learn.microsoft.com/en-us/azure/ai-services/openai/',
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'Your Azure OpenAI API key',
        required: true,
        description: 'Your Azure OpenAI API key',
      },
      {
        name: 'endpoint',
        label: 'Endpoint URL',
        type: 'url',
        placeholder: 'https://your-resource.openai.azure.com/',
        required: true,
        description: 'Your Azure OpenAI endpoint URL',
      },
      {
        name: 'deploymentName',
        label: 'Deployment Name',
        type: 'text',
        placeholder: 'gpt-4',
        required: true,
        description: 'Your model deployment name',
      },
    ],
  },

  // ===== SOCIAL MEDIA PROVIDERS =====
  {
    id: 'twitter',
    name: 'Twitter (X)',
    category: 'social',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/6/6f/X_logo_2023_original.svg',
    description: 'Twitter API for posting and analytics',
    website: 'https://twitter.com',
    docsUrl: 'https://developer.twitter.com/en/docs',
    popular: true,
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'Your Twitter API key',
        required: true,
        description: 'Your Twitter API key from developer.twitter.com',
      },
      {
        name: 'apiSecret',
        label: 'API Secret',
        type: 'password',
        placeholder: 'Your Twitter API secret',
        required: true,
        description: 'Your Twitter API secret key',
      },
      {
        name: 'accessToken',
        label: 'Access Token',
        type: 'password',
        placeholder: 'Your access token',
        required: true,
        description: 'Your Twitter access token',
      },
      {
        name: 'accessTokenSecret',
        label: 'Access Token Secret',
        type: 'password',
        placeholder: 'Your access token secret',
        required: true,
        description: 'Your Twitter access token secret',
      },
    ],
  },
  {
    id: 'instagram',
    name: 'Instagram',
    category: 'social',
    icon: '📷',
    description: 'Instagram Graph API',
    website: 'https://instagram.com',
    docsUrl: 'https://developers.facebook.com/docs/instagram-api',
    popular: true,
    fields: [
      {
        name: 'accessToken',
        label: 'Access Token',
        type: 'password',
        placeholder: 'Your Instagram access token',
        required: true,
        description: 'Your Instagram Graph API access token',
      },
      {
        name: 'instagramBusinessId',
        label: 'Instagram Business Account ID',
        type: 'text',
        placeholder: 'Your Instagram business account ID',
        required: true,
        description: 'Your Instagram business account ID',
      },
    ],
  },
  {
    id: 'facebook',
    name: 'Facebook',
    category: 'social',
    icon: '👥',
    description: 'Facebook Graph API',
    website: 'https://facebook.com',
    docsUrl: 'https://developers.facebook.com/docs/graph-api',
    fields: [
      {
        name: 'accessToken',
        label: 'Access Token',
        type: 'password',
        placeholder: 'Your Facebook access token',
        required: true,
        description: 'Your Facebook Graph API access token',
      },
      {
        name: 'appId',
        label: 'App ID',
        type: 'text',
        placeholder: 'Your Facebook app ID',
        required: true,
        description: 'Your Facebook app ID',
      },
      {
        name: 'appSecret',
        label: 'App Secret',
        type: 'password',
        placeholder: 'Your Facebook app secret',
        required: true,
        description: 'Your Facebook app secret',
      },
    ],
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    category: 'social',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/c/ca/LinkedIn_logo_initials.png',
    description: 'LinkedIn API for professional networking',
    website: 'https://linkedin.com',
    docsUrl: 'https://docs.microsoft.com/en-us/linkedin/',
    fields: [
      {
        name: 'clientId',
        label: 'Client ID',
        type: 'text',
        placeholder: 'Your LinkedIn client ID',
        required: true,
        description: 'Your LinkedIn OAuth 2.0 client ID',
      },
      {
        name: 'clientSecret',
        label: 'Client Secret',
        type: 'password',
        placeholder: 'Your LinkedIn client secret',
        required: true,
        description: 'Your LinkedIn OAuth 2.0 client secret',
      },
      {
        name: 'accessToken',
        label: 'Access Token',
        type: 'password',
        placeholder: 'Your LinkedIn access token',
        required: true,
        description: 'Your LinkedIn access token',
      },
    ],
  },
  {
    id: 'youtube',
    name: 'YouTube',
    category: 'social',
    icon: '📺',
    description: 'YouTube Data API',
    website: 'https://youtube.com',
    docsUrl: 'https://developers.google.com/youtube/v3',
    fields: [
      {
        name: 'apiKey',
        label: 'API Key',
        type: 'password',
        placeholder: 'Your YouTube API key',
        required: true,
        description: 'Your YouTube Data API key',
      },
    ],
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    category: 'social',
    icon: '🎵',
    description: 'TikTok for Developers API',
    website: 'https://tiktok.com',
    docsUrl: 'https://developers.tiktok.com/',
    fields: [
      {
        name: 'clientKey',
        label: 'Client Key',
        type: 'text',
        placeholder: 'Your TikTok client key',
        required: true,
        description: 'Your TikTok client key',
      },
      {
        name: 'clientSecret',
        label: 'Client Secret',
        type: 'password',
        placeholder: 'Your TikTok client secret',
        required: true,
        description: 'Your TikTok client secret',
      },
    ],
  },
  {
    id: 'reddit',
    name: 'Reddit',
    category: 'social',
    icon: 'https://upload.wikimedia.org/wikipedia/en/b/bc/Reddit_logo.svg',
    description: 'Reddit API',
    website: 'https://reddit.com',
    docsUrl: 'https://www.reddit.com/dev/api',
    fields: [
      {
        name: 'clientId',
        label: 'Client ID',
        type: 'text',
        placeholder: 'Your Reddit client ID',
        required: true,
        description: 'Your Reddit OAuth client ID',
      },
      {
        name: 'clientSecret',
        label: 'Client Secret',
        type: 'password',
        placeholder: 'Your Reddit client secret',
        required: true,
        description: 'Your Reddit OAuth client secret',
      },
      {
        name: 'username',
        label: 'Username',
        type: 'text',
        placeholder: 'Your Reddit username',
        required: true,
        description: 'Your Reddit username',
      },
      {
        name: 'password',
        label: 'Password',
        type: 'password',
        placeholder: 'Your Reddit password',
        required: true,
        description: 'Your Reddit password',
      },
    ],
  },

  // ===== CLOUD PROVIDERS =====
  {
    id: 'aws',
    name: 'Amazon Web Services',
    category: 'cloud',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/9/93/Amazon_Web_Services_Logo.svg',
    description: 'AWS services and APIs',
    website: 'https://aws.amazon.com',
    docsUrl: 'https://docs.aws.amazon.com',
    popular: true,
    fields: [
      {
        name: 'accessKeyId',
        label: 'Access Key ID',
        type: 'text',
        placeholder: 'AKIA...',
        required: true,
        description: 'Your AWS access key ID',
        validation: /^AKIA[0-9A-Z]{16}$/,
      },
      {
        name: 'secretAccessKey',
        label: 'Secret Access Key',
        type: 'password',
        placeholder: 'Your AWS secret access key',
        required: true,
        description: 'Your AWS secret access key',
      },
      {
        name: 'region',
        label: 'Region',
        type: 'text',
        placeholder: 'us-east-1',
        required: true,
        description: 'AWS region (e.g., us-east-1, eu-west-1)',
      },
    ],
  },
  {
    id: 'google-cloud',
    name: 'Google Cloud Platform',
    category: 'cloud',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/5/51/Google_Cloud_logo.svg',
    description: 'Google Cloud services and APIs',
    website: 'https://cloud.google.com',
    docsUrl: 'https://cloud.google.com/docs',
    popular: true,
    fields: [
      {
        name: 'serviceAccountKey',
        label: 'Service Account Key',
        type: 'textarea',
        placeholder: 'Paste your service account JSON key',
        required: true,
        description: 'Your Google Cloud service account JSON key',
      },
    ],
  },
  {
    id: 'azure',
    name: 'Microsoft Azure',
    category: 'cloud',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/a/a8/Microsoft_Azure_Logo.svg',
    description: 'Azure services and APIs',
    website: 'https://azure.microsoft.com',
    docsUrl: 'https://docs.microsoft.com/en-us/azure',
    popular: true,
    fields: [
      {
        name: 'subscriptionId',
        label: 'Subscription ID',
        type: 'text',
        placeholder: 'Your Azure subscription ID',
        required: true,
        description: 'Your Azure subscription ID',
      },
      {
        name: 'clientId',
        label: 'Client ID',
        type: 'text',
        placeholder: 'Your Azure client ID',
        required: true,
        description: 'Your Azure application client ID',
      },
      {
        name: 'clientSecret',
        label: 'Client Secret',
        type: 'password',
        placeholder: 'Your Azure client secret',
        required: true,
        description: 'Your Azure application client secret',
      },
      {
        name: 'tenantId',
        label: 'Tenant ID',
        type: 'text',
        placeholder: 'Your Azure tenant ID',
        required: true,
        description: 'Your Azure tenant ID',
      },
    ],
  },

  // ===== DATABASE PROVIDERS =====
  {
    id: 'mongodb',
    name: 'MongoDB',
    category: 'database',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/9/93/MongoDB_Logo.svg',
    description: 'NoSQL document database for flexible data storage',
    website: 'https://www.mongodb.com',
    docsUrl: 'https://docs.mongodb.com',
    popular: true,
    fields: [
      {
        name: 'connectionString',
        label: 'Connection String',
        type: 'password',
        placeholder: 'mongodb://localhost:27017 or mongodb+srv://user:pass@cluster.mongodb.net',
        required: true,
        description: 'MongoDB connection string. Format: mongodb://[username:password@]host[:port][/database][?options]',
        validation: /^mongodb(\+srv)?:\/\//,
      },
      {
        name: 'database',
        label: 'Default Database (Optional)',
        type: 'text',
        placeholder: 'my_database',
        required: false,
        description: 'Default database name to use if not specified in queries',
      },
      {
        name: 'defaultCollection',
        label: 'Default Collection (Optional)',
        type: 'text',
        placeholder: 'users',
        required: false,
        description: 'Default collection name to use if not specified in queries',
      },
    ],
  },
  {
    id: 'postgresql',
    name: 'PostgreSQL',
    category: 'database',
    icon: 'https://upload.wikimedia.org/wikipedia/commons/2/29/Postgresql_elephant.svg',
    description: 'Relational database with powerful SQL, JSON, and analytics capabilities',
    website: 'https://postgresql.org',
    docsUrl: 'https://www.postgresql.org/docs',
    popular: true,
    fields: [
      {
        name: 'connectionString',
        label: 'Connection String',
        type: 'password',
        placeholder: 'postgresql://user:password@host:5432/database',
        required: true,
        description: 'PostgreSQL URI. Format: postgresql://[username:password@]host[:port]/database[?options]',
        validation: /^postgres(ql)?:\/\//,
      },
      {
        name: 'defaultDatabase',
        label: 'Default Database (Optional)',
        type: 'text',
        placeholder: 'my_database',
        required: false,
        description: 'Override database name if different from the connection string',
      },
      {
        name: 'defaultSchema',
        label: 'Default Schema (Optional)',
        type: 'text',
        placeholder: 'public',
        required: false,
        description: 'Default schema to use for autocomplete and query helpers',
      },
      {
        name: 'sslMode',
        label: 'SSL Mode (Optional)',
        type: 'text',
        placeholder: 'require | prefer | disable',
        required: false,
        description: 'Set SSL mode if your provider enforces it (e.g., require for cloud databases)',
      },
    ],
  },
];

/**
 * Get providers by category
 */
export const getProvidersByCategory = (category: APIProvider['category']) => {
  return API_PROVIDERS.filter(provider => provider.category === category);
};

/**
 * Get popular providers
 */
export const getPopularProviders = () => {
  return API_PROVIDERS.filter(provider => provider.popular);
};

/**
 * Get provider by ID
 */
export const getProviderById = (id: string) => {
  return API_PROVIDERS.find(provider => provider.id === id);
};

/**
 * Search providers
 */
export const searchProviders = (query: string) => {
  const lowerQuery = query.toLowerCase();
  return API_PROVIDERS.filter(provider =>
    provider.name.toLowerCase().includes(lowerQuery) ||
    provider.description.toLowerCase().includes(lowerQuery) ||
    provider.category.toLowerCase().includes(lowerQuery)
  );
};

/**
 * Get all categories
 */
export const getCategories = (): Array<{ id: APIProvider['category']; label: string; icon: string }> => {
  return [
    { id: 'ai', label: 'AI & Machine Learning', icon: 'https://cdn-icons-png.flaticon.com/512/2103/2103633.png' },
    { id: 'social', label: 'Social Media', icon: 'https://cdn-icons-png.flaticon.com/512/733/733579.png' },
    { id: 'cloud', label: 'Cloud Services', icon: 'https://cdn-icons-png.flaticon.com/512/2103/2103633.png' },
    { id: 'database', label: 'Databases', icon: 'https://cdn-icons-png.flaticon.com/512/2777/2777154.png' },
    { id: 'analytics', label: 'Analytics', icon: 'https://cdn-icons-png.flaticon.com/512/2103/2103633.png' },
    { id: 'other', label: 'Other Services', icon: 'https://cdn-icons-png.flaticon.com/512/2103/2103633.png' },
  ];
};


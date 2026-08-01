import axios from 'axios';
import { systemService } from './system.service';
import { logger } from '../utils/logger';

const HF_API_BASE = 'https://huggingface.co/api';

// Prioritized task mapping (tested order)
const TASK_PRIORITY: Array<{ id: string, keywords: string[] }> = [
  {
    id: 'text-to-image',
    keywords: [
      'text to image', 'generate image', 'create image', 'make image', 'draw image',
      'image generation', 'stable diffusion', 'dall-e', 'midjourney',
      'picture from text', 'photo from description', 'ai art', 'ai image',
      'convert text to picture', 'text into image', 'words to image', 'image from words',
      'i want to generate images', 'give me images', 'produce image', 'image-generation'
    ]
  },
  {
    id: 'image-to-text',
    keywords: [
      'image to text', 'describe image', 'explain image', 'what is in image',
      'image caption', 'ocr', 'read image', 'image recognition',
      'picture to text', 'photo description', 'identify image', 'read text from image'
    ]
  },
  {
    id: 'text-generation',
    keywords: [
      'text generation', 'generate text', 'write', 'complete text', 'continue writing',
      'gpt', 'language model', 'chatgpt', 'writing assistant', 'llm', 'chat', 'conversation',
      'auto complete', 'finish sentence', 'story generator', 'essay writer', 'help me write'
    ]
  },
  {
    id: 'text-to-speech',
    keywords: [
      'text to speech', 'tts', 'voice generation', 'speech synthesis',
      'read aloud', 'text to voice', 'speak text', 'audio from text',
      'voice over', 'narration', 'make voice', 'text into voice', 'audio generation'
    ]
  },
  {
    id: 'text-to-audio',
    keywords: [
      'text to audio', 'audio generation', 'generate audio', 'create audio',
      'make audio', 'audio from text', 'ai audio', 'text into audio', 'sound generation', 'music generation'
    ]
  },
  {
    id: 'automatic-speech-recognition',
    keywords: [
      'speech to text', 'stt', 'transcribe', 'voice recognition', 'audio to text', 'asr',
      'voice to text', 'dictation', 'convert speech', 'listen and write',
      'transcription', 'speech recognition', 'voice into text'
    ]
  },
  {
    id: 'translation',
    keywords: [
      'translate', 'translation', 'language translation', 'convert language',
      'english to spanish', 'french to english', 'language converter',
      'multilingual', 'translator', 'change language'
    ]
  },
  {
    id: 'summarization',
    keywords: [
      'summarize', 'summary', 'text summary', 'shorten text',
      'brief', 'tldr', 'condense', 'make shorter', 'key points', 'main points'
    ]
  },
  {
    id: 'question-answering',
    keywords: [
      'question answer', 'qa', 'answer question', 'ask question',
      'find answer', 'answer me', 'help with question', 'get answer'
    ]
  },
  {
    id: 'token-classification',
    keywords: [
      'ner', 'named entity', 'entity recognition', 'token classification',
      'find names', 'extract information', 'identify entities'
    ]
  },
  {
    id: 'conversational',
    keywords: [
      'chatbot', 'conversation', 'chat', 'dialogue', 'talk',
      'assistant', 'virtual assistant', 'ai chat', 'chat ai', 'talk to ai'
    ]
  },
  {
    id: 'text-to-video',
    keywords: [
      'text to video', 'generate video', 'video generation', 'create video',
      'make video', 'video from text', 'ai video', 'text into video'
    ]
  },
  {
    id: 'image-classification',
    keywords: [
      'classify image', 'image classification', 'recognize image', 'identify image', 'image recognition',
      'what is this', 'image category', 'label image', 'identify picture'
    ]
  },
  {
    id: 'object-detection',
    keywords: [
      'object detection', 'detect objects', 'find objects', 'locate objects', 'yolo', 'detection',
      'identify objects', 'what objects', 'find things in image', 'spot objects'
    ]
  },
];

// Helper for UI/Compatibility lookups
const TASK_KEYWORDS_MAP: Record<string, string[]> = TASK_PRIORITY.reduce((acc, curr) => {
  acc[curr.id] = curr.keywords;
  return acc;
}, {} as Record<string, string[]>);

export interface HFModel {
  id: string;
  modelId: string;
  author: string;
  sha: string;
  lastModified: string;
  private: boolean;
  disabled: boolean;
  gated: boolean | string;
  pipeline_tag?: string;
  tags: string[];
  downloads: number;
  likes: number;
  library_name?: string;
  createdAt: string;
  cardData?: {
    language?: string[];
    license?: string;
    datasets?: string[];
    metrics?: string[];
    base_model?: string;
  };
  siblings?: Array<{
    rfilename: string;
    size?: number;
  }>;
  config?: any;
}

export interface ModelCompatibility {
  compatible: boolean;
  score: number; // 0-100
  reasons: string[];
  requirements: {
    minRAM?: number; // in GB
    minVRAM?: number; // in GB
    minStorage?: number; // in GB
    gpuRequired: boolean;
  };
}

export interface ModelSearchResult extends HFModel {
  compatibility: ModelCompatibility;
  estimatedSize?: number; // in bytes
}

export interface SearchParams {
  query: string;
  page?: number;
  limit?: number;
  sort?: 'downloads' | 'likes' | 'trending' | 'recent';
  filter?: {
    library?: string;
    language?: string;
    license?: string;
  };
}

export interface SearchResponse {
  models: ModelSearchResult[];
  totalCount: number;
  page: number;
  totalPages: number;
  detectedTask?: string;
  systemSpecs: {
    cpu: { cores: number; model: string };
    ram: { total: number; available: number };
    gpu?: { model: string; vram: number };
    storage: { available: number };
  };
}

export class HuggingFaceService {

  private async analyzeSearchQuery(query: string): Promise<string | undefined> {
    const lowerQuery = query.toLowerCase().trim();
    logger.info(`[HF] Analyzing query: "${lowerQuery}"`);

    // 1. Try keyword mapping first (fast and reliable for obvious queries)
    for (const task of TASK_PRIORITY) {
      const match = task.keywords.find(kw => lowerQuery.includes(kw.toLowerCase()));
      if (match) {
        logger.info(`[HF] Intent detected via keyword mapping: ${task.id} (matched keyword: "${match}")`);
        return task.id;
      }
    }

    // 2. AI fallback removed as part of modular cleanup
    return undefined;
  }

  /**
   * Estimate model size from siblings (files)
   */
  private estimateModelSize(model: HFModel): number {
    if (!model.siblings || model.siblings.length === 0) {
      return 0;
    }

    return model.siblings.reduce((total, file) => {
      return total + (file.size || 0);
    }, 0);
  }

  /**
   * Determine model requirements based on size and type
   */
  private getModelRequirements(model: HFModel, estimatedSize: number): ModelCompatibility['requirements'] {
    const sizeInGB = estimatedSize / (1024 ** 3);
    const pipeline = model.pipeline_tag || '';

    // GPU-intensive tasks
    const gpuIntensiveTasks = [
      'text-to-image',
      'image-to-image',
      'text-to-video',
      'image-to-3d',
      'object-detection',
      'image-segmentation',
      'depth-estimation',
    ];

    const gpuRequired = gpuIntensiveTasks.includes(pipeline);

    // Estimate requirements based on model size
    let minRAM = 4; // Default 4GB
    let minVRAM = 0;
    let minStorage = sizeInGB * 1.5; // 1.5x for overhead

    if (sizeInGB < 1) {
      minRAM = 4;
      minVRAM = gpuRequired ? 2 : 0;
    } else if (sizeInGB < 3) {
      minRAM = 8;
      minVRAM = gpuRequired ? 4 : 0;
    } else if (sizeInGB < 7) {
      minRAM = 16;
      minVRAM = gpuRequired ? 6 : 0;
    } else if (sizeInGB < 15) {
      minRAM = 32;
      minVRAM = gpuRequired ? 8 : 0;
    } else {
      minRAM = 64;
      minVRAM = gpuRequired ? 12 : 0;
    }

    return {
      minRAM,
      minVRAM: gpuRequired ? minVRAM : undefined,
      minStorage,
      gpuRequired,
    };
  }

  private async checkCompatibility(
    model: HFModel,
    systemInfo: any
  ): Promise<ModelCompatibility> {
    const estimatedSize = this.estimateModelSize(model);
    const requirements = this.getModelRequirements(model, estimatedSize);

    if (!systemInfo || !systemInfo.memory) {
      return {
        compatible: true,
        score: 50,
        reasons: ['System info missing'],
        requirements,
      };
    }

    // Base compatibility logic remains for speed
    const systemRAM = systemInfo.memory.total / (1024 ** 3);
    const systemStorage = systemInfo.storage.free / (1024 ** 3);

    let score = 100;
    const reasons: string[] = [];

    if (requirements.minRAM && systemRAM < requirements.minRAM) {
      score -= 20;
      reasons.push(`${requirements.minRAM}GB RAM recommended, you have ${systemRAM.toFixed(1)} GB`);
    }

    if (requirements.minStorage && systemStorage < requirements.minStorage) {
      score -= 40;
      reasons.push(`Insufficient storage: target ${requirements.minStorage.toFixed(1)} GB, free ${systemStorage.toFixed(1)} GB`);
    }

    return {
      compatible: score > 40,
      score: Math.max(0, score),
      reasons,
      requirements,
    };
  }

  /**
   * AI-driven verification of model suitability for system specs
   */
  private async aiVerifySuitability(
    models: ModelSearchResult[],
    _systemInfo: any,
    _query: string
  ): Promise<ModelSearchResult[]> {
    // AI suitability verification removed as part of modular cleanup
    return models;
  }

  /**
   * Search models on Hugging Face
   */
  async searchModels(params: SearchParams, userId: string): Promise<SearchResponse> {
    try {
      // Get system info for compatibility checking
      const systemInfo = await systemService.getLatestSystemInfo(userId);

      // Analyze query to detect task
      const detectedTask = await this.analyzeSearchQuery(params.query);

      // Fetch models from HF
      const fetchLimit = params.limit || 100;

      // Build HF API request
      const hfParams: any = {
        limit: fetchLimit,
        full: true,
        config: true,
      };

      // Add task filter if detected (this is the main search criteria)
      if (detectedTask) {
        hfParams.filter = detectedTask; // Use filter parameter for pipeline tags
      } else {
        // If no task detected, use the query as search term
        hfParams.search = params.query;
      }

      // Add additional filters
      if (params.filter?.library) {
        hfParams.library = params.filter.library;
      }

      // Add sort
      if (params.sort) {
        hfParams.sort = params.sort === 'recent' ? 'lastModified' : params.sort;
        hfParams.direction = -1; // Descending
      }

      console.log('Fetching from HF with params:', hfParams);

      // Fetch models from HF API with timeout and error handling
      const response = await axios.get(`${HF_API_BASE}/models`, {
        params: hfParams,
        timeout: 300000, // 5 minute timeout
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'OLAI/1.0'
        }
      });
      const models: HFModel[] = response.data;

      console.log(`Fetched ${models.length} models from Hugging Face`);

      if (models.length === 0) {
        return {
          models: [],
          totalCount: 0,
          page: 1,
          totalPages: 0,
          detectedTask,
          systemSpecs: systemInfo ? {
            cpu: {
              cores: systemInfo.cpu.cores,
              model: systemInfo.cpu.model,
            },
            ram: {
              total: systemInfo.memory.total,
              available: systemInfo.memory.free,
            },
            ...(systemInfo.gpu ? {
              gpu: {
                model: systemInfo.gpu.model,
                vram: systemInfo.gpu.memory,
              },
            } : {}),
            storage: {
              available: systemInfo.storage.free,
            },
          } : {
            cpu: { cores: 0, model: 'Unknown' },
            ram: { total: 0, available: 0 },
            storage: { available: 0 },
          },
        };
      }

      // Check compatibility for each model
      let modelsWithCompatibility = await Promise.all(
        models.map(async (model) => {
          const compatibility = systemInfo ? await this.checkCompatibility(model, systemInfo) : {
            compatible: true,
            score: 50,
            reasons: ['System info not available'],
            requirements: this.getModelRequirements(model, this.estimateModelSize(model))
          };
          const estimatedSize = this.estimateModelSize(model);

          return {
            ...model,
            compatibility,
            estimatedSize,
          } as ModelSearchResult;
        })
      );

      // AI-driven ranking for the top results
      if (systemInfo) {
        modelsWithCompatibility = await this.aiVerifySuitability(modelsWithCompatibility, systemInfo, params.query);
      }

      // Sort by compatibility score (compatible models first, then by score)
      modelsWithCompatibility.sort((a, b) => {
        if (a.compatibility.compatible && !b.compatibility.compatible) return -1;
        if (!a.compatibility.compatible && b.compatibility.compatible) return 1;
        return b.compatibility.score - a.compatibility.score;
      });

      // Paginate the results
      const page = params.page || 1;
      const limit = params.limit || 20;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedModels = modelsWithCompatibility.slice(startIndex, endIndex);

      const totalCount = modelsWithCompatibility.length;
      const totalPages = Math.ceil(totalCount / limit);

      console.log(`Returning page ${page}/${totalPages} with ${paginatedModels.length} models`);

      return {
        models: paginatedModels,
        totalCount,
        page,
        totalPages,
        detectedTask,
        systemSpecs: systemInfo ? {
          cpu: {
            cores: systemInfo.cpu.cores,
            model: systemInfo.cpu.model,
          },
          ram: {
            total: systemInfo.memory.total,
            available: systemInfo.memory.free,
          },
          gpu: systemInfo.gpu ? {
            model: systemInfo.gpu.model,
            vram: systemInfo.gpu.memory,
          } : undefined,
          storage: {
            available: systemInfo.storage.free,
          },
        } : {
          cpu: { cores: 0, model: 'Unknown' },
          ram: { total: 0, available: 0 },
          storage: { available: 0 },
        },
      };
    } catch (error) {
      console.error('Error searching Hugging Face models:', error);
      throw new Error('Failed to search models');
    }
  }

  /**
   * Get detailed model information
   */
  async getModelDetails(modelId: string): Promise<HFModel> {
    try {
      const response = await axios.get(`${HF_API_BASE}/models/${modelId}`, {
        params: { full: true, config: true },
      });
      return response.data;
    } catch (error) {
      console.error(`Error fetching model ${modelId}:`, error);
      throw new Error('Failed to fetch model details');
    }
  }
}


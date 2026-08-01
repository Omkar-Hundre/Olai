import natural from 'natural';
import fs from 'fs';
import path from 'path';
import { prisma } from '../db/client';

/**
 * Local NLP Service for Intent Classification
 * Uses Natural library with Naive Bayes classifier
 * Model is saved locally and reused across sessions
 */

const MODEL_DIR = path.join(process.cwd(), 'models');
const MODEL_PATH = path.join(MODEL_DIR, 'intent-classifier.json');

// Training data for intent classification
const TRAINING_DATA = [
  // Text-to-Image
  { text: 'generate image from text', intent: 'text-to-image' },
  { text: 'create picture from description', intent: 'text-to-image' },
  { text: 'make image from words', intent: 'text-to-image' },
  { text: 'text to image', intent: 'text-to-image' },
  { text: 'draw picture from text', intent: 'text-to-image' },
  { text: 'ai art generator', intent: 'text-to-image' },
  { text: 'stable diffusion model', intent: 'text-to-image' },
  { text: 'convert text into image', intent: 'text-to-image' },
  
  // Image-to-Text
  { text: 'image to text', intent: 'image-to-text' },
  { text: 'describe image', intent: 'image-to-text' },
  { text: 'image caption generator', intent: 'image-to-text' },
  { text: 'convert image to text', intent: 'image-to-text' },
  { text: 'image should be converted in text', intent: 'image-to-text' },
  { text: 'generate captions from image', intent: 'image-to-text' },
  { text: 'read text from image', intent: 'image-to-text' },
  { text: 'ocr model', intent: 'image-to-text' },
  { text: 'explain what is in image', intent: 'image-to-text' },
  
  // Text Generation
  { text: 'generate text', intent: 'text-generation' },
  { text: 'help me write', intent: 'text-generation' },
  { text: 'complete my sentence', intent: 'text-generation' },
  { text: 'writing assistant', intent: 'text-generation' },
  { text: 'essay writer', intent: 'text-generation' },
  { text: 'story generator', intent: 'text-generation' },
  { text: 'chatbot model', intent: 'text-generation' },
  { text: 'language model', intent: 'text-generation' },
  
  // Translation
  { text: 'translate text', intent: 'translation' },
  { text: 'english to spanish', intent: 'translation' },
  { text: 'language translator', intent: 'translation' },
  { text: 'convert language', intent: 'translation' },
  { text: 'translate english to french', intent: 'translation' },
  
  // Speech-to-Text
  { text: 'speech to text', intent: 'automatic-speech-recognition' },
  { text: 'voice to text', intent: 'automatic-speech-recognition' },
  { text: 'transcribe audio', intent: 'automatic-speech-recognition' },
  { text: 'convert voice to text', intent: 'automatic-speech-recognition' },
  { text: 'dictation model', intent: 'automatic-speech-recognition' },
  
  // Text-to-Speech
  { text: 'text to speech', intent: 'text-to-speech' },
  { text: 'read text aloud', intent: 'text-to-speech' },
  { text: 'voice generator', intent: 'text-to-speech' },
  { text: 'text to voice', intent: 'text-to-speech' },
  { text: 'narration model', intent: 'text-to-speech' },
  
  // Summarization
  { text: 'summarize text', intent: 'summarization' },
  { text: 'make summary', intent: 'summarization' },
  { text: 'shorten text', intent: 'summarization' },
  { text: 'text summarizer', intent: 'summarization' },
  
  // Question Answering
  { text: 'answer question', intent: 'question-answering' },
  { text: 'question answering model', intent: 'question-answering' },
  { text: 'find answer', intent: 'question-answering' },
  
  // Text Classification
  { text: 'classify text', intent: 'text-classification' },
  { text: 'sentiment analysis', intent: 'text-classification' },
  { text: 'detect emotion', intent: 'text-classification' },
  { text: 'categorize text', intent: 'text-classification' },
  
  // Image Classification
  { text: 'classify image', intent: 'image-classification' },
  { text: 'recognize image', intent: 'image-classification' },
  { text: 'identify object in image', intent: 'image-classification' },
  { text: 'what is this image', intent: 'image-classification' },
  
  // Object Detection
  { text: 'detect objects', intent: 'object-detection' },
  { text: 'find objects in image', intent: 'object-detection' },
  { text: 'object detection model', intent: 'object-detection' },
  { text: 'locate objects', intent: 'object-detection' },
  
  // Image Segmentation
  { text: 'segment image', intent: 'image-segmentation' },
  { text: 'separate objects in image', intent: 'image-segmentation' },
  { text: 'image segmentation', intent: 'image-segmentation' },
  
  // Text-to-Video
  { text: 'generate video from text', intent: 'text-to-video' },
  { text: 'text to video', intent: 'text-to-video' },
  { text: 'create video', intent: 'text-to-video' },
  
  // Image-to-Image
  { text: 'transform image', intent: 'image-to-image' },
  { text: 'style transfer', intent: 'image-to-image' },
  { text: 'edit image', intent: 'image-to-image' },
  { text: 'image to image', intent: 'image-to-image' },
];

export class NLPService {
  private classifier: natural.BayesClassifier;
  private tokenizer: natural.WordTokenizer;
  private isInitialized: boolean = false;

  constructor() {
    this.classifier = new natural.BayesClassifier();
    this.tokenizer = new natural.WordTokenizer();
  }

  /**
   * Initialize the NLP service - load or train the model
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    // Ensure models directory exists
    if (!fs.existsSync(MODEL_DIR)) {
      fs.mkdirSync(MODEL_DIR, { recursive: true });
      console.log(`[NLP] Created models directory: ${MODEL_DIR}`);
    }

    // Try to load existing model
    if (fs.existsSync(MODEL_PATH)) {
      try {
        const modelData = fs.readFileSync(MODEL_PATH, 'utf8');
        // @ts-ignore - natural.BayesClassifier.restore has incorrect type definitions
        natural.BayesClassifier.restore(JSON.parse(modelData), (err: Error | null, classifier: any) => {
          if (err) {
            console.error('[NLP] Error loading model:', err);
            this.trainModel();
          } else {
            this.classifier = classifier as natural.BayesClassifier;
            console.log('[NLP] ✅ Loaded existing intent classifier model');
          }
        });
      } catch (error) {
        console.error('[NLP] Error reading model file:', error);
        this.trainModel();
      }
    } else {
      // Train new model
      this.trainModel();
    }

    this.isInitialized = true;
  }

  /**
   * Train the classifier with training data
   */
  private async trainModel(): Promise<void> {
    console.log('[NLP] Training new intent classifier...');

    // Add training data
    TRAINING_DATA.forEach(({ text, intent }) => {
      this.classifier.addDocument(text, intent);
    });

    // Train the classifier
    this.classifier.train();

    // Save the model
    try {
      const modelData = JSON.stringify(this.classifier);
      fs.writeFileSync(MODEL_PATH, modelData, 'utf8');
      console.log('[NLP] ✅ Trained and saved intent classifier model');
      console.log(`[NLP] Model saved to: ${MODEL_PATH}`);

      // Register model in database for all users
      // TODO: Uncomment after Prisma client is regenerated
      // await this.registerModelInDatabase();
    } catch (error) {
      console.error('[NLP] Error saving model:', error);
    }
  }

  /**
   * Register the NLP model in the database for all users
   */
  private async registerModelInDatabase(): Promise<void> {
    try {
      // Get all users
      const users = await prisma.user.findMany({
        select: { id: true },
      });

      const modelStats = fs.statSync(MODEL_PATH);
      const modelSize = modelStats.size;

      // Register model for each user
      for (const user of users) {
        await prisma.downloadedModel.upsert({
          where: {
            userId_modelId: {
              userId: user.id,
              modelId: 'nlp-intent-classifier',
            },
          },
          create: {
            userId: user.id,
            modelId: 'nlp-intent-classifier',
            modelName: 'Intent Classifier (NLP)',
            modelType: 'nlp',
            provider: 'local',
            description: 'Local NLP model for understanding user search queries and detecting intent',
            task: 'text-classification',
            size: BigInt(modelSize),
            localPath: MODEL_PATH,
            fileName: 'intent-classifier.json',
            status: 'active',
            isSystemModel: true,
            metadata: JSON.stringify({
              version: '1.0.0',
              library: 'natural',
              algorithm: 'naive-bayes',
              trainingDataSize: TRAINING_DATA.length,
            }),
          },
          update: {
            size: BigInt(modelSize),
            status: 'active',
            updatedAt: new Date(),
          },
        });
      }

      console.log(`[NLP] ✅ Registered model in database for ${users.length} user(s)`);
    } catch (error) {
      console.error('[NLP] Error registering model in database:', error);
    }
  }

  /**
   * Preprocess query using compromise for better understanding
   */
  private preprocessQuery(query: string): string {
    // Remove common filler words but keep the structure
    const fillerWords = ['should', 'be', 'can', 'will', 'the', 'a', 'an', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'for', 'of', 'with'];

    const words = query.toLowerCase().split(/\s+/);
    const filtered = words.filter(word => !fillerWords.includes(word));

    // Return filtered query, or original if too short
    return filtered.length > 0 ? filtered.join(' ') : query;
  }

  /**
   * Classify user query to detect intent
   */
  classifyIntent(query: string): { intent: string; confidence: number } | null {
    if (!this.isInitialized) {
      console.warn('[NLP] Service not initialized, initializing now...');
      this.initialize();
    }

    try {
      const lowerQuery = query.toLowerCase();

      // Keyword-based detection for exact matches (before ML classification)
      const keywordMatches: { [key: string]: string[] } = {
        'text2text-generation': ['text to text', 'text2text', 'text-to-text', 'text 2 text'],
        'fill-mask': ['fill mask', 'fill-mask', 'mask filling', 'masked language'],
        'token-classification': ['token classification', 'ner', 'named entity', 'entity recognition'],
        'sentence-similarity': ['sentence similarity', 'semantic similarity', 'text similarity'],
        'zero-shot-classification': ['zero shot', 'zero-shot', 'zeroshot classification'],
        'conversational': ['conversational', 'chatbot', 'dialogue', 'conversation'],
        'table-question-answering': ['table question', 'table qa', 'tabular question'],
        'feature-extraction': ['feature extraction', 'embeddings', 'vector representation'],
      };

      // Check for keyword matches
      for (const [task, keywords] of Object.entries(keywordMatches)) {
        for (const keyword of keywords) {
          if (lowerQuery.includes(keyword)) {
            console.log(`[NLP] Keyword match: "${query}" -> ${task} (confidence: 1.00)`);
            return { intent: task, confidence: 1.0 };
          }
        }
      }

      // Preprocess query for ML classification
      const processed = this.preprocessQuery(lowerQuery);

      // Get classifications with confidence scores
      const classifications = this.classifier.getClassifications(processed);
      
      if (classifications.length === 0) {
        return null;
      }

      // Get top classification
      const topClassification = classifications[0];
      
      console.log(`[NLP] Query: "${query}"`);
      console.log(`[NLP] Processed: "${processed}"`);
      console.log(`[NLP] Detected intent: ${topClassification.label} (confidence: ${topClassification.value.toFixed(2)})`);
      
      // Only return if confidence is above threshold
      if (topClassification.value > 0.5) {
        return {
          intent: topClassification.label,
          confidence: topClassification.value,
        };
      }

      return null;
    } catch (error) {
      console.error('[NLP] Error classifying intent:', error);
      return null;
    }
  }

  /**
   * Get model information
   */
  getModelInfo(): { path: string; exists: boolean; size?: number } {
    const exists = fs.existsSync(MODEL_PATH);
    let size: number | undefined;

    if (exists) {
      const stats = fs.statSync(MODEL_PATH);
      size = stats.size;
    }

    return {
      path: MODEL_PATH,
      exists,
      size,
    };
  }
}

// Export singleton instance
export const nlpService = new NLPService();


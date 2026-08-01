import { api } from '@/lib/axios';

export interface HuggingFaceInferenceRequest {
  modelId: string;
  apiToken?: string;
  inputs: any; // Can be string, array, object, image (base64), etc.
  parameters?: {
    temperature?: number;
    max_length?: number;
    max_new_tokens?: number;
    top_p?: number;
    top_k?: number;
    repetition_penalty?: number;
    return_full_text?: boolean;
    num_return_sequences?: number;
    do_sample?: boolean;
    [key: string]: any;
  };
  options?: {
    wait_for_model?: boolean;
    use_cache?: boolean;
    [key: string]: any;
  };
}

export interface HuggingFaceInferenceResponse {
  success: boolean;
  data?: any;
  error?: string;
  executionTime?: number;
  modelInfo?: {
    modelId: string;
    task?: string;
  };
}

export class HuggingFaceInferenceService {
  static async process(payload: HuggingFaceInferenceRequest): Promise<HuggingFaceInferenceResponse> {
    try {
      const { data } = await api.post<HuggingFaceInferenceResponse>('/api/tasks/execute', {
        type: 'ai.huggingface',
        payload
      });
      return data;
    } catch (error: any) {
      // Extract more specific error message from backend response
      let errorMessage = 'Hugging Face inference failed';

      if (error.response) {
        // Server responded with error status
        errorMessage = error.response.data?.error || error.response.data?.message || `Request failed with status ${error.response.status}`;
      } else if (error.request) {
        // Request was made but no response received (network error)
        if (error.code === 'ECONNABORTED') {
          errorMessage = 'Request timeout: The inference took too long. Try a smaller model or simpler input.';
        } else if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
          errorMessage = 'Network error: Unable to connect to the server. Please check your connection and ensure the backend is running.';
        } else {
          errorMessage = `Network error: ${error.message || 'Unable to connect to the server'}`;
        }
      } else {
        // Error setting up the request
        errorMessage = error.message || 'Failed to process Hugging Face inference request';
      }

      return { success: false, error: errorMessage };
    }
  }

  static formatResult(result: HuggingFaceInferenceResponse): string {
    const lines: string[] = [];

    if (!result.success) {
      lines.push('=== Hugging Face Inference ===');
      lines.push(`Status: Error`);
      if (result.error) {
        lines.push(`Error: ${result.error}`);
      }
      if (result.executionTime) {
        lines.push(`Execution Time: ${result.executionTime}ms`);
      }
      return lines.join('\n');
    }

    lines.push('=== Hugging Face Inference ===');
    lines.push(`Status: Success ✓`);
    if (result.modelInfo?.modelId) {
      lines.push(`Model: ${result.modelInfo.modelId}`);
    }
    if (result.executionTime) {
      lines.push(`Execution Time: ${result.executionTime}ms`);
    }
    lines.push('');

    if (result.data !== undefined && result.data !== null) {
      if (typeof result.data === 'string') {
        lines.push(`Output: ${result.data}`);
      } else if (Array.isArray(result.data)) {
        // Check if this is a fill-mask result (has sequence, score, token_str)
        const firstItem = result.data[0];
        if (firstItem && typeof firstItem === 'object' && 'sequence' in firstItem && 'score' in firstItem) {
          // Format fill-mask results nicely
          lines.push('Top Predictions:');
          result.data.slice(0, 10).forEach((item: any, index: number) => {
            const score = item.score ? (item.score * 100).toFixed(2) : '0.00';
            const token = item.token_str || item.token || 'N/A';
            const sequence = item.sequence || 'N/A';
            lines.push(`  ${index + 1}. "${sequence}" (${score}% confidence)`);
            if (token !== sequence) {
              lines.push(`     Predicted word: "${token}"`);
            }
          });
          if (result.data.length > 10) {
            lines.push(`  ... and ${result.data.length - 10} more predictions`);
          }
        } else {
          // Regular array output
          lines.push('Output:');
          result.data.forEach((item, index) => {
            lines.push(`  [${index}]: ${JSON.stringify(item, null, 2)}`);
          });
        }
      } else if (typeof result.data === 'object') {
        lines.push('Output:');
        lines.push(JSON.stringify(result.data, null, 2));
      } else {
        lines.push(`Output: ${String(result.data)}`);
      }
    }

    return lines.join('\n');
  }

  static formatResultAsJSON(result: HuggingFaceInferenceResponse) {
    return {
      ...result,
      formatted: {
        success: result.success,
        data: result.data,
        executionTime: result.executionTime,
        error: result.error,
        modelInfo: result.modelInfo,
      },
    };
  }
}


import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
import { HuggingFaceInferenceService } from './huggingFaceInference.service';

export const metadata: NodeDefinition = {
    id: 'huggingface-inference',
    label: 'Hugging Face Inference',
    category: 'AI',
    icon: '🤗',
    description: 'Run inference with any Hugging Face model (local or API)',
    inputs: [
        { name: 'text', type: 'text', description: 'Text input' },
        { name: 'files', type: 'any', description: 'Media file inputs' },
    ],
    outputs: [
        { name: 'text', type: 'text', description: 'Model output as text' },
        { name: 'files', type: 'any', description: 'Generated files' },
        { name: 'data', type: 'json', description: 'Structured result data' },
    ],
    settingsSchema: [
        { key: 'modelId', label: 'Model', type: 'text', default: '', placeholder: 'Select or type a model ID', description: 'Hugging Face model ID' },
        {
            key: 'task', label: 'Task', type: 'select', default: 'text-generation', options: [
                { label: 'Text Generation', value: 'text-generation' },
                { label: 'Text Classification', value: 'text-classification' },
                { label: 'Token Classification', value: 'token-classification' },
                { label: 'Question Answering', value: 'question-answering' },
                { label: 'Summarization', value: 'summarization' },
                { label: 'Translation', value: 'translation' },
                { label: 'Image Classification', value: 'image-classification' },
                { label: 'Object Detection', value: 'object-detection' },
                { label: 'Speech Recognition', value: 'automatic-speech-recognition' },
                { label: 'Text to Speech', value: 'text-to-speech' },
            ]
        },
        { key: 'maxTokens', label: 'Max Tokens', type: 'number', default: 256, min: 1, max: 4096, group: 'Generation' },
        { key: 'temperature', label: 'Temperature', type: 'slider', default: 0.7, min: 0, max: 2, step: 0.1, group: 'Generation' },
    ],
    requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, nodeData, { addActivity }) => {
    const s = { ...nodeData.settings, ...settings };
    const modelId = s.modelId || '';
    if (!modelId) throw new Error('Model ID is required for Hugging Face Inference');

    const inputText = input?.text || nodeData.input?.text || '';
    const inputFiles = input?.files || nodeData.input?.files || [];

    let inputs: any = inputText;
    if (inputFiles.length > 0) {
        const file = inputFiles[0];
        if (file.url) {
            const response = await fetch(file.url);
            const blob = await response.blob();
            const buffer = await blob.arrayBuffer();
            inputs = btoa(new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), ''));
        }
    }

    const result = await HuggingFaceInferenceService.process({
        modelId,
        inputs,
        apiToken: s.apiToken,
        parameters: s.parameters || {},
    });

    if (!result.success) throw new Error(result.error || 'Inference failed');

    const formattedText = HuggingFaceInferenceService.formatResult(result);

    addActivity({
        type: 'activity',
        title: 'Hugging Face Inference',
        description: `${modelId} - Success`,
        status: 'completed',
    });

    return {
        text: formattedText,
        files: [], // HF inference usually returns text or data, add files if they exist in result
        data: result.data,
    };
};

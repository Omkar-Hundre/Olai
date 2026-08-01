/**
 * Image Generation Node — Frontend
 *
 * Backend-delegated node. Uses /v1/execute with chat_create_image action
 * to trigger the web UI's image generation mode in ChatGPT or Gemini.
 */
import { NodeDefinition, NodeSettingsField } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

export { default as ConfigPanel } from './ConfigPanel';

export const metadata: NodeDefinition = {
  id: 'ai.image-generation',
  label: 'Image Generation',
  category: 'AI',
  icon: '🎨',
  description: 'Generate images using ChatGPT or Gemini via web UI automation.',
  inputs: [
    { name: 'input', type: 'any', required: false, description: 'Trigger/Prompt input from upstream node' },
    { name: 'files', type: 'document', required: false, description: 'Reference images from upstream' },
  ],
  outputs: [
    { name: 'response', type: 'text', description: 'Raw text response from the model' },
    { name: 'images', type: 'image', description: 'Generated images' },
    { name: 'json', type: 'json', description: 'Any parsed JSON from the response' },
  ],
  settingsSchema: [
    {
      key: 'model',
      label: 'Model',
      type: 'select',
      default: 'chatgpt',
      description: 'Which AI model to use for image generation',
      options: [
        { label: 'ChatGPT (DALL·E)', value: 'chatgpt' },
        { label: 'Gemini (Imagen)', value: 'gemini' },
      ],
    },
    {
      key: 'prompt',
      label: 'Prompt',
      type: 'textarea',
      default: '',
      placeholder: 'Describe the image you want to generate...',
      description: 'The text prompt describing the image to generate.',
    },
  ] as NodeSettingsField[],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
  const model = settings.model || 'chatgpt';

  addActivity({
    type: 'activity',
    title: 'Image Generation',
    description: `Generating image with ${model} (via web UI menu)...`,
    status: 'info',
  });

  try {
    // Merge file sources and deduplicate
    const allFiles = [
      ...(input?.files || []),
      ...(settings?.attachedFiles || [])
    ];

    // Deduplicate by filePath (primary), url (secondary), or name+size (fallback)
    const files = allFiles.filter((file, index, self) =>
      index === self.findIndex((f) => (
        (f.filePath && f.filePath === file.filePath) ||
        (f.url && f.url === file.url) ||
        (f.name === file.name && f.size === file.size)
      ))
    );

    // Aggregate potential prompt sources
    let promptText = input?.prompt || input?.text || settings?.prompt || '';

    // Append mandatory system instruction to ensure image-only output
    const systemInstruction = "\n\nGenerate an image only at any cost and no text with it, just an image only!!";
    promptText = promptText.trim() + systemInstruction;

    const { data } = await api.post('/api/tasks/execute', {
      type: 'ai.image-generation',
      payload: {
        settings,
        files,
        text: promptText,
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Image generation failed');
    }

    addActivity({
      type: 'activity',
      title: 'Image Generation',
      description: `Image generated successfully via ${model}.`,
      status: 'completed',
    });

    return {
      text: data.data?.text || '',
      files: data.files || [],
      data: data.data,
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'Image Generation Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

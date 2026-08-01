import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

export { default as ConfigPanel } from './ConfigPanel';

export const metadata: NodeDefinition = {
  id: 'ai.video-generation',
  label: 'Video Generation',
  category: 'AI',
  icon: '🎬',
  description: `Generate videos using Gemini (Veo) with text prompts and optional reference images.`,
  inputs: [
    { name: "text", type: "text", required: false, description: "Trigger/Prompt input from upstream node" },
    { name: "files", type: "document", required: false, description: "Reference images from upstream for video generation" }
  ],
  outputs: [
    { name: "text", type: "text", description: "Raw text response from the model" },
    { name: "files", type: "video", description: "Generated videos" },
    { name: "data", type: "json", description: "Any parsed JSON from the response" }
  ],
  settingsSchema: [
    {
      "key": "prompt",
      "label": "Prompt",
      "type": "textarea",
      "default": "",
      "placeholder": "Describe the video you want to generate...",
      "description": "The text prompt describing the video to generate."
    }
  ],
  requiresInput: false
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
  addActivity({
    type: 'activity',
    title: 'Video Generation',
    description: `Generating video with Gemini (via web UI)...`,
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
    const promptText = input?.prompt || input?.text || settings?.prompt || '';

    const { data } = await api.post('/api/tasks/execute', {
      type: 'ai.video-generation',
      payload: {
        settings,
        files,
        text: promptText,
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Video generation failed');
    }

    addActivity({
      type: 'activity',
      title: 'Video Generation',
      description: `Video generated successfully via Gemini.`,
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
      title: 'Video Generation Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

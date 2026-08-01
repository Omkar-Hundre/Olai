/**
 * Claude Node — Frontend
 *
 * This is a "backend-delegated" node. The executor forwards requests
 * to POST /api/tasks/execute → ClaudeHandler.
 */
import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export the custom config panel so the generic panel system can render it
export { default as ConfigPanel } from './ConfigPanel.tsx';

export const metadata: NodeDefinition = {
  id: 'ai.claude',
  label: 'Claude',
  category: 'AI',
  icon: '🤖',
  description: `Interact with Claude for chat completions with multi-modal support.`,
  inputs: [
    { name: "trigger", type: "any", required: false, description: "Trigger execution from upstream" },
    { name: "prompt", type: "text", required: false, description: "Dynamic prompt input" },
    { name: "files", type: "document", required: false, description: "Dynamic file inputs" }
  ],
  outputs: [
    { name: "text", type: "text", description: "The raw text response from Claude" },
    { name: "files", type: "image", description: "Array of images extracted from response" },
    { name: "data", type: "json", description: "Complete result object for advanced templates" },
    { name: "json", type: "json", description: "Parsed JSON object if output contains a markdown JSON block (legacy)" },
  ],
  settingsSchema: [
    {
      key: "prompt",
      label: "Prompt",
      type: "textarea",
      default: "",
      placeholder: "Ask Claude something...",
      description: "The text prompt to send to the Claude model."
    }
  ],
  requiresInput: false
};

export const actionFieldMap: Record<string, string[]> = {
  chat: ['prompt']
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
  addActivity({
    type: 'activity',
    title: 'Claude',
    description: `Executing Chat Completion`,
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

    // Construct the prompt intelligently
    let promptText = settings?.prompt || '';
    if (input?.text) {
      if (promptText) {
        // If we have both, treat input.text as context or data for the prompt
        promptText = `${promptText}\n\n[Input Content]:\n${input.text}`;
      } else {
        // Fallback to input.text if no prompt is set
        promptText = input.text;
      }
    }

    const { data } = await api.post('/api/tasks/execute', {
      type: 'ai.claude',
      payload: {
        settings,
        files: files,
        text: promptText,
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Claude automation failed');
    }

    addActivity({
      type: 'activity',
      title: 'Claude',
      description: `Completion finished successfully.`,
      status: 'completed',
    });

    return {
      text: data.data?.text || JSON.stringify(data.data, null, 2),
      files: data.files || [],
      data: data.data,
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'Claude Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

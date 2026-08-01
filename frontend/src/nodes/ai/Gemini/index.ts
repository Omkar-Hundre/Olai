/**
 * Gemini Node — Frontend
 *
 * Exposes Gemini-specific actions that are NOT covered by the dedicated
 * Image Generation or Video Generation nodes:
 *   - chat              → General multimodal chat
 *   - chat_deep_research → Deep research mode
 *   - chat_create_audio → Audio generation
 *
 * The executor forwards all requests to POST /api/tasks/execute → GeminiHandler.
 */
import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export the custom config panel
export { default as ConfigPanel } from './ConfigPanel';

export const metadata: NodeDefinition = {
    id: 'ai.gemini',
    label: 'Gemini',
    category: 'AI',
    icon: '✨',
    description: `Chat, Deep Research & Audio Generation powered by Google Gemini.`,
    inputs: [
        { name: "trigger", type: "any", required: false, description: "Trigger execution from upstream" },
        { name: "prompt", type: "text", required: false, description: "Dynamic prompt input" },
        { name: "files", type: "document", required: false, description: "Dynamic file inputs" }
    ],
    outputs: [
        { name: "text", type: "text", description: "The raw text response from Gemini" },
        { name: "files", type: "image", description: "Array of images extracted from response" },
        { name: "data", type: "json", description: "Complete result object for advanced templates" },
        { name: "json", type: "json", description: "Parsed JSON object if output contains a markdown JSON block (legacy)" },
    ],
    settingsSchema: [
        {
            key: "action",
            label: "Action",
            type: "select",
            default: "chat",
            options: [
                { label: "Chat", value: "chat" },
                { label: "Deep Research", value: "chat_deep_research" },
                { label: "Audio Generation", value: "chat_create_audio" }
            ],
            description: "The Gemini feature to use."
        },
        {
            key: "prompt",
            label: "Prompt",
            type: "textarea",
            default: "",
            placeholder: "Ask Gemini something...",
            description: "The text prompt to send."
        }
    ],
    requiresInput: false
};

/**
 * Which settings fields are relevant per action.
 * The ConfigPanel uses this to show/hide fields dynamically.
 */
export const actionFieldMap: Record<string, string[]> = {
    chat: ['prompt', 'attachedFiles'],
    chat_deep_research: ['prompt'],
    chat_create_audio: ['prompt'],
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
    const action = settings?.action || 'chat';

    const actionLabels: Record<string, string> = {
        chat: 'Chat',
        chat_deep_research: 'Deep Research',
        chat_create_audio: 'Audio Generation',
    };

    addActivity({
        type: 'activity',
        title: 'Gemini',
        description: `Executing ${actionLabels[action] || action}`,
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
            type: 'ai.gemini',
            payload: {
                settings: { ...settings, action },
                files,
                text: promptText,
            },
        });

        if (!data.success) {
            throw new Error(data.error || 'Gemini automation failed');
        }

        addActivity({
            type: 'activity',
            title: 'Gemini',
            description: `${actionLabels[action] || action} completed successfully.`,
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
            title: 'Gemini Error',
            description: msg,
            status: 'error',
        });
        throw new Error(msg);
    }
};

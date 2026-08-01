import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export the custom config panel so the generic panel system can render it
export { default as ConfigPanel } from './ConfigPanel.tsx';

export const metadata: NodeDefinition = {
  id: 'processing.delay',
  label: 'Delay',
  category: 'Processing',
  icon: '⏳',
  description: `Wait for a specified duration before forwarding input to next nodes.`,
  inputs: [
    { name: "text", type: "text", description: "Text to forward after delay" },
    { name: "files", type: "any", description: "Files to forward after delay" }
  ],
  outputs: [
    { name: "text", type: "text", description: "Forwarded text" },
    { name: "files", type: "any", description: "Forwarded files" },
    { name: "data", type: "json", description: "Forwarded data object" }
  ],
  settingsSchema: [
    {
      "key": "delayValue",
      "label": "Delay Value",
      "type": "number",
      "default": 2,
      "description": "The amount of time to wait."
    },
    {
      "key": "delayUnit",
      "label": "Unit",
      "type": "select",
      "default": "s",
      "options": [
        { "label": "Milliseconds (ms)", "value": "ms" },
        { "label": "Seconds (s)", "value": "s" },
        { "label": "Minutes (min)", "value": "min" },
        { "label": "Hours (hr)", "value": "hour" },
        { "label": "Days (d)", "value": "day" }
      ]
    }
  ],
  requiresInput: false
};

const unitMultipliers: Record<string, number> = {
  ms: 1,
  s: 1000,
  min: 60 * 1000,
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
  const value = settings?.delayValue ?? 2;
  const unit = settings?.delayUnit || 's';
  const multiplier = unitMultipliers[unit] || 1000;
  const totalMs = Math.round(value * multiplier);

  addActivity({
    type: 'activity',
    title: 'Delay',
    description: `Waiting for ${value} ${unit} (${totalMs}ms)...`,
    status: 'info',
  });

  try {
    const attachedFiles = settings?.attachedFiles || [];
    const mergedFiles = [...(input?.files || []), ...attachedFiles];

    const { data } = await api.post('/api/tasks/execute', {
      type: 'processing.delay',
      payload: {
        input,
        settings: {
          ...settings,
          delayMs: totalMs // Standardized unit for backend
        },
        files: mergedFiles
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Delay execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'Delay',
      description: `Execution resumed.`,
      status: 'completed',
    });

    // Return the data exactly as the backend returned it
    // The backend returns { output: input, ...payload } in data.data
    // result should prioritize what the backend returned, but fallback to input
    const result = data.data?.output || data.data?.input || input;

    return {
      text: result?.text || (typeof result === 'string' ? result : undefined),
      files: result?.files || mergedFiles,
      data: result?.data || result
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'Delay Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

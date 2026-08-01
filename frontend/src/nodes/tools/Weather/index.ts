import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

// Action → visible fields mapping
export const actionFieldMap: Record<string, string[]> = {
  "current": [
    "city",
    "units"
  ],
  "forecast": [
    "city",
    "units"
  ]
};

export const metadata: NodeDefinition = {
  id: 'tools.weather',
  label: 'Weather Lookup',
  category: 'Tools',
  icon: '🌤️',
  description: `Get current weather for any city using wttr.in (no API key needed)`,
  inputs: [
    { name: 'input', type: 'any', description: 'Incoming data from upstream nodes' },
  ],
  outputs: [
    { name: 'text', type: 'text', description: 'Weather summary text' },
    { name: 'files', type: 'any', description: 'Files from the result' },
    { name: 'data', type: 'json', description: 'Complete weather data object' },
  ],
  settingsSchema: [
  {
    "key": "action",
    "label": "Action",
    "type": "select",
    "default": "current",
    "options": [
      {
        "label": "Current Weather",
        "value": "current"
      },
      {
        "label": "3-Day Forecast",
        "value": "forecast"
      }
    ],
    "description": "Select which action to perform"
  },
  {
    "key": "city",
    "label": "City",
    "type": "text",
    "default": "Mumbai",
    "placeholder": "Enter city name",
    "description": ""
  },
  {
    "key": "units",
    "label": "Units",
    "type": "select",
    "default": "metric",
    "placeholder": "",
    "description": "",
    "options": [
      {
        "label": "Metric (°C)",
        "value": "metric"
      },
      {
        "label": "Imperial (°F)",
        "value": "imperial"
      }
    ]
  }
],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity, api }) => {
  const action = settings.action || 'current';

  addActivity({
    type: 'activity',
    title: 'Weather Lookup',
    description: `Executing action: ${action}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'tools.weather',
      payload: {
        settings: { ...settings, action },
        text: input?.text || '',
        data: input?.data || {},
        files: input?.files || [],
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Weather Lookup execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'Weather Lookup',
      description: `Action ${action} completed successfully.`,
      status: 'completed',
    });

    // Handle standard OLAI output format
    return {
      text: data.data?.text || JSON.stringify(data.data, null, 2),
      data: data.data?.data || data.data,
      files: data.data?.files || [],
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'Weather Lookup Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

// Action → visible fields mapping
export const actionFieldMap: Record<string, string[]> = {
  "post_update": [
    "text"
  ],
  "search_people": [
    "query"
  ]
};

export const metadata: NodeDefinition = {
  id: 'marketing.linkedin',
  label: 'LinkedIn Pro',
  category: 'Tools',
  icon: '👔',
  description: `Manage professional posts and networking on LinkedIn (No-API mode).`,
  inputs: [
    { name: 'input', type: 'any', description: 'Incoming data from upstream nodes' },
  ],
  outputs: [
    { name: 'text', type: 'text', description: 'Text summary of the result' },
    { name: 'files', type: 'any', description: 'Files from the result' },
    { name: 'data', type: 'json', description: 'Complete result data object' },
  ],
  settingsSchema: [
  {
    "key": "action",
    "label": "Action",
    "type": "select",
    "default": "post_update",
    "options": [
      {
        "label": "Post Update",
        "value": "post_update"
      },
      {
        "label": "Search People",
        "value": "search_people"
      }
    ],
    "description": "Select which action to perform"
  },
  {
    "key": "text",
    "label": "Post Content",
    "type": "textarea",
    "default": "",
    "placeholder": "Share an update...",
    "description": ""
  },
  {
    "key": "query",
    "label": "Search Keywords",
    "type": "text",
    "default": "",
    "placeholder": "e.g. Software Engineer",
    "description": ""
  }
],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity, api }) => {
  const action = settings.action || 'post_update';

  addActivity({
    type: 'activity',
    title: 'LinkedIn Pro',
    description: `Executing action: ${action}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'marketing.linkedin',
      payload: {
        settings: { ...settings, action },
        text: input?.text || '',
        data: input?.data || {},
        files: input?.files || [],
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'LinkedIn Pro execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'LinkedIn Pro',
      description: `Action ${action} completed successfully.`,
      status: 'completed',
    });

    return {
      text: data.data?.text || JSON.stringify(data.data, null, 2),
      files: data.data?.files || [],
      data: data.data,
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'LinkedIn Pro Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

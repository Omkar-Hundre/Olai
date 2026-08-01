import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

// Action → visible fields mapping
export const actionFieldMap: Record<string, string[]> = {
  "create_page": [
    "title",
    "content"
  ],
  "update_db": [
    "db_url",
    "data"
  ]
};

export const metadata: NodeDefinition = {
  id: 'productivity.notion',
  label: 'Notion Workspace',
  category: 'Tools',
  icon: '📝',
  description: `Create pages and update databases in Notion (No-API mode).`,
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
    "default": "create_page",
    "options": [
      {
        "label": "Create Page",
        "value": "create_page"
      },
      {
        "label": "Update Database",
        "value": "update_db"
      }
    ],
    "description": "Select which action to perform"
  },
  {
    "key": "title",
    "label": "Page Title",
    "type": "text",
    "default": "",
    "placeholder": "New Page Title",
    "description": ""
  },
  {
    "key": "content",
    "label": "Page Content",
    "type": "textarea",
    "default": "",
    "placeholder": "Enter page body...",
    "description": ""
  },
  {
    "key": "db_url",
    "label": "Database URL",
    "type": "text",
    "default": "",
    "placeholder": "Paste notion DB link",
    "description": ""
  }
],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity, api }) => {
  const action = settings.action || 'create_page';

  addActivity({
    type: 'activity',
    title: 'Notion Workspace',
    description: `Executing action: ${action}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'productivity.notion',
      payload: {
        settings: { ...settings, action },
        text: input?.text || '',
        data: input?.data || {},
        files: input?.files || [],
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Notion Workspace execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'Notion Workspace',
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
      title: 'Notion Workspace Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

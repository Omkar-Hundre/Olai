import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

// Action → visible fields mapping
export const actionFieldMap: Record<string, string[]> = {
  "list_repos": [
    "username"
  ],
  "get_issues": [
    "repo"
  ]
};

export const metadata: NodeDefinition = {
  id: 'development.github',
  label: 'GitHub Actions',
  category: 'Tools',
  icon: '🐙',
  description: `Interact with GitHub repositories and issues.`,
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
    "default": "list_repos",
    "options": [
      {
        "label": "List Repositories",
        "value": "list_repos"
      },
      {
        "label": "Get Issues",
        "value": "get_issues"
      }
    ],
    "description": "Select which action to perform"
  },
  {
    "key": "username",
    "label": "Username",
    "type": "text",
    "default": "",
    "placeholder": "github-username",
    "description": ""
  },
  {
    "key": "repo",
    "label": "Repository",
    "type": "text",
    "default": "",
    "placeholder": "owner/repo-name",
    "description": ""
  }
],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity, api }) => {
  const action = settings.action || 'list_repos';

  addActivity({
    type: 'activity',
    title: 'GitHub Actions',
    description: `Executing action: ${action}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'development.github',
      payload: {
        settings: { ...settings, action },
        text: input?.text || '',
        data: input?.data || {},
        files: input?.files || [],
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'GitHub Actions execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'GitHub Actions',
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
      title: 'GitHub Actions Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

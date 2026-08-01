import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

// Action → visible fields mapping
export const actionFieldMap: Record<string, string[]> = {
  "send_email": [
    "to",
    "subject",
    "body"
  ],
  "search_emails": [
    "query"
  ]
};

export const metadata: NodeDefinition = {
  id: 'communication.gmail',
  label: 'Gmail Automation',
  category: 'Tools',
  icon: '📧',
  description: `Manage emails using the Gmail web interface (No-API mode).`,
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
    "default": "send_email",
    "options": [
      {
        "label": "Send Email",
        "value": "send_email"
      },
      {
        "label": "Search Inbox",
        "value": "search_emails"
      }
    ],
    "description": "Select which action to perform"
  },
  {
    "key": "to",
    "label": "To",
    "type": "text",
    "default": "",
    "placeholder": "recipient@gmail.com",
    "description": ""
  },
  {
    "key": "subject",
    "label": "Subject",
    "type": "text",
    "default": "",
    "placeholder": "Enter subject",
    "description": ""
  },
  {
    "key": "body",
    "label": "Message Body",
    "type": "textarea",
    "default": "",
    "placeholder": "Email content...",
    "description": ""
  },
  {
    "key": "query",
    "label": "Search Query",
    "type": "text",
    "default": "",
    "placeholder": "from:example@gmail.com",
    "description": ""
  }
],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity, api }) => {
  const action = settings.action || 'send_email';

  addActivity({
    type: 'activity',
    title: 'Gmail Automation',
    description: `Executing action: ${action}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'communication.gmail',
      payload: {
        settings: { ...settings, action },
        text: input?.text || '',
        data: input?.data || {},
        files: input?.files || [],
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Gmail Automation execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'Gmail Automation',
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
      title: 'Gmail Automation Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

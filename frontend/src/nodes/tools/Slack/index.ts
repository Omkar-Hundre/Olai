import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

// Action → visible fields mapping
export const actionFieldMap: Record<string, string[]> = {
  "post_message": [
    "channel",
    "text"
  ]
};

export const metadata: NodeDefinition = {
  id: 'communication.slack',
  label: 'Slack Messenger',
  category: 'Tools',
  icon: 'Slack',
  description: `Send messages to Slack channels via web (No-API mode).`,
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
    "default": "post_message",
    "options": [
      {
        "label": "Post to Channel",
        "value": "post_message"
      }
    ],
    "description": "Select which action to perform"
  },
  {
    "key": "channel",
    "label": "Channel Name",
    "type": "text",
    "default": "",
    "placeholder": "#general",
    "description": ""
  },
  {
    "key": "text",
    "label": "Message",
    "type": "textarea",
    "default": "",
    "placeholder": "Hello Slack!",
    "description": ""
  }
],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity, api }) => {
  const action = settings.action || 'post_message';

  addActivity({
    type: 'activity',
    title: 'Slack Messenger',
    description: `Executing action: ${action}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'communication.slack',
      payload: {
        settings: { ...settings, action },
        text: input?.text || '',
        data: input?.data || {},
        files: input?.files || [],
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Slack Messenger execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'Slack Messenger',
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
      title: 'Slack Messenger Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

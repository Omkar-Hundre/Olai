import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

// Action → visible fields mapping
export const actionFieldMap: Record<string, string[]> = {
  "send_message": [
    "phone",
    "message"
  ],
  "get_unread": []
};

export const metadata: NodeDefinition = {
  id: 'communication.whatsapp',
  label: 'WhatsApp Business',
  category: 'Tools',
  icon: '💬',
  description: `Send and receive messages via WhatsApp Web (No-API mode).`,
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
    "default": "send_message",
    "options": [
      {
        "label": "Send Message",
        "value": "send_message"
      },
      {
        "label": "Read Unread",
        "value": "get_unread"
      }
    ],
    "description": "Select which action to perform"
  },
  {
    "key": "phone",
    "label": "Phone Number",
    "type": "text",
    "default": "",
    "placeholder": "+91 9999999999",
    "description": ""
  },
  {
    "key": "message",
    "label": "Message Content",
    "type": "textarea",
    "default": "",
    "placeholder": "Type your message...",
    "description": ""
  }
],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity, api }) => {
  const action = settings.action || 'send_message';

  addActivity({
    type: 'activity',
    title: 'WhatsApp Business',
    description: `Executing action: ${action}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'communication.whatsapp',
      payload: {
        settings: { ...settings, action },
        text: input?.text || '',
        data: input?.data || {},
        files: input?.files || [],
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'WhatsApp Business execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'WhatsApp Business',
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
      title: 'WhatsApp Business Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

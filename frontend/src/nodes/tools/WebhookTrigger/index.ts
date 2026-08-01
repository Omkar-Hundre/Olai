import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

export const metadata: NodeDefinition = {
  id: 'triggers.webhook-trigger',
  label: 'Webhook Trigger',
  category: 'Tools',
  icon: '🔗',
  description: `Trigger a workflow when an external HTTP POST request is received.`,
  inputs: [],
  outputs: [
    { "name": "text", "type": "text", "description": "Webhook summary" },
    { "name": "files", "type": "any", "description": "Received files (if any)" },
    { "name": "data", "type": "json", "description": "The incoming webhook payload" }
  ],
  settingsSchema: [
    {
      "key": "endpointId",
      "label": "Endpoint ID",
      "type": "text",
      "default": "",
      "placeholder": "Auto-generated unique ID",
      "description": "Unique ID for your webhook URL. Leave empty to auto-generate."
    },
    {
      "key": "secretKey",
      "label": "Secret Key (optional)",
      "type": "text",
      "default": "",
      "placeholder": "e.g. my-secret-key-123",
      "description": "Optional secret for validating incoming requests (sent as x-webhook-secret header)."
    }
  ],
  requiresInput: false,
  isTrigger: true
};

export const executor: ExecutionHandler = async (_input, settings, _nodeData, { addActivity }) => {
  const endpointId = settings?.endpointId || 'auto';
  const webhookUrl = `http://localhost:3000/api/triggers/webhook/${endpointId}`;
  addActivity({
    type: 'activity',
    title: 'Webhook Trigger',
    description: `Listening on: ${webhookUrl}`,
    status: 'running',
  });
  return {
    text: `Webhook Trigger active — ${webhookUrl}`,
    files: [],
    data: { status: 'listening', triggerType: 'triggers.webhook-trigger', webhookUrl, endpointId },
  };
};


import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

export const metadata: NodeDefinition = {
  id: 'triggers.whatsapp-trigger',
  label: 'WhatsApp Trigger',
  category: 'Tools',
  icon: '📲',
  description: `Automatically trigger a workflow when a WhatsApp message is received.`,
  inputs: [],
  outputs: [
    { "name": "text", "type": "text", "description": "Human-readable summary of the trigger" },
    { "name": "files", "type": "any", "description": "Received media files" },
    { "name": "data", "type": "json", "description": "The received WhatsApp message data object" }
  ],
  settingsSchema: [
    {
      "key": "triggerContact",
      "label": "Monitor Contact / Number",
      "type": "text",
      "default": "",
      "placeholder": "e.g. OLAI Bot or +911232343451",
      "description": "The WhatsApp contact or number to monitor for new messages."
    },
    {
      "key": "triggerKeyword",
      "label": "Keyword Filter (optional)",
      "type": "text",
      "default": "",
      "placeholder": "e.g. Olai (leave empty to trigger on all messages)",
      "description": "Only trigger on messages containing this keyword. Leave empty to trigger on ANY incoming message."
    },
    {
      "key": "pollingInterval",
      "label": "Polling Interval (seconds)",
      "type": "number",
      "default": 5,
      "min": 3,
      "max": 60,
      "description": "How often to check for new messages."
    },
    {
      "key": "messageLimit",
      "label": "Message Fetch Limit",
      "type": "number",
      "default": 1,
      "min": 1,
      "max": 20,
      "description": "Number of recent messages to fetch per check."
    }
  ],
  requiresInput: false,
  isTrigger: true
};

export const executor: ExecutionHandler = async (_input, settings, _nodeData, { addActivity }) => {
  addActivity({
    type: 'activity',
    title: 'WhatsApp Trigger',
    description: `Listening for messages from ${settings?.triggerContact || 'any contact'}...`,
    status: 'completed', // 'completed' here means the SETUP is done and it's now active
  });
  return {
    text: `WhatsApp Trigger active — monitoring ${settings?.triggerContact || 'contact'}`,
    files: [],
    data: { status: 'listening', triggerType: 'triggers.whatsapp-trigger', contact: settings?.triggerContact },
  };
};


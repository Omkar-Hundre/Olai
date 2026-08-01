import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

export const metadata: NodeDefinition = {
  id: 'triggers.gmail-trigger',
  label: 'Gmail Trigger',
  category: 'Tools',
  icon: '📬',
  description: `Automatically trigger a workflow when a new email arrives in Gmail.`,
  inputs: [],
  outputs: [
    { name: "text", type: "text", description: "Human-readable summary of the email" },
    { name: "files", type: "any", description: "Email attachments" },
    { name: "data", type: "json", description: "The received email data object" }
  ],
  settingsSchema: [
    {
      "key": "gmailAccount",
      "label": "Gmail Account",
      "type": "text",
      "default": "default",
      "placeholder": "e.g. myemail@gmail.com",
      "description": "The Gmail account to monitor (uses default authenticated account)."
    },
    {
      "key": "searchQuery",
      "label": "Search Filter",
      "type": "text",
      "default": "",
      "placeholder": "e.g. from:john subject:invoice",
      "description": "Gmail search query to filter which emails trigger the workflow."
    },
    {
      "key": "pollingInterval",
      "label": "Polling Interval (seconds)",
      "type": "number",
      "default": 10,
      "min": 5,
      "max": 300,
      "description": "How often to check for new emails."
    }
  ],
  requiresInput: false,
  isTrigger: true
};

export const executor: ExecutionHandler = async (_input, settings, _nodeData, { addActivity }) => {
  addActivity({
    type: 'activity',
    title: 'Gmail Trigger',
    description: `Monitoring inbox${settings?.searchQuery ? ` for: ${settings.searchQuery}` : ''}...`,
    status: 'running',
  });
  return {
    text: `Gmail Trigger active — monitoring ${settings?.gmailAccount || 'default account'}`,
    files: [],
    data: { status: 'listening', triggerType: 'triggers.gmail-trigger', query: settings?.searchQuery },
  };
};


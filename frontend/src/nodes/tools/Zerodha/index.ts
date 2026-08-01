import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

// Action → visible fields mapping
export const actionFieldMap: Record<string, string[]> = {
  "check_portfolio": [
    "account_id"
  ],
  "get_quote": [
    "symbol"
  ],
  "place_order": [
    "symbol",
    "quantity",
    "order_type"
  ]
};

export const metadata: NodeDefinition = {
  id: 'finance.zerodha',
  label: 'Zerodha Kite',
  category: 'Tools',
  icon: '📈',
  description: `Monitor stocks and manage orders on Zerodha Kite (No-API mode).`,
  inputs: [
    { name: 'input', type: 'any', description: 'Incoming data from upstream nodes' },
  ],
  outputs: [
    { name: 'result', type: 'any', description: 'Output data from this node' },
    { name: 'text', type: 'text', description: 'The text representation of result' },
  ],
  settingsSchema: [
  {
    "key": "action",
    "label": "Action",
    "type": "select",
    "default": "check_portfolio",
    "options": [
      {
        "label": "Check Portfolio",
        "value": "check_portfolio"
      },
      {
        "label": "Get Stock Quote",
        "value": "get_quote"
      },
      {
        "label": "Place Order",
        "value": "place_order"
      }
    ],
    "description": "Select which action to perform"
  },
  {
    "key": "account_id",
    "label": "User ID",
    "type": "text",
    "default": "",
    "placeholder": "Your Zerodha ID",
    "description": ""
  },
  {
    "key": "symbol",
    "label": "Stock Symbol",
    "type": "text",
    "default": "",
    "placeholder": "e.g. RELIANCE",
    "description": ""
  },
  {
    "key": "quantity",
    "label": "Quantity",
    "type": "number",
    "default": 1,
    "placeholder": "",
    "description": ""
  },
  {
    "key": "order_type",
    "label": "Order Type",
    "type": "select",
    "default": "BUY",
    "placeholder": "",
    "description": "",
    "options": [
      {
        "label": "BUY",
        "value": "BUY"
      },
      {
        "label": "SELL",
        "value": "SELL"
      }
    ]
  }
],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity, api }) => {
  const action = settings.action || 'check_portfolio';

  addActivity({
    type: 'activity',
    title: 'Zerodha Kite',
    description: `Executing action: ${action}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'finance.zerodha',
      payload: {
        settings: { ...settings, action },
        text: input?.text || '',
        data: input?.data || {},
        files: input?.files || [],
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Zerodha Kite execution failed');
    }

    addActivity({
      type: 'activity',
      title: 'Zerodha Kite',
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
      title: 'Zerodha Kite Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

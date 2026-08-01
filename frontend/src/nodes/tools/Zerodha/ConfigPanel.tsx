/**
 * Zerodha Kite — Auto-generated Config Panel
 * Single-tab unified view with action selector and dynamic fields.
 */

import { useState } from 'react';
import { Loader2 } from 'lucide-react';

interface ConfigPanelProps {
  node: { id: string; data: any };
  nodeSettings: Record<string, any>;
  onSettingChange: (key: string, value: any) => void;
  onUpdateNode: (nodeId: string, updates: any) => void;
  theme: string;
  isRunning?: boolean;
}

const ACTIONS = [
  {
    "value": "check_portfolio",
    "label": "Check Portfolio",
    "description": "View current holdings and P&L",
    "fields": [
      "account_id"
    ]
  },
  {
    "value": "get_quote",
    "label": "Get Stock Quote",
    "description": "Fetch real-time price for a specific symbol",
    "fields": [
      "symbol"
    ]
  },
  {
    "value": "place_order",
    "label": "Place Order",
    "description": "Place a buy/sell order via browser automation",
    "fields": [
      "symbol",
      "quantity",
      "order_type"
    ]
  }
];

const FIELDS = [
  {
    "key": "account_id",
    "label": "User ID",
    "type": "text",
    "placeholder": "Your Zerodha ID"
  },
  {
    "key": "symbol",
    "label": "Stock Symbol",
    "type": "text",
    "placeholder": "e.g. RELIANCE"
  },
  {
    "key": "quantity",
    "label": "Quantity",
    "type": "number",
    "placeholder": ""
  },
  {
    "key": "order_type",
    "label": "Order Type",
    "type": "select",
    "placeholder": "",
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
];

const ZerodhaConfigPanel = ({
  node,
  nodeSettings,
  onSettingChange,
  theme,
  isRunning,
}: ConfigPanelProps) => {
  const action = nodeSettings.action || 'check_portfolio';
  const actionDef = ACTIONS.find(a => a.value === action) || ACTIONS[0];
  const visibleFields = actionDef?.fields?.length > 0
    ? FIELDS.filter(f => actionDef.fields.includes(f.key))
    : FIELDS;

  const inputCls = `w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-none ${
    theme === 'light'
      ? 'bg-white border-gray-300 text-gray-900 focus:border-purple-500'
      : 'bg-white/5 border-white/10 text-white focus:border-purple-500'
  }`;

  const labelCls = `text-[11px] font-medium mb-1 block ${
    theme === 'light' ? 'text-gray-700' : 'text-gray-300'
  }`;

  const outputData = node.data.output;
  const outputText = typeof outputData === 'string'
    ? outputData
    : outputData?.text || (outputData?.data ? JSON.stringify(outputData.data, null, 2) : '');

  return (
    <div className="space-y-4">
      {/* Action Selector */}
      <div>
        <label className={labelCls}>Action</label>
        <div className="grid grid-cols-2 gap-1.5">
          {ACTIONS.map((a) => (
            <button
              key={a.value}
              type="button"
              onClick={() => onSettingChange('action', a.value)}
              className={`flex items-center gap-2 p-2 rounded-lg text-left text-[10px] font-medium transition-all border ${
                action === a.value
                  ? theme === 'light'
                    ? 'bg-purple-50 border-purple-400 text-purple-700'
                    : 'bg-purple-500/15 border-purple-500/50 text-purple-300'
                  : theme === 'light'
                    ? 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20'
              }`}
            >
              <span className="truncate">{a.label}</span>
            </button>
          ))}
        </div>
        {actionDef?.description && (
          <p className={`text-[10px] mt-1.5 ${theme === 'light' ? 'text-gray-400' : 'text-gray-500'}`}>
            {actionDef.description}
          </p>
        )}
      </div>

      {/* Dynamic Fields */}
      {visibleFields.map((field: any) => (
        <div key={field.key}>
          <label className={labelCls}>{field.label}</label>
          {field.type === 'select' && field.options ? (
            <select
              className={inputCls}
              value={nodeSettings[field.key] || ''}
              onChange={(e) => onSettingChange(field.key, e.target.value)}
            >
              {field.options.map((opt: any) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          ) : field.type === 'textarea' ? (
            <textarea
              className={`${inputCls} resize-none`}
              rows={3}
              value={nodeSettings[field.key] || ''}
              onChange={(e) => onSettingChange(field.key, e.target.value)}
              placeholder={field.placeholder}
            />
          ) : field.type === 'toggle' ? (
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={nodeSettings[field.key] || false}
                onChange={(e) => onSettingChange(field.key, e.target.checked)}
                className="w-4 h-4 rounded accent-purple-600"
              />
              <span className={`text-xs ${theme === 'light' ? 'text-gray-600' : 'text-gray-400'}`}>
                {field.placeholder || 'Enabled'}
              </span>
            </label>
          ) : (
            <input
              className={inputCls}
              type={field.type === 'number' ? 'number' : 'text'}
              value={nodeSettings[field.key] || ''}
              onChange={(e) => onSettingChange(field.key, field.type === 'number' ? Number(e.target.value) : e.target.value)}
              placeholder={field.placeholder}
            />
          )}
        </div>
      ))}

      {/* Output Display */}
      <div className={`rounded-lg border p-3 ${
        theme === 'light' ? 'border-gray-200 bg-gray-50' : 'border-white/10 bg-white/5'
      }`}>
        <div className="flex items-center justify-between mb-2">
          <label className={labelCls}>Output</label>
          {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-500" />}
        </div>
        {isRunning ? (
          <p className={`text-[11px] animate-pulse ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
            Processing...
          </p>
        ) : outputText ? (
          <pre className={`text-[11px] whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto ${
            theme === 'light' ? 'text-gray-800' : 'text-gray-200'
          }`}>
            {outputText}
          </pre>
        ) : (
          <div className={`text-center py-4 ${theme === 'light' ? 'text-gray-400' : 'text-gray-600'}`}>
            <p className="text-xs">No output yet</p>
            <p className="text-[10px] mt-1 opacity-75">Run the node to see results</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ZerodhaConfigPanel;

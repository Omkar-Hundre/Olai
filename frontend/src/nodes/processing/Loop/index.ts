import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export custom config panel
export { default as ConfigPanel } from './ConfigPanel.tsx';

export const metadata: NodeDefinition = {
  id: 'processing.loop',
  label: 'Loop',
  category: 'Processing',
  icon: '🔄',
  description: 'Iterate over CSV rows, text segments, or a fixed count.',
  inputs: [
    { name: "text", type: "text", description: "Text input to loop over (if split-text)" },
    { name: "files", type: "any", description: "Files to loop over (if files loop)" },
    { name: "data", type: "any", description: "Data array/object to loop over" }
  ],
  outputs: [
    { name: "text", type: "text", description: "Current iteration text/summary" },
    { name: "files", type: "any", description: "Current iteration files" },
    { name: "data", type: "any", description: "Current iteration data object" },
    { name: "item", type: "any", description: "Current iteration data (legacy)" },
    { name: "index", type: "any", description: "Current iteration index (1-based)" },
    { name: "total", type: "any", description: "Total number of iterations" }
  ],
  settingsSchema: [
    {
      "key": "loopType",
      "label": "Loop Type",
      "type": "select",
      "options": [
        { "label": "CSV / List (Each Item)", "value": "list" },
        { "label": "Text (Split into segments)", "value": "text" },
        { "label": "Counter (Run N times)", "value": "count" },
        { "label": "Indices (Range e.g. 1-10, 15)", "value": "indices" },
        { "label": "JSON Array (Auto-parse)", "value": "json" },
        { "label": "Files (Iterate attachments)", "value": "files" }
      ],
      "default": "list"
    },
    {
      "key": "loopPath",
      "label": "Loop Path",
      "type": "text",
      "default": "",
      "placeholder": "e.g. data.result.emails",
      "description": "Optional: Path to the array inside the input JSON (using dot notation)."
    }
  ],
  requiresInput: false
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity }) => {
  const loopType = settings?.loopType || 'list';
  let items: any[] = [];
  
  // Dynamic data resolution via loopPath (e.g., "data.result.emails")
  let sourceData = input;
  if (settings?.loopPath) {
    const parts = settings.loopPath.split('.');
    for (const p of parts) {
      if (sourceData && typeof sourceData === 'object') {
        sourceData = (sourceData as any)[p];
      } else {
        sourceData = undefined;
        break;
      }
    }
  }

  try {
    if (loopType === 'list') {
      const data = sourceData?.data || sourceData;
      if (Array.isArray(data)) {
        items = data;
      } else if (typeof data === 'string' && (data.trim().startsWith('[') || data.trim().startsWith('{'))) {
        try {
          const parsed = JSON.parse(data);
          items = Array.isArray(parsed) ? parsed : [parsed];
        } catch {
          items = [data];
        }
      } else if (input?.text) {
        // If it's a CSV string and we are in list mode, we might want to split by line
        // but it's safer to just treat it as a single item if not explicitly 'text' loop
        items = [input.text];
      } else {
        throw new Error('Input is not a list. Connect a CSV Parser or list-producing node.');
      }
    } else if (loopType === 'text') {
      const text = input?.text || input?.data || '';
      if (!text) throw new Error('No text input received to split.');
      
      const splitBy = settings?.splitBy || 'line';
      let delimiter: string | RegExp = /\r?\n/;
      if (splitBy === 'word') delimiter = /\s+/;
      else if (splitBy === 'custom') delimiter = settings?.customMarker || '\n';
      
      items = text.split(delimiter).filter((s: string) => s.trim().length > 0);
    } else if (loopType === 'count') {
      const count = parseInt(settings?.iterationsCount || '1');
      items = Array.from({ length: count }, (_, i) => i + 1);
    } else if (loopType === 'indices') {
      const rangeStr = settings?.indicesConfig || '';
      items = parseRangeString(rangeStr);
    } else if (loopType === 'json') {
      let parsed: any;
      if (input?.data && typeof input.data !== 'string') {
        parsed = input.data;
      } else {
        const jsonStr = input?.text || (typeof input?.data === 'string' ? input.data : '');
        if (!jsonStr) throw new Error('No JSON input received.');
        try {
          parsed = JSON.parse(jsonStr);
        } catch (e) {
          throw new Error(`Failed to parse JSON: ${e instanceof Error ? e.message : String(e)}`);
        }
      }

      if (settings?.jsonPath) {
        const parts = settings.jsonPath.split('.');
        for (const p of parts) {
          if (parsed && typeof parsed === 'object') parsed = parsed[p];
        }
      }
      items = Array.isArray(parsed) ? parsed : [parsed];
    } else if (loopType === 'files') {
      items = input?.files || [];
    }

    if (items.length === 0) {
      addActivity({
        type: 'activity',
        title: 'Loop Warning',
        description: 'No items found to iterate over.',
        status: 'info',
      });
    }

    // Return WITHOUT a top-level 'text' field to prevent unwanted forwarding
    return {
      success: true,
      isLoop: true,
      items,
      loopType,
      total: items.length,
      // Default standard fields for current item (engine will map these during iteration)
      text: items.length > 0 ? (typeof items[0] === 'string' ? items[0] : JSON.stringify(items[0])) : '',
      files: [],
      data: items.length > 0 ? items[0] : null
    };
  } catch (error: any) {
    addActivity({
      type: 'activity',
      title: 'Loop Error',
      description: error.message,
      status: 'error',
    });
    throw error;
  }
};

/**
 * Utility to parse strings like "1-5, 8, 10-12" into [1,2,3,4,5,8,10,11,12]
 */
function parseRangeString(str: string): number[] {
  const result: number[] = [];
  const parts = str.split(',').map(p => p.trim());

  for (const part of parts) {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(n => parseInt(n.trim()));
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = Math.min(start, end); i <= Math.max(start, end); i++) {
          result.push(i);
        }
      }
    } else {
      const val = parseInt(part);
      if (!isNaN(val)) result.push(val);
    }
  }
  return [...new Set(result)].sort((a, b) => a - b);
}

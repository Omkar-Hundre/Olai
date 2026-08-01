import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export custom config panel
export { default as ConfigPanel } from './ConfigPanel.tsx';

export const metadata: NodeDefinition = {
  id: 'processing.csvParser',
  label: 'CSV Parser',
  category: 'Processing',
  icon: '📊',
  description: `Extract and filter data from CSV or Excel files.`,
  inputs: [
    {
      "name": "input",
      "type": "any",
      "description": "File to parse"
    }
  ],
  outputs: [
    { "name": "text", "type": "text", "description": "Extraction summary" },
    { "name": "files", "type": "any", "description": "Empty files array" },
    { "name": "data", "type": "json", "description": "Extracted JSON data" }
  ],
  settingsSchema: [
    {
      "key": "selectedHeaders",
      "label": "Required Headers",
      "type": "text",
      "default": "",
      "description": "Comma-separated list of columns to keep (leave empty for all)"
    },
    {
      "key": "rowFilter",
      "label": "Row Filter",
      "type": "text",
      "default": "",
      "description": "Text to search for (case-insensitive)"
    },
    {
      "key": "filterColumn",
      "label": "Filter in Column",
      "type": "text",
      "default": "",
      "description": "Which column to check (leave empty for all)"
    }
  ],
  requiresInput: false
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
  const attachedFiles = settings?.attachedFiles || [];
  const mergedFiles = [...(input?.files || []), ...attachedFiles];

  addActivity({
    type: 'activity',
    title: 'CSV Parser',
    description: `Targeting ${mergedFiles.length} file(s) for extraction...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'processing.csvParser',
      payload: {
        input,
        settings,
        files: mergedFiles
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Parsing failed');
    }

    addActivity({
      type: 'activity',
      title: 'CSV Parser',
      description: `Extracted ${Array.isArray(data.data) ? data.data.length : 0} rows.`,
      status: 'completed',
    });

    return {
      text: data.data?.text || `Extracted ${Array.isArray(data.data) ? data.data.length : 0} rows`,
      files: data.data?.files || [],
      data: data.data,
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'CSV Parser Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

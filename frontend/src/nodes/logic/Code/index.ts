/**
 * Code Node — Frontend
 *
 * Executes user-written JavaScript to transform data between nodes.
 * Runs entirely in the frontend (no backend handler needed).
 * The user's code receives `input` (upstream data) and must return a result object.
 */
import { NodeDefinition, NodeSettingsField } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export the custom config panel
export { default as ConfigPanel } from './ConfigPanel';

// ─── Metadata ────────────────────────────────────────────────────────────────

export const metadata: NodeDefinition = {
  id: 'logic.code',
  label: 'Code',
  category: 'Processing',
  icon: '🧩',
  description: 'Run custom JavaScript to transform data between nodes',
  inputs: [
    { name: 'input', type: 'any', description: 'Data from upstream nodes' },
  ],
  outputs: [
    { name: 'text', type: 'text', description: 'Transformed text output' },
    { name: 'files', type: 'any', description: 'Forwarded or new files' },
    { name: 'data', type: 'any', description: 'Raw JSON result data' },
  ],
  settingsSchema: [
    {
      key: 'code',
      label: 'JavaScript Code',
      type: 'textarea',
      default: `// Input is available as 'input' (object with .text, .data, .files)
// Return an object with { text, files, data } to pass downstream.

return {
  text: "Processed " + (input.text || ""),
  files: input.files || [],
  data: input.data || {}
};`,
      placeholder: 'Write your JavaScript code here...',
      description: 'Code that transforms input data. Use `return { text, files, data }` to output.',
    },
  ] as NodeSettingsField[],
  requiresInput: true,
};

// ─── Executor ────────────────────────────────────────────────────────────────

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity }) => {
  const code = settings.code || '';

  if (!code.trim()) {
    throw new Error('No code provided. Write some JavaScript in the Code editor.');
  }

  addActivity({
    type: 'activity',
    title: 'Code',
    description: 'Executing custom code...',
    status: 'info',
  });

  try {
    // Create a sandboxed function from the user's code
    // The function receives 'input' as its argument
    const fn = new Function('input', `
      "use strict";
      ${code}
    `);

    const result = fn(input || {});

    // Normalize the result
    const output = result && typeof result === 'object'
      ? {
          text: result.text || JSON.stringify(result.data || result, null, 2),
          data: result.data || result,
          files: result.files || input?.files || [],
        }
      : {
          text: String(result ?? ''),
          data: result,
          files: input?.files || [],
        };

    addActivity({
      type: 'activity',
      title: 'Code',
      description: 'Code executed successfully',
      status: 'completed',
    });

    return output;
  } catch (error: any) {
    const msg = error.message || 'Code execution failed';
    addActivity({
      type: 'activity',
      title: 'Code Error',
      description: msg,
      status: 'error',
    });
    throw new Error(`Code execution error: ${msg}`);
  }
};

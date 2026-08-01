import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel';

export const metadata: NodeDefinition = {
  id: 'logic.if-else',
  label: 'If / Else',
  category: 'Processing',
  icon: '⚖️',
  description: `Branch the workflow based on a JavaScript condition`,
  inputs: [
  {
    "name": "input",
    "type": "any",
    "description": "Data to evaluate and forward"
  }
],
  outputs: [
  {
    "name": "true",
    "type": "any",
    "description": "Forwarded input when condition is met"
  },
  {
    "name": "false",
    "type": "any",
    "description": "Forwarded input when condition is not met"
  }
],
  settingsSchema: [
  {
    "key": "condition",
    "label": "Condition (JS)",
    "type": "textarea",
    "default": "input.text && input.text !== 'NO_ALERT'",
    "description": "A JavaScript expression that returns true or false. You can use 'input.text', 'input.data', or 'input.files'.",
    "placeholder": "e.g. input.data.price < 200"
  }
],
  requiresInput: false
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity }) => {
  let condition = (settings.condition || 'true').trim();

  addActivity({
    type: 'activity',
    title: 'If / Else',
    description: `Evaluating condition...`,
    status: 'info',
  });

  // ── Sanitize: strip un-interpolated {{...}} template vars ──────────
  // The AI may generate conditions like `{{node_0.data.messageText}}.includes('weather')`
  // which are not valid JS. Replace them with input.data?.subField references.
  if (condition.includes('{{')) {
    const original = condition;

    // Replace {{anything.data.subField}} → input.data?.subField
    // Replace {{anything.data}} → input.data
    condition = condition.replace(/\{\{[^}]*?\.data((?:\.[^}]+)?)\}\}/g, (_match: string, subPath: string) => {
      return subPath ? `input.data?${subPath}` : 'input.data';
    });

    // Replace {{anything.text.subField}} → input.text?.subField
    // Replace {{anything.text}} → input.text
    condition = condition.replace(/\{\{[^}]*?\.text((?:\.[^}]+)?)\}\}/g, (_match: string, subPath: string) => {
      return subPath ? `input.text?${subPath}` : 'input.text';
    });

    // Replace any remaining {{...}} with undefined
    condition = condition.replace(/\{\{[^}]*?\}\}/g, 'undefined');

    addActivity({
      type: 'activity',
      title: 'If / Else',
      description: `Sanitized: "${original}" → "${condition}"`,
      status: 'info',
    });
  }

  // Handle empty / whitespace-only conditions
  if (!condition || condition === '""' || condition === "''") {
    condition = 'true';
  }

  // ── Debug: log what we're evaluating ──────────────────────────────
  console.log(`[If/Else] Condition to evaluate: "${condition}"`);
  console.log(`[If/Else] Input text: "${input?.text?.substring(0, 80)}"`);
  console.log(`[If/Else] Input data keys: ${input?.data ? Object.keys(input.data).join(', ') : 'none'}`);

  try {
    // Create a sandboxed function to evaluate the condition
    // It receives 'input' which contains { text, data, files }
    const fn = new Function('input', `"use strict"; return Boolean(${condition});`);
    const isTrue = fn(input || {});

    const selectedOutput = isTrue ? 'true' : 'false';

    console.log(`[If/Else] Result: ${isTrue} → branch "${selectedOutput}"`);

    addActivity({
      type: 'activity',
      title: 'If / Else',
      description: `Condition → ${isTrue}. Branch: '${selectedOutput}'.`,
      status: 'completed',
    });

    // Forward the original input as the result, but specify the selected output path
    return {
      ...input,
      selectedOutput
    };
  } catch (error: any) {
    const msg = error.message || 'Condition evaluation failed';
    console.error(`[If/Else] Condition "${condition}" threw: ${msg}`);

    // On error, default to FALSE branch (safer than running the primary branch)
    addActivity({
      type: 'activity',
      title: 'If / Else Warning',
      description: `Condition failed (${msg}). Defaulting to FALSE branch.`,
      status: 'info',
    });

    return {
      ...input,
      selectedOutput: 'false',
    };
  }
};

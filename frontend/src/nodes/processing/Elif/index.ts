import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
export { default as ConfigPanel } from './ConfigPanel.tsx';

export const metadata: NodeDefinition = {
  id: 'logic.elif',
  label: 'Elif (Multi-Branch)',
  category: 'Processing',
  icon: '🔀',
  description: 'Evaluate multiple conditions sequentially and branch to the first match, with a fallback else.',
  inputs: [
    {
      name: 'input',
      type: 'any' as const,
      description: 'Data to evaluate and forward',
    },
  ],
  outputs: [
    { name: 'branch_1', type: 'any' as const, description: 'First condition match' },
    { name: 'branch_2', type: 'any' as const, description: 'Second condition match' },
    { name: 'else', type: 'any' as const, description: 'Fallback when no condition matches' },
  ],
  settingsSchema: [
    {
      key: 'branches',
      label: 'Branch Conditions (JSON)',
      type: 'textarea',
      default: JSON.stringify(
        [
          { name: 'branch_1', condition: "input.data && input.data.price > 200" },
          { name: 'branch_2', condition: "input.text && input.text.includes('alert')" },
        ],
        null,
        2
      ),
      description:
        'A JSON array of branch objects. Each has a "name" (matching an output handle) and a "condition" (JavaScript expression). Evaluated top-to-bottom; first truthy wins. If none match, the "else" branch is taken.',
      placeholder: '[{ "name": "branch_1", "condition": "input.data.price > 200" }]',
    },
  ],
  requiresInput: false,
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { addActivity }) => {
  const rawBranches = settings.branches || '[]';

  addActivity({
    type: 'activity',
    title: 'Elif (Multi-Branch)',
    description: 'Evaluating branch conditions sequentially...',
    status: 'info',
  });

  let branches: { name: string; condition: string }[];
  try {
    branches = typeof rawBranches === 'string' ? JSON.parse(rawBranches) : rawBranches;
    if (!Array.isArray(branches)) throw new Error('branches must be a JSON array');
  } catch (err: any) {
    addActivity({
      type: 'activity',
      title: 'Elif Parse Error',
      description: `Failed to parse branches JSON: ${err.message}`,
      status: 'error',
    });
    throw new Error(`Invalid branches JSON: ${err.message}`);
  }

  // Evaluate each condition sequentially
  for (const branch of branches) {
    try {
      const fn = new Function('input', `"use strict"; return Boolean(${branch.condition});`);
      const result = fn(input || {});
      if (result) {
        addActivity({
          type: 'activity',
          title: 'Elif (Multi-Branch)',
          description: `Condition met → "${branch.name}": ${branch.condition}`,
          status: 'completed',
        });
        return { ...input, selectedOutput: branch.name };
      }
    } catch (evalError: any) {
      addActivity({
        type: 'activity',
        title: 'Elif Condition Error',
        description: `Error in branch "${branch.name}": ${evalError.message}`,
        status: 'error',
      });
      // Continue to next branch instead of failing the whole node
    }
  }

  // No condition matched — fall through to "else"
  addActivity({
    type: 'activity',
    title: 'Elif (Multi-Branch)',
    description: 'No conditions matched → taking "else" branch.',
    status: 'completed',
  });

  return { ...input, selectedOutput: 'else' };
};

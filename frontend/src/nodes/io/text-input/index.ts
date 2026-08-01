import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

export const metadata: NodeDefinition = {
    id: 'text-input',
    label: 'Text',
    category: 'Input / Output',
    icon: '📝',
    description: 'Provides static text as output',
    inputs: [],
    outputs: [
        { name: 'text', type: 'text', description: 'The entered text' },
        { name: 'files', type: 'any', description: 'Attached files' },
        { name: 'data', type: 'json', description: 'Metadata and raw text' }
    ],
    // We remove the settings schema because we want the user input to be in the main I/O tab
    // However, the generic panel renders inputs automatically based on `inputs` definition, but this node has 0 inputs.
    // If we want a text box in the I/O tab without a physical dot, we can add a Custom Panel for this node.
    // Wait, the user said "merge the settings of input tab and input/output of the input text node and rename it to text node only. make sure there should be only one text input field in the node and nothing else."
    // Let's create a custom panel for the text input node.
    settingsSchema: [],
    requiresInput: false,
};

export const executor: ExecutionHandler = async (input, _settings, nodeData, { addActivity }) => {
    const inputText = input?.text || nodeData.input?.text || '';
    const inputFiles = input?.files || nodeData.input?.files || [];
    const standardizedFiles = inputFiles;

    addActivity({
        type: 'activity',
        title: 'Text Input Executed',
        description: `Passed through ${inputText.length} characters${standardizedFiles.length > 0 ? ` and ${standardizedFiles.length} file(s)` : ''}`,
        status: 'completed',
    });

    return {
        text: inputText,
        files: standardizedFiles,
        data: { text: inputText, fileCount: standardizedFiles.length }
    };
};

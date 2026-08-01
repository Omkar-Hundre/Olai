import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export custom config panel
export { default as ConfigPanel } from './ConfigPanel';

export const metadata: NodeDefinition = {
  id: 'processing.pdf-processor',
  label: 'PDF Document',
  category: 'Processing',
  icon: '📄',
  description: 'Parse text and tables from PDF files or create new PDF documents.',
  inputs: [
    {
      name: 'input',
      type: 'any',
      description: 'PDF file to parse or data to include in a new document'
    }
  ],
  outputs: [
    { name: 'text', type: 'text', description: 'Parsed text content or generation status' },
    { name: 'files', type: 'any', description: 'The generated document file' },
    { name: 'data', type: 'json', description: 'Complete result data object' }
  ],
  settingsSchema: [
    {
      key: 'action',
      label: 'Action',
      type: 'select',
      options: [
        { label: 'Read/Parse PDF', value: 'parse' },
        { label: 'Generate PDF', value: 'generate' }
      ],
      default: 'parse',
      description: 'Choose to read a .pdf file or create a new one.'
    },
    {
      key: 'title',
      label: 'Document Title',
      type: 'text',
      default: 'Generated Document',
      description: 'Title for the generated document file.'
    },
    {
      key: 'content',
      label: 'Content',
      type: 'textarea',
      default: '',
      description: 'Text/Markdown to include in the document (generation only).'
    }
  ],
  requiresInput: false
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
  const action = settings?.action || 'parse';
  const attachedFiles = settings?.attachedFiles || [];
  const mergedFiles = [...(input?.files || []), ...attachedFiles];

  addActivity({
    type: 'activity',
    title: 'PDF Document',
    description: `Executing ${action} action...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'processing.pdf-processor',
      payload: {
        input,
        settings,
        files: mergedFiles
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'PDF processing failed');
    }

    addActivity({
      type: 'activity',
      title: 'PDF Document',
      description: action === 'parse'
        ? `Successfully parsed ${mergedFiles[0]?.name || 'document'}.`
        : `Successfully generated ${data.data?.fileName || 'document'}.`,
      status: 'completed',
    });

    return {
      text: data.text || (action === 'parse' ? 'No text content found.' : `Action ${action} completed`),
      files: data.files || [],
      data: data.data,
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'PDF Document Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

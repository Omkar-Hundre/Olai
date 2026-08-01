import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export custom config panel
export { default as ConfigPanel } from './ConfigPanel';

export const metadata: NodeDefinition = {
  id: 'processing.word-processor',
  label: 'Word Document',
  category: 'Processing',
  icon: '📝',
  description: 'Parse text from Word files or create new Word documents.',
  inputs: [
    {
      name: 'input',
      type: 'any',
      description: 'Word file to parse or data to include in a new document'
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
        { label: 'Read/Parse Document', value: 'parse' },
        { label: 'Generate Document', value: 'generate' }
      ],
      default: 'parse',
      description: 'Choose to read a .docx file or create a new one.'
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
    title: 'Word Document',
    description: `Executing ${action} action...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'processing.word-processor',
      payload: {
        input,
        settings,
        files: mergedFiles
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Word processing failed');
    }

    addActivity({
      type: 'activity',
      title: 'Word Document',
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
      title: 'Word Document Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

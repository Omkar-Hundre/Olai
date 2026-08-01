import { NodeDefinition } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export custom config panel
export { default as ConfigPanel } from './ConfigPanel';

export const metadata: NodeDefinition = {
  id: 'processing.audio-processor',
  label: 'Audio Processor',
  category: 'Processing',
  icon: '🎙️',
  description: 'Convert speech to text (STT) or text to speech (TTS).',
  inputs: [
    {
      name: 'input',
      type: 'any',
      description: 'Audio file for STT or text for TTS'
    }
  ],
  outputs: [
    { name: 'text', type: 'text', description: 'Transcribed text (for STT) or status (for TTS)' },
    { name: 'files', type: 'audio', description: 'Generated audio file (for TTS)' },
    { name: 'data', type: 'json', description: 'Complete result data object' }
  ],
  settingsSchema: [
    {
      key: 'action',
      label: 'Action',
      type: 'select',
      options: [
        { label: 'Speech to Text (STT)', value: 'stt' },
        { label: 'Text to Speech (TTS)', value: 'tts' }
      ],
      default: 'stt',
      description: 'Choose to transcribe audio or generate speech.'
    },
    {
      key: 'language',
      label: 'Language',
      type: 'select',
      options: [
        { label: 'English', value: 'en' },
        { label: 'Hindi', value: 'hi' },
        { label: 'Spanish', value: 'es' },
        { label: 'French', value: 'fr' },
        { label: 'German', value: 'de' }
      ],
      default: 'en',
      description: 'Language for STT/TTS processing.'
    },
    {
      key: 'text',
      label: 'Text',
      type: 'textarea',
      default: '',
      description: 'Text to convert to speech (TTS only).'
    }
  ],
  requiresInput: false
};

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
  const attachedFiles = settings?.attachedFiles || [];
  const mergedFiles = [...(input?.files || []), ...attachedFiles];

  // Use the manually selected action from the dropdown (no auto-configure)
  const action = settings?.action || 'stt';

  addActivity({
    type: 'activity',
    title: 'Audio Processor',
    description: `Executing ${action.toUpperCase()}...`,
    status: 'info',
  });

  try {
    const { data } = await api.post('/api/tasks/execute', {
      type: 'processing.audio-processor',
      payload: {
        input,
        settings: { ...settings, action },
        files: mergedFiles,
        text: input?.text || settings?.text
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'Audio processing failed');
    }

    addActivity({
      type: 'activity',
      title: 'Audio Processor',
      description: action === 'stt' 
        ? `Successfully transcribed audio.` 
        : `Successfully generated audio file.`,
      status: 'completed',
    });

    return {
      text: data.data?.text || (action === 'stt' ? 'No speech detected.' : 'Audio generated.'),
      files: data.data?.files || data.files || [],
      data: data.data,
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'Audio Processor Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

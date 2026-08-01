/**
 * WhatsApp Messenger Node — Frontend
 *
 * This is a "backend-delegated" node. The executor forwards requests
 * to POST /api/tasks/execute → WhatsappMessengerHandler.
 *
 * All settings, inputs, outputs, and UI behaviour are self-contained here.
 */
import { NodeDefinition, NodeSettingsField } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';
import { MediaFile } from '@/components/workflow/WorkflowNode';

// Re-export the custom config panel so the generic panel system can render it
export { default as ConfigPanel } from './ConfigPanel';

// ─── Metadata ────────────────────────────────────────────────────────────────

export const metadata: NodeDefinition = {
  id: 'tools.whatsapp-messenger',
  label: 'WhatsApp Messenger',
  category: 'Tools',
  icon: '💬',
  description: 'Send and receive WhatsApp messages, files, images, videos, and audios',
  inputs: [],   // No generic inputs — everything is in Settings
  outputs: [
    { name: 'text', type: 'text', description: 'WhatsApp automation summary' },
    { name: 'files', type: 'any', description: 'Retrieved or sent files' },
    { name: 'data', type: 'json', description: 'Complete result data object' },
  ],
  settingsSchema: [
    {
      key: 'action',
      label: 'Action',
      type: 'select',
      default: 'send_message',
      description: 'Which WhatsApp action to perform',
      options: [
        { label: '📤 Send Message', value: 'send_message' },
        { label: '📁 Send File', value: 'send_file' },
        { label: '🎙️ Send Audio', value: 'send_audio' },
        { label: '💬 Get Chats', value: 'get_chats' },
        { label: '📩 Get Messages', value: 'get_messages' },
        { label: '🔍 Search Contact', value: 'search_contact' },
        { label: '✅ Mark Read', value: 'mark_read' },
        { label: '↩️ Reply Message', value: 'reply_message' },
        { label: '🔔 Get Unread', value: 'get_unread' },
        { label: '📋 Get Contacts', value: 'get_contacts' },
        { label: '🔄 Sync Contacts', value: 'sync_contacts' },
      ],
    },
    {
      key: 'contact',
      label: 'Contact',
      type: 'async-select',
      description: 'Select the WhatsApp contact (searchable)',
      placeholder: 'Search contacts...',
      optionsUrl: 'http://localhost:6547/v1/execute',
      optionsPayload: { automation: 'whatsapp', action: 'get_contacts' },
      optionsPath: 'data.contacts',
    },
    {
      key: 'messageText',
      label: 'Message',
      type: 'textarea',
      default: '',
      placeholder: 'Type your message here...',
      description: 'Message text to send',
      group: 'Message',
    },
    {
      key: 'messageLimit',
      label: 'Message Limit',
      type: 'number',
      default: 20,
      min: 1,
      max: 100,
      description: 'Max messages to fetch (for get_messages)',
      group: 'Advanced',
    },
    {
      key: 'audioDuration',
      label: 'Audio Duration (ms)',
      type: 'number',
      default: 3000,
      min: 1000,
      max: 60000,
      step: 1000,
      description: 'Recording duration for send_audio',
      group: 'Advanced',
    },
  ] as NodeSettingsField[],
  requiresInput: false,
};

// ─── Action → visible fields mapping ─────────────────────────────────────────
// This lets the EnhancedNodeConfigPanel decide which fields to show per action.
// The panel reads metadata.actionFieldMap[currentAction] for the list of visible keys.

export const actionFieldMap: Record<string, string[]> = {
  send_message: ['contact', 'messageText'],
  send_file: ['contact', 'messageText'],
  send_audio: ['contact', 'audioDuration'],
  get_chats: [],
  get_messages: ['contact', 'messageLimit'],
  search_contact: ['contact'],
  mark_read: ['contact'],
  reply_message: ['contact', 'messageText'],
  get_unread: [],
  get_contacts: [],
  sync_contacts: [],
};

// ─── Executor (delegates to backend) ─────────────────────────────────────────

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
  const allowedActions = [
    'send_message', 'send_file', 'send_audio', 'get_chats', 'get_messages',
    'search_contact', 'mark_read', 'reply_message', 'get_unread', 'get_contacts', 'sync_contacts'
  ];
  let action = settings.action || 'send_message';
  if (!allowedActions.includes(action)) {
    console.warn(`[WhatsApp] Invalid action '${action}' detected in settings. Falling back to 'send_message'.`);
    action = 'send_message';
    settings.action = action; // Auto-correct for the backend payload
  }

  addActivity({
    type: 'activity',
    title: 'WhatsApp',
    description: `Executing: ${action}`,
    status: 'info',
  });

  try {
    // ─── Process Files ───────────────────────────────────────────────
    // Merge all potential file sources: manually attached + upstream input and deduplicate
    const allFiles = [
      ...(input?.files || []),
      ...(settings?.attachedFiles || [])
    ];

    // Deduplicate by filePath (primary), url (secondary), or name+size (fallback)
    const files = allFiles.filter((file, index, self) =>
      index === self.findIndex((f) => (
        (f.filePath && f.filePath === file.filePath) ||
        (f.url && f.url === file.url) ||
        (f.name === file.name && f.size === file.size)
      ))
    );

    console.log('[WhatsApp] Executor received input:', input);
    console.log('[WhatsApp] Executor received settings:', settings);
    console.log('[WhatsApp] Sending to backend with merged files:', files.length);

    // Forward everything to the backend task handler
    const { data } = await api.post('/api/tasks/execute', {
      type: 'tools.whatsapp-messenger',
      payload: {
        settings,
        text: input?.text || settings.messageText || '',
        files: files,
      },
    });

    if (!data.success) {
      throw new Error(data.error || 'WhatsApp automation failed');
    }

    addActivity({
      type: 'activity',
      title: 'WhatsApp',
      description: `${action} completed successfully`,
      status: 'completed',
    });

    // Extract files from backend response
    let extractedFiles: MediaFile[] = action === 'get_messages' ? [] : [...files];
    
    // Prefer backend-extracted files (they include base64 data for downstream processing)
    if (action === 'get_messages' && data.files && Array.isArray(data.files) && data.files.length > 0) {
      console.log(`[WhatsApp] Backend extracted ${data.files.length} media file(s) with base64 data`);
      extractedFiles = data.files.map((f: any) => ({
        name: f.name,
        type: f.type,
        base64: f.base64,
        size: f.size,
        filePath: f.filePath,
        url: f.url
      }));
    } else if (action === 'get_messages' && data.data?.messages && Array.isArray(data.data.messages)) {
      // Fallback: try to extract from message metadata (no base64, path only)
      data.data.messages.forEach((msg: any) => {
        if (msg.mediaFile && typeof msg.mediaFile === 'string') {
           const mediaPath = msg.mediaFile;
           const fileName = mediaPath.split(/[/\\]/).pop() || 'unknown_media';
           extractedFiles.push({
             name: fileName,
             type: (fileName.endsWith('.ogg') || fileName.endsWith('.mp3')) ? 'audio' :
                   (fileName.endsWith('.mp4')) ? 'video' :
                   (fileName.endsWith('.jpg') || fileName.endsWith('.png')) ? 'image' :
                   (fileName.endsWith('.pdf')) ? 'document' : 'other',
             size: 0,
             filePath: mediaPath,
             url: `/api/static/temp/${fileName}`
           });
        }
      });
    }

    console.log(`[WhatsApp] Forwarding ${extractedFiles.length} file(s) to downstream nodes`);

    return {
      text: data.data?.text || JSON.stringify(data.data?.result || data.data, null, 2),
      files: extractedFiles,
      data: data.data,
    };
  } catch (error: any) {
    const msg = error.response?.data?.error || error.message || 'Unknown error';
    addActivity({
      type: 'activity',
      title: 'WhatsApp Error',
      description: msg,
      status: 'error',
    });
    throw new Error(msg);
  }
};

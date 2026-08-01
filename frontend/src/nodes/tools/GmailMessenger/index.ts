/**
 * Gmail Messenger Node — Frontend
 *
 * This is a "backend-delegated" node. The executor forwards requests
 * to POST /api/tasks/execute → GmailMessengerHandler.
 *
 * All settings, inputs, outputs, and UI behaviour are self-contained here.
 */
import { NodeDefinition, NodeSettingsField } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export the custom config panel so the generic panel system can render it
export { default as ConfigPanel } from './ConfigPanel.tsx';

// ─── Metadata ────────────────────────────────────────────────────────────────

export const metadata: NodeDefinition = {
    id: 'tools.gmail-messenger',
    label: 'Gmail',
    category: 'Tools',
    icon: '📧',
    description: 'Send emails, read inbox, and search Gmail',
    inputs: [],
    outputs: [
        { name: 'text', type: 'text', description: 'Gmail automation summary' },
        { name: 'files', type: 'any', description: 'Retrieved attachments' },
        { name: 'data', type: 'json', description: 'Complete result data object' },
    ],
    settingsSchema: [
        {
            key: 'action',
            label: 'Action',
            type: 'select',
            default: 'send_email',
            description: 'Which Gmail action to perform',
            options: [
                { label: '📤 Send Email', value: 'send_email' },
                { label: '📥 Get Inbox', value: 'get_inbox' },
                { label: '🔍 Search Email', value: 'search_email' },
                { label: '📖 Read Email', value: 'read_email' },
            ],
        },
        {
            key: 'to',
            label: 'To (Email)',
            type: 'text',
            default: '',
            placeholder: 'recipient@example.com',
            description: 'Recipient email address',
        },
        {
            key: 'subject',
            label: 'Subject',
            type: 'text',
            default: '',
            placeholder: 'Email subject line...',
            description: 'Email subject',
        },
        {
            key: 'body',
            label: 'Body',
            type: 'textarea',
            default: '',
            placeholder: 'Write your email body here...',
            description: 'Email body text',
        },
        {
            key: 'query',
            label: 'Search Query',
            type: 'text',
            default: '',
            placeholder: 'e.g. from:john subject:meeting',
            description: 'Gmail search query',
        },
        {
            key: 'limit',
            label: 'Limit',
            type: 'number',
            default: 5,
            min: 1,
            max: 50,
            description: 'Number of emails to retrieve',
        },
        {
            key: 'emailIndex',
            label: 'Email Index',
            type: 'number',
            default: 0,
            min: 0,
            max: 49,
            description: 'Index of the email to read (from inbox/search results)',
        },
    ] as NodeSettingsField[],
    requiresInput: false,
};

// ─── Action → visible fields mapping ─────────────────────────────────────────

export const actionFieldMap: Record<string, string[]> = {
    send_email: ['to', 'subject', 'body'],
    get_inbox: ['limit'],
    search_email: ['query', 'limit'],
    read_email: ['emailIndex'],
};

// ─── Executor (delegates to backend) ─────────────────────────────────────────

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
    const action = settings.action || 'send_email';

    addActivity({
        type: 'activity',
        title: 'Gmail',
        description: `Executing: ${action}`,
        status: 'info',
    });

    try {
        const { data } = await api.post('/api/tasks/execute', {
            type: 'tools.gmail-messenger',
            payload: {
                settings,
                text: input?.text || settings.body || '',
            },
        });

        if (!data.success) {
            throw new Error(data.error || 'Gmail automation failed');
        }

        addActivity({
            type: 'activity',
            title: 'Gmail',
            description: `${action} completed successfully`,
            status: 'completed',
        });

        return {
            text: data.data?.text || JSON.stringify(data.data?.result || data.data, null, 2),
            files: data.files || [],
            data: data.data,
        };
    } catch (error: any) {
        const msg = error.response?.data?.error || error.message || 'Unknown error';
        addActivity({
            type: 'activity',
            title: 'Gmail Error',
            description: msg,
            status: 'error',
        });
        throw new Error(msg);
    }
};

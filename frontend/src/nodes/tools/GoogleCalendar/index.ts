/**
 * Google Calendar Node — Frontend
 *
 * This is a "backend-delegated" node. The executor forwards requests
 * to POST /api/tasks/execute → GoogleCalendarHandler.
 *
 * All settings, inputs, outputs, and UI behaviour are self-contained here.
 */
import { NodeDefinition, NodeSettingsField } from '@/config/nodeRegistry';
import { ExecutionHandler } from '@/config/nodeExecutors';

// Re-export the custom config panel so the generic panel system can render it
export { default as ConfigPanel } from './ConfigPanel';

// ─── Metadata ────────────────────────────────────────────────────────────────

export const metadata: NodeDefinition = {
    id: 'tools.google-calendar',
    label: 'Google Calendar',
    category: 'Tools',
    icon: '📅',
    description: 'Create events, view schedule, and delete events on Google Calendar',
    inputs: [],
    outputs: [
        { name: 'text', type: 'text', description: 'Calendar automation summary' },
        { name: 'files', type: 'any', description: 'Related files (if any)' },
        { name: 'data', type: 'json', description: 'Complete result data object' },
    ],
    settingsSchema: [
        {
            key: 'action',
            label: 'Action',
            type: 'select',
            default: 'create_event',
            description: 'Which Calendar action to perform',
            options: [
                { label: '📝 Create Event', value: 'create_event' },
                { label: '📋 Get Schedule', value: 'get_schedule' },
                { label: '🗑️ Delete Event', value: 'delete_event' },
            ],
        },
        {
            key: 'title',
            label: 'Event Title',
            type: 'text',
            default: '',
            placeholder: 'e.g. Team Sync',
            description: 'Title of the event',
        },
        {
            key: 'startDate',
            label: 'Start Date',
            type: 'text',
            default: '',
            placeholder: 'e.g. Mar 10, 2026',
            description: 'Date of the event',
        },
        {
            key: 'startTime',
            label: 'Start Time',
            type: 'text',
            default: '',
            placeholder: 'e.g. 10:00am',
            description: 'Start time',
        },
        {
            key: 'endTime',
            label: 'End Time',
            type: 'text',
            default: '',
            placeholder: 'e.g. 11:00am',
            description: 'End time',
        },
        {
            key: 'guests',
            label: 'Guests',
            type: 'text',
            default: '',
            placeholder: 'e.g. test@example.com',
            description: 'Guest email addresses (comma-separated)',
        },
        {
            key: 'location',
            label: 'Location',
            type: 'text',
            default: '',
            placeholder: 'e.g. Zoom / Conference Room',
            description: 'Event location',
        },
        {
            key: 'description',
            label: 'Description',
            type: 'textarea',
            default: '',
            placeholder: 'Event description or agenda...',
            description: 'Event description',
        },
        {
            key: 'textMatch',
            label: 'Event Title to Delete',
            type: 'text',
            default: '',
            placeholder: 'e.g. Team Sync',
            description: 'Text to match against event titles for deletion',
        },
    ] as NodeSettingsField[],
    requiresInput: false,
};

// ─── Action → visible fields mapping ─────────────────────────────────────────

export const actionFieldMap: Record<string, string[]> = {
    create_event: ['title', 'startDate', 'startTime', 'endTime', 'guests', 'location', 'description'],
    get_schedule: [],
    delete_event: ['textMatch'],
};

// ─── Executor (delegates to backend) ─────────────────────────────────────────

export const executor: ExecutionHandler = async (input, settings, _nodeData, { api, addActivity }) => {
    const action = settings.action || 'create_event';

    addActivity({
        type: 'activity',
        title: 'Google Calendar',
        description: `Executing: ${action}`,
        status: 'info',
    });

    try {
        const { data } = await api.post('/api/tasks/execute', {
            type: 'tools.google-calendar',
            payload: {
                settings,
                text: input?.text || '',
            },
        });

        if (!data.success) {
            throw new Error(data.error || 'Calendar automation failed');
        }

        addActivity({
            type: 'activity',
            title: 'Google Calendar',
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
            title: 'Calendar Error',
            description: msg,
            status: 'error',
        });
        throw new Error(msg);
    }
};

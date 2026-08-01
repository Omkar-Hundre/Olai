import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { logger } from '../../utils/logger';
import axios from 'axios';

/**
 * Google Calendar Handler
 *
 * Bridges the OLAI Playground node to the LLM_NOAPI_Automation Google Calendar plugin.
 * Sends REST requests to http://localhost:6547/v1/execute
 */
export class GoogleCalendarHandler extends TaskHandler {
    readonly type = 'tools.google-calendar';

    private readonly AUTOMATION_URL = 'http://localhost:6547/v1/execute';

    async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
        const startTime = this.startTime();

        try {
            const settings = payload.settings || {};
            const action = settings.action || 'create_event';

            logger.info(`[GoogleCalendar] Start: action=${action}`);

            // Build the automation payload based on action
            const automationPayload: any = {
                automation: 'google_calendar',
                action,
                payload: {},
            };

            switch (action) {
                case 'create_event':
                    automationPayload.payload = {
                        title: settings.title || '',
                        startDate: settings.startDate || '',
                        startTime: settings.startTime || '',
                        endTime: settings.endTime || '',
                        guests: settings.guests || '',
                        location: settings.location || '',
                        description: settings.description || '',
                    };
                    if (!automationPayload.payload.title) {
                        throw new Error('Event title is required for create_event');
                    }
                    break;

                case 'get_schedule':
                    // No payload needed
                    break;

                case 'delete_event':
                    automationPayload.payload = {
                        textMatch: settings.textMatch || '',
                    };
                    if (!automationPayload.payload.textMatch) {
                        throw new Error('Event title text is required for delete_event');
                    }
                    break;

                default:
                    throw new Error(`Unknown Calendar action: ${action}`);
            }

            logger.info(`[GoogleCalendar] Calling automation: action=${action}, payload=${JSON.stringify(automationPayload.payload)}`);

            const response = await axios.post(this.AUTOMATION_URL, automationPayload, {
                headers: { 'Content-Type': 'application/json' },
                timeout: 120000, // Calendar operations can be slow (browser navigation)
            });

            const result = response.data;

            return {
                success: result.success !== false,
                data: {
                    result: result.data || result,
                    action,
                },
                executionTime: this.endTime(startTime),
            };
        } catch (error: any) {
            const apiError = error.response?.data?.error || error.message;
            logger.error(`[GoogleCalendar] Error: ${apiError}`);
            return {
                success: false,
                error: apiError,
                executionTime: this.endTime(startTime),
            };
        }
    }
}

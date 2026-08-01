import { TaskHandler, TaskContext, TaskResponse } from '../index';
import { logger } from '../../utils/logger';
import axios from 'axios';

/**
 * Gmail Messenger Handler
 *
 * Bridges the OLAI Playground node to the LLM_NOAPI_Automation Gmail plugin.
 * Sends REST requests to http://localhost:6547/v1/execute
 */
export class GmailMessengerHandler extends TaskHandler {
    readonly type = 'tools.gmail-messenger';

    private readonly AUTOMATION_URL = 'http://localhost:6547/v1/execute';

    async handle(payload: any, context: TaskContext): Promise<TaskResponse<any>> {
        const startTime = this.startTime();

        try {
            const settings = payload.settings || {};
            const action = settings.action || 'send_email';

            logger.info(`[Gmail] Start: action=${action}`);

            // Build the automation payload based on action
            const automationPayload: any = {
                automation: 'gmail',
                action,
                payload: {},
            };

            switch (action) {
                case 'send_email':
                    automationPayload.payload = {
                        to: settings.to || '',
                        subject: settings.subject || '',
                        body: settings.body || payload.text || '',
                    };
                    if (!automationPayload.payload.to) {
                        throw new Error('Recipient email address is required for send_email');
                    }
                    if (!automationPayload.payload.subject) {
                        throw new Error('Email subject is required for send_email');
                    }
                    break;

                case 'get_inbox':
                    automationPayload.payload = {
                        limit: settings.limit || 5,
                    };
                    break;

                case 'search_email':
                    automationPayload.payload = {
                        query: settings.query || '',
                        limit: settings.limit || 5,
                    };
                    if (!automationPayload.payload.query) {
                        throw new Error('Search query is required for search_email');
                    }
                    break;

                case 'read_email':
                    automationPayload.payload = {
                        index: settings.emailIndex ?? 0,
                    };
                    break;

                default:
                    throw new Error(`Unknown Gmail action: ${action}`);
            }

            logger.info(`[Gmail] Calling automation: action=${action}, payload=${JSON.stringify(automationPayload.payload)}`);

            const response = await axios.post(this.AUTOMATION_URL, automationPayload, {
                headers: { 'Content-Type': 'application/json' },
                timeout: 60000,
            });

            const result = response.data;

            return {
                success: result.success !== false,
                data: {
                    result: result.data || result,
                    emails: result.data?.emails || result.data?.results || null,
                    action,
                },
                executionTime: this.endTime(startTime),
            };
        } catch (error: any) {
            const apiError = error.response?.data?.error || error.message;
            logger.error(`[Gmail] Error: ${apiError}`);
            return {
                success: false,
                error: apiError,
                executionTime: this.endTime(startTime),
            };
        }
    }
}

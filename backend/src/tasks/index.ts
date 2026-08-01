/**
 * Task Handler System
 * Centralized dispatcher for all node-based backend requests
 */

import { FastifyRequest } from 'fastify';
import { logger } from '../utils/logger';

export interface TaskContext {
    userId: string;
    requestId: string;
    request: FastifyRequest;
}

export interface TaskResponse<T = any> {
    success: boolean;
    data?: T;
    text?: string;
    error?: string;
    executionTime?: number;
    files?: any[];
}

export abstract class TaskHandler<TIn = any, TOut = any> {
    abstract readonly type: string;

    abstract handle(payload: TIn, context: TaskContext): Promise<TaskResponse<TOut>>;

    protected startTime(): number {
        return Date.now();
    }

    protected endTime(startTime: number): number {
        return Date.now() - startTime;
    }
}

export class TaskDispatcher {
    private handlers: Map<string, TaskHandler> = new Map();

    register(handler: TaskHandler) {
        this.handlers.set(handler.type, handler);
        logger.info(`[TaskDispatcher] Registered handler: ${handler.type}`);
    }

    async dispatch(type: string, payload: any, context: TaskContext): Promise<TaskResponse> {
        logger.info(`[TaskDispatcher] Dispatching task: ${type}`);
        const handler = this.handlers.get(type);
        if (!handler) {
            logger.error(`[TaskDispatcher] No handler found for type: ${type}. Available: ${Array.from(this.handlers.keys()).join(', ')}`);
            return {
                success: false,
                error: `No handler found for task type: ${type}`,
            };
        }

        try {
            return await handler.handle(payload, context);
        } catch (error: any) {
            logger.error(`[TaskDispatcher] Error executing task ${type}:`, error);
            return {
                success: false,
                error: error.message || `Unknown error executing task ${type}`,
            };
        }
    }
}

export const taskDispatcher = new TaskDispatcher();

import { FastifyInstance } from 'fastify';
import { taskDispatcher, TaskContext } from '../tasks';
import { getAuthenticatedUser } from '../utils/auth';

export async function taskRoutes(fastify: FastifyInstance) {
    fastify.post('/tasks/execute', async (request, reply) => {
        try {
            const user = getAuthenticatedUser(request);
            const { type, payload } = request.body as { type: string; payload: any };

            if (!type) {
                return reply.status(400).send({ success: false, error: 'Task type is required' });
            }

            const context: TaskContext = {
                userId: user.id,
                requestId: (request as any).id || Math.random().toString(36).substring(7),
                request,
            };

            const result = await taskDispatcher.dispatch(type, payload, context);
            return reply.send(result);
        } catch (error: any) {
            return reply.status(500).send({
                success: false,
                error: error.message || 'Failed to execute task',
            });
        }
    });
}

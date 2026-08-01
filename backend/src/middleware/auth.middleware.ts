import { FastifyRequest, FastifyReply } from 'fastify';
import { logger } from '../utils/logger';

// Type helper for authenticated requests
export type AuthenticatedRequest = FastifyRequest<{
  Body?: any;
  Querystring?: any;
  Params?: any;
  Headers?: any;
}> & {
  user: {
    id: string;
    email: string | null;
    phone: string | null;
  };
};

export async function authMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    // Verify JWT token
    await request.jwtVerify();
    
    // Cast user to our expected type after JWT verification
    const user = request.user as { id: string; email: string | null; phone: string | null };
    if (!user || !user.id) {
      return reply.status(401).send({
        success: false,
        error: 'Unauthorized',
        message: 'Invalid token payload',
      });
    }
    
    // Set typed user on request
    (request as any).user = user;
    
    logger.debug('User authenticated', { userId: user.id });
  } catch (error) {
    logger.warn('Authentication failed', error);
    return reply.status(401).send({
      success: false,
      error: 'Unauthorized',
      message: 'Invalid or expired token',
    });
  }
}


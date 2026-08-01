import { FastifyRequest } from 'fastify';

// Helper function to get authenticated user from request
export function getAuthenticatedUser(request: FastifyRequest): { id: string; email: string | null; phone: string | null } {
  const user = request.user as { id: string; email: string | null; phone: string | null };
  if (!user || !user.id) {
    throw new Error('User not authenticated');
  }
  return user;
}


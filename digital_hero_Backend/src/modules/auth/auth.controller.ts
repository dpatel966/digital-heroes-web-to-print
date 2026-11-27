import type { FastifyReply, FastifyRequest } from 'fastify';
import { authService } from './auth.service.js';

export const authController = {
  async getSession(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const profile = await authService.getCurrentProfile(request.actor!.id);
    await reply.send({ success: true, data: { actor: request.actor, profile } });
  },

  async verifyToken(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    await reply.send({ success: true, data: { actor: request.actor } });
  },
};

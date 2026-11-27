import type { FastifyReply, FastifyRequest } from 'fastify';
import { parseWithSchema } from '../../middleware/validation.js';
import { adminUpdateUserSchema, updateProfileSchema } from './users.schema.js';
import { usersService } from './users.service.js';

export const usersController = {
  async getMe(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const profile = await usersService.getProfile(request.actor!.id);
    await reply.send({ success: true, data: { profile, roles: request.actor!.roles } });
  },

  async updateMe(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = parseWithSchema(updateProfileSchema, request.body);
    const profile = await usersService.updateProfile(request.actor!.id, body);
    await reply.send({ success: true, data: { profile } });
  },

  async listUsers(_request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const users = await usersService.listAllUsers();
    await reply.send({ success: true, data: { users } });
  },

  async adminUpdateUser(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { id } = request.params as { id: string };
    const body = parseWithSchema(adminUpdateUserSchema, request.body);
    const user = await usersService.adminUpdateUser(id, body, request.actor!.id);
    await reply.send({ success: true, data: { user } });
  },
};

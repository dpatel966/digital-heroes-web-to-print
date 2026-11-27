import { parseWithSchema } from '../../middleware/validation.js';
import { adminUpdateUserSchema, updateProfileSchema } from './users.schema.js';
import { usersService } from './users.service.js';

export const usersController = {
  async getMe(req, res) {
    const profile = await usersService.getProfile(req.actor.id);
    res.json({ success: true, data: { profile, roles: req.actor.roles } });
  },

  async updateMe(req, res) {
    const body = parseWithSchema(updateProfileSchema, req.body);
    const profile = await usersService.updateProfile(req.actor.id, body);
    res.json({ success: true, data: { profile } });
  },

  async listUsers(_req, res) {
    const users = await usersService.listAllUsers();
    res.json({ success: true, data: { users } });
  },

  async adminUpdateUser(req, res) {
    const { id } = req.params;
    const body = parseWithSchema(adminUpdateUserSchema, req.body);
    const user = await usersService.adminUpdateUser(id, body, req.actor.id);
    res.json({ success: true, data: { user } });
  },
};

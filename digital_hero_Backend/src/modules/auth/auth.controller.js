import { authService } from './auth.service.js';

export const authController = {
  async getSession(req, res) {
    const profile = await authService.getCurrentProfile(req.actor.id);
    res.json({ success: true, data: { actor: req.actor, profile } });
  },

  async verifyToken(req, res) {
    res.json({ success: true, data: { actor: req.actor } });
  },
};

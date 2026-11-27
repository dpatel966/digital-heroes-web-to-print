import { authRepository } from './auth.repository.js';

export const authService = {
  async getCurrentProfile(userId) {
    return authRepository.findProfileById(userId);
  },
};

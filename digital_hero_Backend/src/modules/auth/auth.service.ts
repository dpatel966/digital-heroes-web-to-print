import { authRepository } from './auth.repository.js';

export const authService = {
  async getCurrentProfile(userId: string) {
    return authRepository.findProfileById(userId);
  },
};

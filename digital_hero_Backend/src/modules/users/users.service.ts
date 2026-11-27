import { usersRepository } from './users.repository.js';
import type { AdminUpdateUserInput, UpdateProfileInput } from './users.schema.js';

export const usersService = {
  getProfile(userId: string) {
    return usersRepository.getById(userId);
  },

  updateProfile(userId: string, input: UpdateProfileInput) {
    return usersRepository.updateProfile(userId, input);
  },

  listAllUsers() {
    return usersRepository.listAll();
  },

  async adminUpdateUser(userId: string, input: AdminUpdateUserInput, actorId: string) {
    if (input.is_active !== undefined) {
      await usersRepository.setActive(userId, input.is_active);
    }
    if (input.role !== undefined) {
      await usersRepository.setPrimaryRole(userId, input.role, actorId);
    }
    return usersRepository.getById(userId);
  },
};

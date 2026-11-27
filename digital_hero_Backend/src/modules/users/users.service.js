import { usersRepository } from './users.repository.js';

export const usersService = {
  getProfile(userId) {
    return usersRepository.getById(userId);
  },

  updateProfile(userId, input) {
    return usersRepository.updateProfile(userId, input);
  },

  listAllUsers() {
    return usersRepository.listAll();
  },

  async adminUpdateUser(userId, input, actorId) {
    if (input.is_active !== undefined) {
      await usersRepository.setActive(userId, input.is_active);
    }
    if (input.role !== undefined) {
      await usersRepository.setPrimaryRole(userId, input.role, actorId);
    }
    return usersRepository.getById(userId);
  },
};

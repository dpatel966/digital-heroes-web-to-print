import { divisionsRepository } from './divisions.repository.js';

export const divisionsService = {
  listActive: () => divisionsRepository.listActive(),
  getBySlugWithProducts: (slug) => divisionsRepository.getBySlugWithProducts(slug),
  listGallery: (divisionSlug) => divisionsRepository.listGallery(divisionSlug),
  create: (input) => divisionsRepository.create(input),
  update: (id, input) => divisionsRepository.update(id, input),
  createGalleryItem: (input) => divisionsRepository.createGalleryItem(input),
  deleteGalleryItem: (id) => divisionsRepository.deleteGalleryItem(id),
};

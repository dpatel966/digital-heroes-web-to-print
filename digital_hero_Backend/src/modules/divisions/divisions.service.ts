import { divisionsRepository } from './divisions.repository.js';
import type { CreateDivisionInput, CreateGalleryInput, UpdateDivisionInput } from './divisions.schema.js';

export const divisionsService = {
  listActive: () => divisionsRepository.listActive(),
  getBySlugWithProducts: (slug: string) => divisionsRepository.getBySlugWithProducts(slug),
  listGallery: (divisionSlug?: string) => divisionsRepository.listGallery(divisionSlug),
  create: (input: CreateDivisionInput) => divisionsRepository.create(input),
  update: (id: string, input: UpdateDivisionInput) => divisionsRepository.update(id, input),
  createGalleryItem: (input: CreateGalleryInput) => divisionsRepository.createGalleryItem(input),
  deleteGalleryItem: (id: string) => divisionsRepository.deleteGalleryItem(id),
};

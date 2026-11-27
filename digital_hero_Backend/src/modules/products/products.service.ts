import { productsRepository } from './products.repository.js';
import type { CreateProductInput, UpdateProductInput } from './products.schema.js';

export const productsService = {
  listPublic: (divisionSlug?: string) => productsRepository.listProducts({ onlyActive: true, divisionSlug }),
  listAllAdmin: () => productsRepository.listProducts({ onlyActive: false }),
  getDetailBySlug: (slug: string) => productsRepository.getDetailBySlugOrId({ slug }),
  getDetailById: (id: string) => productsRepository.getDetailBySlugOrId({ id }),
  createProduct: (input: CreateProductInput) => productsRepository.createWithRelations(input),
  updateProduct: (id: string, input: UpdateProductInput) => productsRepository.updateWithRelations(id, input),
};

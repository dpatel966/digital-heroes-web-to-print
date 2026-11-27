import { productsRepository } from './products.repository.js';

export const productsService = {
  listPublic: (divisionSlug) => productsRepository.listProducts({ onlyActive: true, divisionSlug }),
  listAllAdmin: () => productsRepository.listProducts({ onlyActive: false }),
  getDetailBySlug: (slug) => productsRepository.getDetailBySlugOrId({ slug }),
  getDetailById: (id) => productsRepository.getDetailBySlugOrId({ id }),
  createProduct: (input) => productsRepository.createWithRelations(input),
  updateProduct: (id, input) => productsRepository.updateWithRelations(id, input),
};

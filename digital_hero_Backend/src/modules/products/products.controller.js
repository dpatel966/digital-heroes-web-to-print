import { parseWithSchema } from '../../middleware/validation.js';
import { createProductSchema, updateProductSchema } from './products.schema.js';
import { productsService } from './products.service.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const productsController = {
  async listPublic(req, res) {
    const { division } = req.query;
    const products = await productsService.listPublic(division);
    res.json({ success: true, data: { products } });
  },

  async getBySlug(req, res) {
    const { slug } = req.params;
    const result = UUID_REGEX.test(slug)
      ? await productsService.getDetailById(slug)
      : await productsService.getDetailBySlug(slug);
    res.json({ success: true, data: result });
  },

  async listAdmin(_req, res) {
    const products = await productsService.listAllAdmin();
    res.json({ success: true, data: { products } });
  },

  async create(req, res) {
    const body = parseWithSchema(createProductSchema, req.body);
    const product = await productsService.createProduct(body);
    res.status(201).json({ success: true, data: { product } });
  },

  async update(req, res) {
    const { id } = req.params;
    const body = parseWithSchema(updateProductSchema, req.body);
    const product = await productsService.updateProduct(id, body);
    res.json({ success: true, data: { product } });
  },
};

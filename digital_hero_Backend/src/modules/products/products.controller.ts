import type { FastifyReply, FastifyRequest } from 'fastify';
import { parseWithSchema } from '../../middleware/validation.js';
import { createProductSchema, updateProductSchema } from './products.schema.js';
import { productsService } from './products.service.js';

export const productsController = {
  async listPublic(request: FastifyRequest, reply: FastifyReply) {
    const { division } = request.query as { division?: string };
    const products = await productsService.listPublic(division);
    await reply.send({ success: true, data: { products } });
  },

  async getBySlug(request: FastifyRequest, reply: FastifyReply) {
    const { slug } = request.params as { slug: string };
    const result = await productsService.getDetailBySlug(slug);
    await reply.send({ success: true, data: result });
  },

  async listAdmin(_request: FastifyRequest, reply: FastifyReply) {
    const products = await productsService.listAllAdmin();
    await reply.send({ success: true, data: { products } });
  },

  async create(request: FastifyRequest, reply: FastifyReply) {
    const body = parseWithSchema(createProductSchema, request.body);
    const product = await productsService.createProduct(body);
    await reply.status(201).send({ success: true, data: { product } });
  },

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    const body = parseWithSchema(updateProductSchema, request.body);
    const product = await productsService.updateProduct(id, body);
    await reply.send({ success: true, data: { product } });
  },
};

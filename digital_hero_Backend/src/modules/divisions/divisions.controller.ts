import type { FastifyReply, FastifyRequest } from 'fastify';
import { parseWithSchema } from '../../middleware/validation.js';
import {
  createDivisionSchema,
  createGallerySchema,
  updateDivisionSchema,
} from './divisions.schema.js';
import { divisionsService } from './divisions.service.js';

export const divisionsController = {
  async listPublic(_request: FastifyRequest, reply: FastifyReply) {
    const divisions = await divisionsService.listActive();
    await reply.send({ success: true, data: { divisions } });
  },

  async getBySlug(request: FastifyRequest, reply: FastifyReply) {
    const { slug } = request.params as { slug: string };
    const result = await divisionsService.getBySlugWithProducts(slug);
    await reply.send({ success: true, data: result });
  },

  async listGallery(request: FastifyRequest, reply: FastifyReply) {
    const { division } = request.query as { division?: string };
    const items = await divisionsService.listGallery(division);
    await reply.send({ success: true, data: { items } });
  },

  async create(request: FastifyRequest, reply: FastifyReply) {
    const body = parseWithSchema(createDivisionSchema, request.body);
    const division = await divisionsService.create(body);
    await reply.status(201).send({ success: true, data: { division } });
  },

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    const body = parseWithSchema(updateDivisionSchema, request.body);
    const division = await divisionsService.update(id, body);
    await reply.send({ success: true, data: { division } });
  },

  async createGalleryItem(request: FastifyRequest, reply: FastifyReply) {
    const body = parseWithSchema(createGallerySchema, request.body);
    const item = await divisionsService.createGalleryItem(body);
    await reply.status(201).send({ success: true, data: { item } });
  },

  async deleteGalleryItem(request: FastifyRequest, reply: FastifyReply) {
    const { id } = request.params as { id: string };
    await divisionsService.deleteGalleryItem(id);
    await reply.send({ success: true, data: { deleted: true } });
  },
};

import { parseWithSchema } from '../../middleware/validation.js';
import {
  createDivisionSchema,
  createGallerySchema,
  updateDivisionSchema,
} from './divisions.schema.js';
import { divisionsService } from './divisions.service.js';

export const divisionsController = {
  async listPublic(_req, res) {
    const divisions = await divisionsService.listActive();
    res.json({ success: true, data: { divisions } });
  },

  async getBySlug(req, res) {
    const { slug } = req.params;
    const result = await divisionsService.getBySlugWithProducts(slug);
    res.json({ success: true, data: result });
  },

  async listGallery(req, res) {
    const { division } = req.query;
    const items = await divisionsService.listGallery(division);
    res.json({ success: true, data: { items } });
  },

  async create(req, res) {
    const body = parseWithSchema(createDivisionSchema, req.body);
    const division = await divisionsService.create(body);
    res.status(201).json({ success: true, data: { division } });
  },

  async update(req, res) {
    const { id } = req.params;
    const body = parseWithSchema(updateDivisionSchema, req.body);
    const division = await divisionsService.update(id, body);
    res.json({ success: true, data: { division } });
  },

  async createGalleryItem(req, res) {
    const body = parseWithSchema(createGallerySchema, req.body);
    const item = await divisionsService.createGalleryItem(body);
    res.status(201).json({ success: true, data: { item } });
  },

  async deleteGalleryItem(req, res) {
    const { id } = req.params;
    await divisionsService.deleteGalleryItem(id);
    res.json({ success: true, data: { deleted: true } });
  },
};

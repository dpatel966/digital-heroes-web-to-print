import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { invoicesService } from '../invoices/invoices.service.js';
import { createOrderSchema } from './orders.schema.js';
import { ordersService } from './orders.service.js';

export async function ordersRoutes(app: FastifyInstance): Promise<void> {
  app.get('/orders', { preHandler: [authenticate] }, async (req, reply) => {
    const orders = await ordersService.listCustomerOrders(req.actor!.id);
    await reply.send({ success: true, data: { orders } });
  });

  app.get('/orders/:id', { preHandler: [authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const detail = await ordersService.getCustomerOrderDetail(id, req.actor!.id);
    await reply.send({ success: true, data: detail });
  });

  app.post('/orders', { preHandler: [authenticate] }, async (req, reply) => {
    const body = parseWithSchema(createOrderSchema, req.body);
    const result = await ordersService.createOrder(req.actor!, body);
    await reply.status(201).send({ success: true, data: result });
  });

  app.post('/orders/:id/reorder', { preHandler: [authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = (req.body ?? {}) as { quantity?: number };
    const result = await ordersService.reorder(id, req.actor!, body.quantity);
    await reply.status(201).send({ success: true, data: result });
  });

  app.get('/orders/:id/invoice', { preHandler: [authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await ordersService.assertCustomerOwnership(id, req.actor!);
    const res = await invoicesService.generateForOrder(id);
    await reply.send({ success: true, data: res });
  });
}

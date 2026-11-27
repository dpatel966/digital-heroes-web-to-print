import { Router } from 'express';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { invoicesService } from '../invoices/invoices.service.js';
import { createOrderSchema } from './orders.schema.js';
import { ordersService } from './orders.service.js';

export function ordersRoutes() {
  const router = Router();

  router.get(
    '/orders',
    authenticate,
    asyncHandler(async (req, res) => {
      const orders = await ordersService.listCustomerOrders(req.actor.id);
      res.json({ success: true, data: { orders } });
    })
  );

  router.get(
    '/orders/:id',
    authenticate,
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const detail = await ordersService.getCustomerOrderDetail(id, req.actor.id);
      res.json({ success: true, data: detail });
    })
  );

  router.post(
    '/orders',
    authenticate,
    asyncHandler(async (req, res) => {
      const body = parseWithSchema(createOrderSchema, req.body);
      const result = await ordersService.createOrder(req.actor, body);
      res.status(201).json({ success: true, data: result });
    })
  );

  router.post(
    '/orders/:id/reorder',
    authenticate,
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      const body = req.body ?? {};
      const result = await ordersService.reorder(id, req.actor, body.quantity);
      res.status(201).json({ success: true, data: result });
    })
  );

  router.get(
    '/orders/:id/invoice',
    authenticate,
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      await ordersService.assertCustomerOwnership(id, req.actor);
      const result = await invoicesService.generateForOrder(id);
      res.json({ success: true, data: result });
    })
  );

  return router;
}

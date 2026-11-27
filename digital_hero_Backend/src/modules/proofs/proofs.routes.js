import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/async-handler.js';
import { authenticate } from '../../middleware/authentication.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { proofsService } from './proofs.service.js';

export function proofsRoutes() {
  const router = Router();

  router.get(
    '/proofs',
    authenticate,
    asyncHandler(async (req, res) => {
      const proofs = await proofsService.listCustomerProofs(req.actor.id);
      res.json({ success: true, data: { proofs } });
    })
  );

  router.post(
    '/proofs/:proofId/approve',
    authenticate,
    asyncHandler(async (req, res) => {
      const { proofId } = req.params;
      const body = parseWithSchema(
        z.object({ comment: z.string().max(500).optional() }),
        req.body ?? {}
      );
      const result = await proofsService.approveProof(proofId, req.actor, body.comment);
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/proofs/:proofId/request-changes',
    authenticate,
    asyncHandler(async (req, res) => {
      const { proofId } = req.params;
      const body = parseWithSchema(
        z.object({ comment: z.string().min(3, 'Revision comment must be at least 3 characters') }),
        req.body
      );
      const result = await proofsService.requestChanges(proofId, req.actor, body.comment);
      res.json({ success: true, data: result });
    })
  );

  router.post(
    '/orders/:orderId/items/:itemId/revise-proof',
    authenticate,
    asyncHandler(async (req, res) => {
      const { orderId, itemId } = req.params;
      const body = parseWithSchema(
        z.object({
          design_payload: z.record(z.unknown()).optional(),
          uploaded_artwork_id: z.string().uuid().nullable().optional(),
          notes: z.string().max(500).optional(),
        }),
        req.body ?? {}
      );
      const proof = await proofsService.createRevisionVersion({
        orderId,
        orderItemId: itemId,
        actor: req.actor,
        designPayload: body.design_payload,
        uploadedArtworkId: body.uploaded_artwork_id,
        notes: body.notes,
      });
      res.status(201).json({ success: true, data: { proof } });
    })
  );

  return router;
}

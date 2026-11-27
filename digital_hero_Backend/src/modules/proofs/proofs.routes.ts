import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { authenticate } from '../../middleware/authentication.js';
import { parseWithSchema } from '../../middleware/validation.js';
import { proofsService } from './proofs.service.js';

export async function proofsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/proofs', { preHandler: [authenticate] }, async (req, reply) => {
    const proofs = await proofsService.listCustomerProofs(req.actor!.id);
    await reply.send({ success: true, data: { proofs } });
  });

  app.post('/proofs/:proofId/approve', { preHandler: [authenticate] }, async (req, reply) => {
    const { proofId } = req.params as { proofId: string };
    const body = parseWithSchema(
      z.object({ comment: z.string().max(500).optional() }),
      req.body ?? {}
    );
    const result = await proofsService.approveProof(proofId, req.actor!, body.comment);
    await reply.send({ success: true, data: result });
  });

  app.post('/proofs/:proofId/request-changes', { preHandler: [authenticate] }, async (req, reply) => {
    const { proofId } = req.params as { proofId: string };
    const body = parseWithSchema(
      z.object({ comment: z.string().min(3, 'Revision comment must be at least 3 characters') }),
      req.body
    );
    const result = await proofsService.requestChanges(proofId, req.actor!, body.comment);
    await reply.send({ success: true, data: result });
  });

  app.post('/orders/:orderId/items/:itemId/revise-proof', { preHandler: [authenticate] }, async (req, reply) => {
    const { orderId, itemId } = req.params as { orderId: string; itemId: string };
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
      actor: req.actor!,
      designPayload: body.design_payload,
      uploadedArtworkId: body.uploaded_artwork_id,
      notes: body.notes,
    });
    await reply.status(201).send({ success: true, data: { proof } });
  });
}

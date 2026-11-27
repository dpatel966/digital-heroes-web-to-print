import type { FastifyInstance } from 'fastify';
import { getSupabaseAdmin } from '../../config/supabase.js';
import { getEmailAdapter } from '../../integrations/email/email.adapter.js';
import { authenticate } from '../../middleware/authentication.js';

export const notificationsService = {
  async sendOrderNotification(params: {
    userId: string;
    orderId: string;
    recipientEmail: string;
    eventType: string;
    title: string;
    subject: string;
    message: string;
  }): Promise<void> {
    const supabase = getSupabaseAdmin();
    const adapter = getEmailAdapter();
    const res = await adapter.send({
      to: params.recipientEmail,
      subject: params.subject,
      text: params.message,
    });

    await Promise.all([
      supabase.from('notifications').insert({
        user_id: params.userId,
        order_id: params.orderId,
        title: params.title,
        message: params.message,
      }),
      supabase.from('email_logs').insert({
        order_id: params.orderId,
        recipient_email: params.recipientEmail,
        event_type: params.eventType,
        subject: params.subject,
        provider: res.provider,
        status: res.status,
        provider_message_id: res.messageId ?? null,
        error_message: res.error ?? null,
      }),
    ]);
  },
};

export async function notificationsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/notifications', { preHandler: [authenticate] }, async (req, reply) => {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', req.actor!.id)
      .order('created_at', { ascending: false })
      .limit(30);
    await reply.send({ success: true, data: { notifications: data ?? [] } });
  });

  app.patch('/notifications/:id/read', { preHandler: [authenticate] }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const supabase = getSupabaseAdmin();
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', req.actor!.id);
    await reply.send({ success: true, data: { read: true } });
  });
}

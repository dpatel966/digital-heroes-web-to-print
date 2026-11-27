import Stripe from 'stripe';
import { env } from '../../config/env.js';

class StripePaymentAdapter {
  constructor(secretKey) {
    this.providerName = 'stripe';
    this.client = new Stripe(secretKey);
  }

  async createCheckout(input) {
    const session = await this.client.checkout.sessions.create({
      mode: 'payment',
      customer_email: input.customerEmail,
      metadata: { order_id: input.orderId, order_number: input.orderNumber },
      line_items: [
        {
          price_data: {
            currency: input.currencyCode.toLowerCase(),
            product_data: {
              name: `Print Order ${input.orderNumber}`,
              description: input.description,
            },
            unit_amount: Math.round(input.amountGross * 100),
          },
          quantity: 1,
        },
      ],
      success_url: `${env.frontendUrl}/customer/orders/${input.orderId}?payment=success`,
      cancel_url: `${env.frontendUrl}/customer/orders/${input.orderId}?payment=cancelled`,
    });

    return {
      provider: 'stripe',
      modeLabel: 'Stripe PCI Checkout',
      paidImmediately: false,
      sessionId: session.id,
      checkoutUrl: session.url ?? undefined,
    };
  }

  verifyWebhook(rawBody, signature) {
    if (!env.stripeWebhookSecret) {
      throw new Error('STRIPE_WEBHOOK_SECRET is not configured.');
    }
    const event = this.client.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      return {
        orderId: session.metadata?.order_id,
        paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : undefined,
      };
    }
    return null;
  }
}

class DevMockPaymentAdapter {
  constructor() {
    this.providerName = 'dev_mock';
  }

  async createCheckout(input) {
    return {
      provider: 'dev_mock',
      modeLabel: 'Development Mock Adapter (STRIPE_SECRET_KEY not configured)',
      paidImmediately: true,
      sessionId: `mock_sess_${input.orderNumber}_${Date.now()}`,
      paymentIntentId: `mock_pi_${Date.now()}`,
    };
  }

  verifyWebhook() {
    return null;
  }
}

export function getPaymentAdapter() {
  if (env.stripeSecretKey && !env.stripeSecretKey.includes('replace')) {
    return new StripePaymentAdapter(env.stripeSecretKey);
  }
  return new DevMockPaymentAdapter();
}

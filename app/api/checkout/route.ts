import Stripe from 'stripe';
import { NextRequest, NextResponse } from 'next/server';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: NextRequest) {
  try {
    const origin = new URL(req.url).origin;

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'eur',
          unit_amount: 249,
          product_data: {
            name: 'Yearn — Unlock This Story',
            description: 'Full story access with narration',
          },
        },
        quantity: 1,
      }],
      success_url: `${origin}?unlocked=1`,
      cancel_url: origin,
    });

    console.log('[/api/checkout] session created:', session.id, '| url:', session.url);
    return NextResponse.json({ checkoutUrl: session.url });
  } catch (err) {
    if (err instanceof Error) console.error('[/api/checkout]', err.message);
    return NextResponse.json({ error: 'Checkout session creation failed' }, { status: 500 });
  }
}

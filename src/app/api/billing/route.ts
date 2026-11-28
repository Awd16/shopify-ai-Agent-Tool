import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

const PLANS: Record<string, { name: string; unitAmountCents: number }> = {
  starter: { name: "ShopifyAI Starter Plan", unitAmountCents: 1900 },
  professional: { name: "ShopifyAI Professional Plan", unitAmountCents: 4900 },
  enterprise: { name: "ShopifyAI Enterprise Plan", unitAmountCents: 9900 },
};

export async function POST(req: NextRequest) {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json(
        {
          success: false,
          error: "STRIPE_SECRET_KEY is missing in .env.local",
        },
        { status: 400 }
      );
    }

    const { plan } = await req.json();
    const selected = PLANS[plan];
    if (!selected) {
      return NextResponse.json(
        { success: false, error: "Invalid subscription plan" },
        { status: 400 }
      );
    }

    const stripe = new Stripe(secretKey);
    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3002";

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: selected.name,
            },
            unit_amount: selected.unitAmountCents,
            recurring: {
              interval: "month",
            },
          },
          quantity: 1,
        },
      ],
      success_url: `${origin}/ai-chatbot?subscribed=${plan}`,
      cancel_url: `${origin}/pricing?canceled=1`,
    });

    if (!session.url) {
      return NextResponse.json(
        { success: false, error: "Stripe did not return a checkout URL" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      confirmationUrl: session.url,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Stripe checkout failed";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
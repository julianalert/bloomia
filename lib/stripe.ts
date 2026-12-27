import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  // Pinned per build spec. The installed SDK's types only allow its newer default
  // API version literal; pinning an older valid version is supported at runtime.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  apiVersion: "2024-06-20" as any,
});

/**
 * Settings every checkout shares.
 *
 * Dollars only: Stripe would otherwise show the price in the visitor's local currency
 * ("adaptive pricing"). A coupon box is on the payment page, unless a code already came
 * with her link (Stripe does not allow both at once).
 */
export async function checkoutBasics(code: unknown): Promise<{
  adaptive_pricing: { enabled: false };
  discounts?: { promotion_code: string }[];
  allow_promotion_codes?: true;
}> {
  const discounts = await discountFor(code);
  return {
    adaptive_pricing: { enabled: false },
    ...(discounts ? { discounts } : { allow_promotion_codes: true }),
  };
}

/**
 * A discount code that came with her link (/order?code=…), turned into what a checkout
 * needs. Codes are made in the Stripe dashboard (Product catalog → Coupons → promotion
 * codes). An unknown, used-up or expired code is no discount at all: she pays the full
 * price and the checkout still opens, with the coupon box to type one into.
 */
export async function discountFor(code: unknown): Promise<{ promotion_code: string }[] | undefined> {
  if (typeof code !== "string" || !/^[A-Za-z0-9_-]{3,40}$/.test(code)) return undefined;
  try {
    const found = await stripe.promotionCodes.list({ code, active: true, limit: 1 });
    return found.data[0] ? [{ promotion_code: found.data[0].id }] : undefined;
  } catch (err) {
    console.error("discount code lookup failed:", err);
    return undefined;
  }
}

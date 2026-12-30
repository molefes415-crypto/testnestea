import { describe, expect, it } from "vitest";
import { newCheckoutKey, hashCheckoutKey, checkoutKeyMatches } from "./paypal-checkout-key";

describe("PayPal checkout key", () => {
  it("accepts only the key issued for that payment", async () => {
    const key = newCheckoutKey();
    const raw = { checkout_key_hash: await hashCheckoutKey(key) };
    expect(await checkoutKeyMatches(key, raw)).toBe(true);
    expect(await checkoutKeyMatches(newCheckoutKey(), raw)).toBe(false);
  });
  it("rejects a missing key and payments created without one", async () => {
    const key = newCheckoutKey();
    expect(await checkoutKeyMatches("", { checkout_key_hash: await hashCheckoutKey(key) })).toBe(false);
    expect(await checkoutKeyMatches(undefined, { checkout_key_hash: await hashCheckoutKey(key) })).toBe(false);
    expect(await checkoutKeyMatches(key, null)).toBe(false);
    expect(await checkoutKeyMatches(key, { reason: "amount_mismatch" })).toBe(false);
  });
});

// Proof that a caller started a PayPal checkout: a random key handed to the
// buyer's browser at creation; only its SHA-256 hash is stored with the payment.
const KEY_PATTERN = /^[a-f0-9]{64}$/;
export const PAYPAL_ORDER_ID_PATTERN = /^[A-Za-z0-9-]{6,64}$/;

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export function newCheckoutKey(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashCheckoutKey(key: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))));
}

/** True only when `key` is the one issued for the payment whose stored `raw` is given. */
export async function checkoutKeyMatches(key: unknown, raw: unknown): Promise<boolean> {
  if (typeof key !== "string" || !KEY_PATTERN.test(key)) return false;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const stored = (raw as Record<string, unknown>)["checkout_key_hash"];
  if (typeof stored !== "string" || !KEY_PATTERN.test(stored)) return false;
  return (await hashCheckoutKey(key)) === stored;
}

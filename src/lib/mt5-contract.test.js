import { describe, expect, test } from "bun:test";
import { exactBrokerSymbol, preserveOrderStops, readExistingMT5Identity } from "./mt5-contract";
import { isMT5SessionExpired } from "./mt5-service";

describe("MT5 gateway safety", () => {
  test("temporary gateway errors retain sessions but rejected tokens require login", () => {
    expect(isMT5SessionExpired(new Error("MT5 gateway (404): Not found"))).toBe(false);
    expect(isMT5SessionExpired(new Error("MT5 gateway (500): unavailable"))).toBe(false);
    expect(isMT5SessionExpired(new Error("Failed to fetch"))).toBe(false);
    expect(isMT5SessionExpired(new Error("MT5 gateway (401): Invalid token"))).toBe(true);
    expect(isMT5SessionExpired(new Error("Gateway returned a different account."))).toBe(true);
  });
  test("uses the existing app email and mentor ID without introducing a login", () => {
    expect(readExistingMT5Identity(JSON.stringify({ email: " CLIENT@example.test ", name: "7" }))).toEqual({ email: "client@example.test", admin_id: "7" });
    expect(readExistingMT5Identity(JSON.stringify({ email: "client@example.test", adminId: "9" }))).toEqual({ email: "client@example.test", admin_id: "9" });
    expect(readExistingMT5Identity(null)).toBe(null);
    expect(readExistingMT5Identity("invalid")).toBe(null);
  });
  test("XAUUSD is not automatically replaced with XAUUSD.m", () => {
    expect(() => exactBrokerSymbol("XAUUSD", ["XAUUSD.m"])).toThrow();
    expect(exactBrokerSymbol(".US30.", [".US30."])).toBe(".US30.");
    expect(() => exactBrokerSymbol("xauusd", ["XAUUSD"])).toThrow();
  });
  test("stop loss and take profit remain exactly unchanged", () => {
    expect(preserveOrderStops({ stopLoss: 2310.5, takeProfit: 2390.75 })).toEqual({ stopLoss: 2310.5, takeProfit: 2390.75 });
  });
});

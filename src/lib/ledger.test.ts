import { describe, expect, it } from "vitest";
import { errorKey, isBigPriceChange, lineTotal, money, normalizeNumber, priceChangePct, todayTunis } from "./ledger";

describe("TND formatting and rounding", () => {
  it("always shows three decimals", () => {
    expect(money(100)).toBe("100.000");
    expect(money("0.5")).toBe("0.500");
  });
  it("rounds quantities beyond three decimals on blur", () => {
    expect(normalizeNumber("1.23456")).toBe("1.235");
    expect(normalizeNumber("2,5")).toBe("2.500");
    expect(normalizeNumber("")).toBe("");
  });
  it("whole-item units round to integers", () => {
    expect(normalizeNumber("3.4", { integer: true })).toBe("3");
  });
  it("line total uses exact thousandths", () => {
    expect(lineTotal("10", "10.000")).toBe(100);
    expect(lineTotal("3", "0.333")).toBe(0.999);
    expect(lineTotal("0.1", "0.2")).toBe(0.02);
  });
});

describe("price change highlight", () => {
  it("highlights at 5% or more, not below", () => {
    expect(isBigPriceChange(priceChangePct(10, 10.5))).toBe(true);
    expect(isBigPriceChange(priceChangePct(10, 10.49))).toBe(false);
    expect(isBigPriceChange(priceChangePct(10, 9.5))).toBe(true);
  });
});

describe("dates and errors", () => {
  it("today is computed in Tunisia time (UTC+1)", () => {
    expect(todayTunis(new Date("2026-11-01T23:30:00Z"))).toBe("2026-11-02");
  });
  it("maps server codes to messages", () => {
    expect(errorKey("quantity_precision")).toBe("err_precision");
    expect(errorKey("stock_count_required")).toBe("err_required");
    expect(errorKey("override_reason_required")).toBe("err_override_reason_required");
    expect(errorKey("correction_window_closed")).toBe("err_correction_window_closed");
  });
});

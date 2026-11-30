import { describe, expect, it } from "vitest";
import { isJalaliLeapYear, jalaliMonthLength, toGregorian, toJalali } from "./jalali";

describe("jalali calendar accuracy", () => {
  it("identifies Iranian leap years and common years accurately", () => {
    for (const y of [1395, 1399, 1403, 1408, 1412]) {
      expect(isJalaliLeapYear(y)).toBe(true);
      expect(jalaliMonthLength(y, 12)).toBe(30);
    }
    for (const y of [1400, 1401, 1402, 1404, 1405, 1406, 1407]) {
      expect(isJalaliLeapYear(y)).toBe(false);
      expect(jalaliMonthLength(y, 12)).toBe(29);
    }
  });

  it("matches known Nowruz and leap-day boundaries", () => {
    // 1403 is a leap year: 30 Esfand 1403 = 2025-03-20, 1 Farvardin 1404 = 2025-03-21
    expect(toJalali(2025, 3, 20)).toEqual({ jy: 1403, jm: 12, jd: 30 });
    expect(toGregorian(1403, 12, 30)).toEqual({ gy: 2025, gm: 3, gd: 20 });
    expect(toJalali(2025, 3, 21)).toEqual({ jy: 1404, jm: 1, jd: 1 });
    // 1404 is common: 29 Esfand 1404 = 2026-03-20, 1 Farvardin 1405 = 2026-03-21
    expect(toJalali(2026, 3, 20)).toEqual({ jy: 1404, jm: 12, jd: 29 });
    expect(toJalali(2026, 3, 21)).toEqual({ jy: 1405, jm: 1, jd: 1 });
  });

  it("round-trips every day across 50 years", () => {
    const start = new Date(Date.UTC(1990, 0, 1));
    for (let i = 0; i < 365 * 50; i++) {
      const d = new Date(start.getTime() + i * 86400_000);
      const gy = d.getUTCFullYear();
      const gm = d.getUTCMonth() + 1;
      const gd = d.getUTCDate();
      const j = toJalali(gy, gm, gd);
      expect(toGregorian(j.jy, j.jm, j.jd)).toEqual({ gy, gm, gd });
    }
  });
});

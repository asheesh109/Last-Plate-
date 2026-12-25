import { expect, it } from "vitest";
import {
  credentials,
  register,
  profile,
  conversion,
  timedOut,
  checklist,
} from "../shared/contracts";
it("rejects public admin creation and excessive bcrypt bytes", () => {
  expect(
    register.safeParse({
      email: "x@example.org",
      role: "admin",
      password: "a".repeat(12),
    }).success,
  ).toBe(false);
  expect(
    credentials.safeParse({ email: "x@example.org", password: "é".repeat(40) })
      .success,
  ).toBe(false);
});
it("compares offsets at exact closing instant", () => {
  expect(
    timedOut("2027-01-02T05:30:00+05:30", Date.parse("2027-01-02T00:00:00Z")),
  ).toBe(true);
  expect(
    timedOut("2027-01-02T05:30:00+05:30", Date.parse("2027-01-01T23:59:59Z")),
  ).toBe(false);
});
it("requires human checks and valid coordinates", () => {
  expect(profile.shape.lng.safeParse(181).success).toBe(false);
  expect(checklist.safeParse({ handling: true }).success).toBe(false);
});
it("handles empty rates and released attempts", () => {
  expect(conversion(0, 0)).toBe(0);
  expect(conversion(1, 3)).toBe(33.3);
});

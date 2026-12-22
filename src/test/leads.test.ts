import { describe, expect, it } from "vitest";
import { canSeePhone, followUpBucket, isValidPhone, maskPhone, normalizePhone, suggestedFollowUp } from "@/crm/leads";

describe("lead phone numbers", () => {
  it("keeps the last 10 digits so +91 and 0 prefixes match", () => {
    expect(normalizePhone("+91 98200-12345")).toBe("9820012345");
    expect(normalizePhone("09820012345")).toBe("9820012345");
  });
  it("accepts only Indian mobile numbers", () => {
    expect(isValidPhone("9820012345")).toBe(true);
    expect(isValidPhone("1234567890")).toBe(false);
    expect(isValidPhone("98200")).toBe(false);
  });
  it("covers all but the last four digits", () => {
    expect(maskPhone("9820012345")).toBe("•••••• 2345");
    expect(maskPhone("******2345")).toBe("•••••• 2345");
  });
  it("never shows a full number to a tele caller or sourcing manager, even for their own client", () => {
    const lead = { owner_id: "a", closing_manager_id: "b", created_by: "c" };
    expect(canSeePhone(lead, "a", "tele_caller")).toBe(false);
    expect(canSeePhone(lead, "a", "sourcing_manager")).toBe(false);
    expect(canSeePhone(lead, "b", "closing_manager")).toBe(true);
    expect(canSeePhone(lead, "z", "tele_caller")).toBe(false);
    expect(canSeePhone(lead, "z", "receptionist")).toBe(false);
    expect(canSeePhone(lead, "z", "site_head")).toBe(true);
  });
});

describe("follow-ups", () => {
  it("sorts a follow-up into overdue, today, upcoming or none", () => {
    const at = (days: number, hours = 12) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hours, 0, 0, 0); return d.toISOString(); };
    expect(followUpBucket({ next_follow_up_at: at(-1) })).toBe("overdue");
    expect(followUpBucket({ next_follow_up_at: at(0, 0) })).toBe("today");
    expect(followUpBucket({ next_follow_up_at: at(0, 23) })).toBe("today");
    expect(followUpBucket({ next_follow_up_at: at(1) })).toBe("upcoming");
    expect(followUpBucket({ next_follow_up_at: null })).toBe("none");
  });
  it("retries unanswered calls after 2 hours and connected calls in 2 days", () => {
    const now = new Date(2026, 11, 17, 15, 0);
    expect(suggestedFollowUp("busy", now).getHours()).toBe(17);
    const later = suggestedFollowUp("connected", now);
    expect(later.getDate()).toBe(19);
    expect(later.getHours()).toBe(11);
  });
});

describe("visit codes", () => {
  it("cleans typed codes", async () => {
    const { normalizeVisitCode, isVisitCode } = await import("@/crm/leads");
    expect(normalizeVisitCode(" cp-12 34x")).toBe("CP1234");
    expect(isVisitCode("CP1234")).toBe(true);
    expect(isVisitCode("DR0007")).toBe(true);
    expect(isVisitCode("XX1234")).toBe(false);
    expect(isVisitCode("CP123")).toBe(false);
  });
});

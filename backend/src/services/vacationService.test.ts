import { afterEach, describe, expect, it } from "vitest";
import { AppError } from "../http/errors";
import { addDaysYmd, getTodayYmd } from "../utils/dates";
import { isWeekend } from "../utils/workingDays";
import { cleanupTestUsers, createTestUser, insertRequest } from "../test/fixtures";
import { vacationService } from "./vacationService";

function weekdayRange(workingDays: number, startOffset: number): { start: string; end: string } {
  let start = addDaysYmd(today, startOffset);
  while (isWeekend(start)) {
    start = addDaysYmd(start, 1);
  }

  let end = start;
  let counted = 1;
  while (counted < workingDays) {
    end = addDaysYmd(end, 1);
    if (!isWeekend(end)) {
      counted += 1;
    }
  }
  return { start, end };
}

const today = getTodayYmd();
const yesterday = addDaysYmd(today, -1);
const tomorrow = addDaysYmd(today, 1);
const day10 = addDaysYmd(today, 10);
const day11 = addDaysYmd(today, 11);
const day12 = addDaysYmd(today, 12);
const day14 = addDaysYmd(today, 14);
const day15 = addDaysYmd(today, 15);
const day16 = addDaysYmd(today, 16);
const day20 = addDaysYmd(today, 20);
const day21 = addDaysYmd(today, 21);
const day30 = addDaysYmd(today, 30);

afterEach(async () => {
  await cleanupTestUsers();
});

async function expectAppError(
  action: () => Promise<unknown>,
  statusCode: number,
  message?: string | RegExp,
): Promise<AppError> {
  try {
    await action();
    throw new Error(`Expected AppError ${statusCode} but the action succeeded`);
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    const appError = error as AppError;
    expect(appError.statusCode).toBe(statusCode);
    if (message) {
      expect(appError.message).toMatch(message);
    }
    return appError;
  }
}

describe("VacationService business rules", () => {
  describe("Rule 1: endDate >= startDate", () => {
    it("allows a same-day vacation", async () => {
      const requester = await createTestUser("REQUESTER");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day10,
        reason: "Personal day",
      });

      expect(created.status).toBe("PENDING");
      expect(created.startDate).toBe(day10);
      expect(created.endDate).toBe(day10);
      expect(created.user).toEqual({ id: requester.id, name: requester.name });
    });

    it("rejects endDate before startDate", async () => {
      const requester = await createTestUser("REQUESTER");
      await expectAppError(
        () =>
          vacationService.createRequest(requester, {
            startDate: day15,
            endDate: day10,
          }),
        400,
        /endDate must be on or after startDate/,
      );
    });

    it("rejects an invalid calendar date", async () => {
      const requester = await createTestUser("REQUESTER");
      await expectAppError(
        () =>
          vacationService.createRequest(requester, {
            startDate: "2026-02-31",
            endDate: "2026-03-01",
          }),
        400,
        /Invalid startDate/,
      );
    });
  });

  describe("Rule 2: no overlapping PENDING or APPROVED requests", () => {
    it("rejects an interior overlap with a pending request", async () => {
      const requester = await createTestUser("REQUESTER");
      await insertRequest(requester, { startDate: day10, endDate: day15, status: "PENDING" });

      await expectAppError(
        () =>
          vacationService.createRequest(requester, {
            startDate: day12,
            endDate: day14,
          }),
        409,
        /overlaps/,
      );
    });

    it("rejects exact boundary overlap on the existing end date", async () => {
      const requester = await createTestUser("REQUESTER");
      await insertRequest(requester, { startDate: day10, endDate: day15, status: "PENDING" });

      await expectAppError(
        () =>
          vacationService.createRequest(requester, {
            startDate: day15,
            endDate: day20,
          }),
        409,
        /overlaps/,
      );
    });

    it("rejects exact boundary overlap on the existing start date", async () => {
      const requester = await createTestUser("REQUESTER");
      await insertRequest(requester, { startDate: day10, endDate: day15, status: "APPROVED" });

      await expectAppError(
        () =>
          vacationService.createRequest(requester, {
            startDate: day10,
            endDate: day10,
          }),
        409,
        /overlaps/,
      );
    });

    it("allows a request that starts the day after an existing request", async () => {
      const requester = await createTestUser("REQUESTER");
      await insertRequest(requester, { startDate: day10, endDate: day15, status: "APPROVED" });

      const created = await vacationService.createRequest(requester, {
        startDate: day16,
        endDate: day20,
      });
      expect(created.startDate).toBe(day16);
    });

    it("does not treat REJECTED requests as blocking", async () => {
      const requester = await createTestUser("REQUESTER");
      await insertRequest(requester, { startDate: day10, endDate: day15, status: "REJECTED" });

      const created = await vacationService.createRequest(requester, {
        startDate: day12,
        endDate: day14,
        reason: "Retry after rejection",
      });
      expect(created.status).toBe("PENDING");
    });

    it("allows overlapping dates for a different user", async () => {
      const alice = await createTestUser("REQUESTER", "Alice");
      const bob = await createTestUser("REQUESTER", "Bob");
      await insertRequest(alice, { startDate: day10, endDate: day15, status: "APPROVED" });

      const created = await vacationService.createRequest(bob, {
        startDate: day10,
        endDate: day15,
      });
      expect(created.userId).toBe(bob.id);
    });

    it("excludes the current request id when checking overlaps on edit", async () => {
      const requester = await createTestUser("REQUESTER");
      const existing = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day15,
      });

      const updated = await vacationService.updateRequest(requester, existing.id, {
        startDate: day10,
        endDate: day14,
      });
      expect(updated.endDate).toBe(day14);
    });

    it("rejects an edit that overlaps another pending request", async () => {
      const requester = await createTestUser("REQUESTER");
      await insertRequest(requester, { startDate: day10, endDate: day15, status: "PENDING" });
      const second = await vacationService.createRequest(requester, {
        startDate: day20,
        endDate: day21,
      });

      await expectAppError(
        () =>
          vacationService.updateRequest(requester, second.id, {
            startDate: day14,
            endDate: day16,
          }),
        409,
        /overlaps/,
      );
    });
  });

  describe("Rule 3: startDate cannot be in the past", () => {
    it("allows a request that starts today", async () => {
      const requester = await createTestUser("REQUESTER");
      const created = await vacationService.createRequest(requester, {
        startDate: today,
        endDate: today,
      });
      expect(created.startDate).toBe(today);
    });

    it("rejects a past startDate", async () => {
      const requester = await createTestUser("REQUESTER");
      await expectAppError(
        () =>
          vacationService.createRequest(requester, {
            startDate: yesterday,
            endDate: today,
          }),
        400,
        /startDate cannot be in the past/,
      );
    });

    it("rejects an edit that moves startDate into the past", async () => {
      const requester = await createTestUser("REQUESTER");
      const created = await vacationService.createRequest(requester, {
        startDate: tomorrow,
        endDate: day10,
      });

      await expectAppError(
        () =>
          vacationService.updateRequest(requester, created.id, {
            startDate: yesterday,
          }),
        400,
        /startDate cannot be in the past/,
      );
    });
  });

  describe("Rule 4: only the owner can update or delete a PENDING request", () => {
    it("lets the owner update and delete a pending request", async () => {
      const requester = await createTestUser("REQUESTER");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day12,
        reason: "First draft",
      });

      const updated = await vacationService.updateRequest(requester, created.id, {
        reason: "Updated reason",
        endDate: day11,
      });
      expect(updated.reason).toBe("Updated reason");
      expect(updated.endDate).toBe(day11);

      await vacationService.deleteRequest(requester, created.id);
      await expectAppError(() => vacationService.updateRequest(requester, created.id, { reason: "gone" }), 404);
    });

    it("forbids editing or cancelling an approved request", async () => {
      const requester = await createTestUser("REQUESTER");
      const validator = await createTestUser("VALIDATOR");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day12,
      });
      await vacationService.approveRequest(validator, created.id, "ok");

      await expectAppError(
        () => vacationService.updateRequest(requester, created.id, { reason: "changed" }),
        409,
        /Only pending requests can be edited/,
      );
      await expectAppError(
        () => vacationService.deleteRequest(requester, created.id),
        409,
        /Only pending requests can be cancelled/,
      );
    });

    it("forbids editing or cancelling someone else's pending request", async () => {
      const owner = await createTestUser("REQUESTER", "Owner");
      const other = await createTestUser("REQUESTER", "Other");
      const created = await vacationService.createRequest(owner, {
        startDate: day10,
        endDate: day12,
      });

      await expectAppError(
        () => vacationService.updateRequest(other, created.id, { reason: "hijack" }),
        403,
        /your own requests/,
      );
      await expectAppError(
        () => vacationService.deleteRequest(other, created.id),
        403,
        /your own requests/,
      );
    });
  });

  describe("Rule 5: rejecting requires a non-empty comment", () => {
    it("rejects a request with a trimmed comment", async () => {
      const requester = await createTestUser("REQUESTER");
      const validator = await createTestUser("VALIDATOR");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day12,
      });

      const rejected = await vacationService.rejectRequest(validator, created.id, "  Coverage gap  ");
      expect(rejected.status).toBe("REJECTED");
      expect(rejected.validatorComment).toBe("Coverage gap");
      expect(rejected.reviewedById).toBe(validator.id);
    });

    it("fails when the comment is missing, empty, or whitespace", async () => {
      const requester = await createTestUser("REQUESTER");
      const validator = await createTestUser("VALIDATOR");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day12,
      });

      await expectAppError(
        () => vacationService.rejectRequest(validator, created.id),
        400,
        /comment is required/,
      );
      await expectAppError(
        () => vacationService.rejectRequest(validator, created.id, ""),
        400,
        /comment is required/,
      );
      await expectAppError(
        () => vacationService.rejectRequest(validator, created.id, "   "),
        400,
        /comment is required/,
      );
    });
  });

  describe("Rule 6: only validators can approve or reject", () => {
    it("lets a validator approve a pending request, including an optional comment", async () => {
      const requester = await createTestUser("REQUESTER");
      const validator = await createTestUser("VALIDATOR");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day12,
      });

      const approved = await vacationService.approveRequest(validator, created.id, "Looks good");
      expect(approved.status).toBe("APPROVED");
      expect(approved.validatorComment).toBe("Looks good");
      expect(approved.reviewedById).toBe(validator.id);
    });

    it("forbids a requester from approving or rejecting", async () => {
      const requester = await createTestUser("REQUESTER");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day12,
      });

      await expectAppError(
        () => vacationService.approveRequest(requester, created.id),
        403,
        /Only validators/,
      );
      await expectAppError(
        () => vacationService.rejectRequest(requester, created.id, "nope"),
        403,
        /Only validators/,
      );
    });

    it("cannot approve or reject a request that is no longer pending", async () => {
      const requester = await createTestUser("REQUESTER");
      const validator = await createTestUser("VALIDATOR");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day12,
      });
      await vacationService.approveRequest(validator, created.id);

      await expectAppError(
        () => vacationService.approveRequest(validator, created.id),
        409,
        /Only pending requests can be approved/,
      );
      await expectAppError(
        () => vacationService.rejectRequest(validator, created.id, "too late"),
        409,
        /Only pending requests can be rejected/,
      );
    });
  });

  describe("listings and calendar", () => {
    it("lists the current user's requests by startDate descending, including rejected", async () => {
      const requester = await createTestUser("REQUESTER");
      await insertRequest(requester, { startDate: day10, endDate: day11, status: "REJECTED" });
      await insertRequest(requester, { startDate: day30, endDate: day30, status: "PENDING" });
      await insertRequest(requester, { startDate: day20, endDate: day21, status: "APPROVED" });

      const mine = await vacationService.listMine(requester);
      expect(mine.map((item) => item.startDate)).toEqual([day30, day20, day10]);
    });

    it("returns paginated filtered results for validators only", async () => {
      const requester = await createTestUser("REQUESTER");
      const validator = await createTestUser("VALIDATOR");
      await insertRequest(requester, { startDate: day10, endDate: day11, status: "PENDING" });
      await insertRequest(requester, { startDate: day20, endDate: day21, status: "APPROVED" });

      await expectAppError(() => vacationService.listAll(requester), 403);

      const page1 = await vacationService.listAll(validator, {
        userId: requester.id,
        status: "PENDING",
        page: 1,
        limit: 1,
      });
      expect(page1.total).toBe(1);
      expect(page1.page).toBe(1);
      expect(page1.totalPages).toBe(1);
      expect(page1.items[0]?.status).toBe("PENDING");
    });

    it("returns overlapping PENDING and APPROVED calendar entries with employee id and name, never REJECTED", async () => {
      const alice = await createTestUser("REQUESTER", "Alice Test");
      const bob = await createTestUser("REQUESTER", "Bob Test");
      await insertRequest(alice, { startDate: day10, endDate: day15, status: "APPROVED" });
      await insertRequest(bob, { startDate: day14, endDate: day20, status: "PENDING" });
      await insertRequest(alice, { startDate: day16, endDate: day21, status: "REJECTED" });
      await insertRequest(bob, { startDate: day30, endDate: day30, status: "PENDING" });

      const entries = (await vacationService.listCalendar(day12, day16)).filter(
        (item) => item.userId === alice.id || item.userId === bob.id,
      );
      expect(entries).toHaveLength(2);
      expect(entries.every((item) => item.status !== "REJECTED")).toBe(true);
      expect(entries.map((item) => item.user)).toEqual(
        expect.arrayContaining([
          { id: alice.id, name: alice.name },
          { id: bob.id, name: bob.name },
        ]),
      );
      expect(entries.some((item) => item.startDate === day30)).toBe(false);
    });
  });

  describe("annual leave allowance", () => {
    it("rejects a new request that exceeds remaining working days", async () => {
      const requester = await createTestUser("REQUESTER", "Low Balance", 2);
      const range = weekdayRange(3, 10);

      await expectAppError(
        () =>
          vacationService.createRequest(requester, {
            startDate: range.start,
            endDate: range.end,
          }),
        400,
        /remaining leave balance/,
      );
    });

    it("rejects an edit that would exceed remaining working days", async () => {
      const requester = await createTestUser("REQUESTER", "Tight Balance", 3);
      const original = weekdayRange(2, 10);
      const created = await vacationService.createRequest(requester, {
        startDate: original.start,
        endDate: original.end,
      });

      const expanded = weekdayRange(5, 10);
      await expectAppError(
        () =>
          vacationService.updateRequest(requester, created.id, {
            startDate: expanded.start,
            endDate: expanded.end,
          }),
        400,
        /remaining leave balance/,
      );
    });

    it("lets an edit keep the current pending days when reallocating the same balance", async () => {
      const requester = await createTestUser("REQUESTER", "Reallocate", 3);
      const original = weekdayRange(3, 10);
      const created = await vacationService.createRequest(requester, {
        startDate: original.start,
        endDate: original.end,
      });

      const moved = weekdayRange(3, 24);
      const updated = await vacationService.updateRequest(requester, created.id, {
        startDate: moved.start,
        endDate: moved.end,
      });
      expect(updated.workingDays).toBe(3);
      expect(updated.startDate).toBe(moved.start);
    });

    it("tracks used, pending, and remaining working days", async () => {
      const requester = await createTestUser("REQUESTER", "Balance User", 10);
      const validator = await createTestUser("VALIDATOR");
      const approvedRange = weekdayRange(2, 8);
      const pendingRange = weekdayRange(3, 22);

      const created = await vacationService.createRequest(requester, {
        startDate: approvedRange.start,
        endDate: approvedRange.end,
      });
      await vacationService.approveRequest(validator, created.id);
      await vacationService.createRequest(requester, {
        startDate: pendingRange.start,
        endDate: pendingRange.end,
      });

      const balance = await vacationService.getBalance(requester);
      expect(balance).toEqual({
        annualAllowanceDays: 10,
        usedDays: 2,
        pendingDays: 3,
        remainingDays: 5,
      });
    });
  });

  describe("coverage warnings and audit trail", () => {
    it("counts overlapping approved teammates on pending list and calendar items", async () => {
      const alice = await createTestUser("REQUESTER", "Alice Coverage");
      const bob = await createTestUser("REQUESTER", "Bob Coverage");
      const validator = await createTestUser("VALIDATOR");

      await insertRequest(alice, { startDate: day10, endDate: day15, status: "APPROVED" });
      const bobPending = await vacationService.createRequest(bob, {
        startDate: day12,
        endDate: day14,
      });

      const listed = await vacationService.listAll(validator, { status: "PENDING", userId: bob.id });
      const pendingItem = listed.items.find((item) => item.id === bobPending.id);
      expect(pendingItem?.overlappingEmployeeNames).toContain("Alice Coverage");
      expect(pendingItem?.overlappingApprovedCount).toBeGreaterThanOrEqual(1);

      const calendar = await vacationService.listCalendar(day10, day15);
      const bobEntry = calendar.find((item) => item.id === bobPending.id);
      expect(bobEntry?.overlappingEmployeeNames).toContain("Alice Coverage");
      expect(bobEntry?.overlappingApprovedCount).toBeGreaterThanOrEqual(1);
    });

    it("records create, update, approve, and reject activity", async () => {
      const requester = await createTestUser("REQUESTER", "Audit Requester");
      const validator = await createTestUser("VALIDATOR", "Audit Validator");
      const created = await vacationService.createRequest(requester, {
        startDate: day10,
        endDate: day12,
        reason: "Kickoff",
      });
      await vacationService.updateRequest(requester, created.id, { endDate: day11 });
      await vacationService.approveRequest(validator, created.id, "Looks good");

      const approvedActivity = await vacationService.getActivity(created.id);
      expect(approvedActivity.map((item) => item.action)).toEqual(["CREATED", "UPDATED", "APPROVED"]);
      expect(approvedActivity[0]?.actor.name).toBe(requester.name);
      expect(approvedActivity[2]?.note).toBe("Looks good");

      const other = await vacationService.createRequest(requester, {
        startDate: day20,
        endDate: day21,
      });
      await vacationService.rejectRequest(validator, other.id, "Coverage gap");
      const rejectedActivity = await vacationService.getActivity(other.id);
      expect(rejectedActivity.map((item) => item.action)).toEqual(["CREATED", "REJECTED"]);
      expect(rejectedActivity[1]?.note).toBe("Coverage gap");
    });
  });
});

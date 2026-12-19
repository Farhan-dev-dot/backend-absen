import { and, between, eq, gte, lte } from "drizzle-orm";
import { db } from "../db";
import {
  attendances,
  attendanceSummaries,
  holidays,
  leaveRequests,
  users,
} from "../db/schema";
import { todayWIB } from "../utils";

export function periodRange(period: string) {
  const [y, m] = period.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    start: `${period}-01`,
    end: `${period}-${String(last).padStart(2, "0")}`,
  };
}

// tanggal kerja (Senin-Jumat, bukan libur) dari start s/d end
function workingDates(start: string, end: string, holidaySet: Set<string>) {
  const out: string[] = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86_400_000) {
    const d = new Date(t);
    const day = d.getUTCDay();
    const iso = d.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !holidaySet.has(iso)) out.push(iso);
  }
  return out;
}

export async function generateSummary(employeeId: number, period: string) {
  const { start, end } = periodRange(period);

  const hol = await db
    .select()
    .from(holidays)
    .where(between(holidays.date, start, end));
  const holidaySet = new Set(hol.map((h) => h.date));
  const monthDates = workingDates(start, end, holidaySet);
  const monthSet = new Set(monthDates);

  const att = await db
    .select({ date: attendances.date })
    .from(attendances)
    .where(
      and(
        eq(attendances.userId, employeeId),
        between(attendances.date, start, end),
      ),
    );
  const hadirDates = new Set(
    att.map((a) => a.date).filter((d) => monthSet.has(d)),
  );

  const leaves = await db
    .select()
    .from(leaveRequests)
    .where(
      and(
        eq(leaveRequests.employeeId, employeeId),
        eq(leaveRequests.status, "APPROVED"),
        lte(leaveRequests.startDate, end),
        gte(leaveRequests.endDate, start),
      ),
    );

  const sakit = new Set<string>();
  const cuti = new Set<string>();
  for (const l of leaves) {
    const from = l.startDate > start ? l.startDate : start;
    const to = l.endDate < end ? l.endDate : end;
    for (const d of workingDates(from, to, holidaySet)) {
      if (hadirDates.has(d) || sakit.has(d) || cuti.has(d)) continue;
      (l.type === "SAKIT" ? sakit : cuti).add(d);
    }
  }

  // alpha hanya dihitung untuk hari yang sudah lewat
  const today = todayWIB();
  const alpha = monthDates.filter(
    (d) => d <= today && !hadirDates.has(d) && !sakit.has(d) && !cuti.has(d),
  ).length;

  const values = {
    employeeId,
    period,
    hariKerja: monthDates.length,
    hadir: hadirDates.size,
    sakit: sakit.size,
    cuti: cuti.size,
    alpha,
  };
  const [row] = await db
    .insert(attendanceSummaries)
    .values(values)
    .onConflictDoUpdate({
      target: [attendanceSummaries.employeeId, attendanceSummaries.period],
      set: values,
    })
    .returning();
  return row;
}

export async function generateAllSummaries(period: string) {
  const emps = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "employee"));
  const rows = [];
  for (const e of emps) rows.push(await generateSummary(e.id, period));
  return rows;
}

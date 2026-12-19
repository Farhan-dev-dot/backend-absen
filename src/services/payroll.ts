import { and, between, eq } from "drizzle-orm";
import { db } from "../db";
import {
  attendanceSummaries,
  businessTrips,
  medicalClaims,
  taxProfiles,
  users,
} from "../db/schema";
import { medicalPolicy, ptkpTable, taxBrackets } from "../policy";

const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1;

// pajak setahun dengan tarif progresif
function annualTax(pkp: number) {
  let tax = 0;
  let lower = 0;
  for (const b of taxBrackets) {
    if (pkp <= lower) break;
    tax += (Math.min(pkp, b.upTo) - lower) * b.rate;
    lower = b.upTo;
  }
  return tax;
}

export async function calculatePayroll(
  emp: typeof users.$inferSelect,
  period: string,
) {
  const [y, m] = period.split("-").map(Number);
  const start = `${period}-01`;
  const end = `${period}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;

  // 1. Absensi
  const [att] = await db
    .select()
    .from(attendanceSummaries)
    .where(
      and(
        eq(attendanceSummaries.employeeId, emp.id),
        eq(attendanceSummaries.period, period),
      ),
    );
  if (!att) return null; // rekap belum ada

  const basicSalary = emp.salary;
  const absentDeduction = Math.round((basicSalary / att.hariKerja) * att.alpha);

  // 2. Perjalanan dinas (COMPLETED, mulai di periode ini)
  const trips = await db
    .select()
    .from(businessTrips)
    .where(
      and(
        eq(businessTrips.employeeId, emp.id),
        eq(businessTrips.status, "COMPLETED"),
        between(businessTrips.startDate, start, end),
      ),
    );
  const tripAllowance = trips.reduce(
    (s, tr) =>
      s +
      daysBetween(tr.startDate, tr.endDate) * tr.dailyAllowance +
      tr.transportCost +
      tr.accommodationCost,
    0,
  );

  // 3. Medical (APPROVED, dicap plafon per klaim)
  const claims = await db
    .select()
    .from(medicalClaims)
    .where(
      and(
        eq(medicalClaims.employeeId, emp.id),
        eq(medicalClaims.status, "APPROVED"),
        between(medicalClaims.claimDate, start, end),
      ),
    );
  const medicalReimburse = claims.reduce(
    (s, c) => s + Math.min(c.amount, medicalPolicy.caps[c.type] ?? 0),
    0,
  );
  const bpjsKesehatan = Math.round(
    Math.min(basicSalary, medicalPolicy.bpjsKesehatanMaxBase) *
      medicalPolicy.bpjsKesehatanRate,
  );

  // 4. PPh 21 (disederhanakan)
  const [tp] = await db
    .select()
    .from(taxProfiles)
    .where(eq(taxProfiles.employeeId, emp.id));
  const annualIncome = (basicSalary - absentDeduction) * 12;
  const biayaJabatan = Math.min(annualIncome * 0.05, 6_000_000);
  const ptkp = ptkpTable[tp?.ptkpStatus ?? "TK/0"];
  const pkp = Math.max(annualIncome - biayaJabatan - ptkp, 0);
  let yearlyTax = annualTax(pkp);
  if (!tp?.hasNpwp) yearlyTax *= 1.2; // tanpa NPWP: +20%
  const pph21 = Math.round(yearlyTax / 12);

  const netSalary =
    basicSalary -
    absentDeduction +
    tripAllowance +
    medicalReimburse -
    bpjsKesehatan -
    pph21;

  return {
    basicSalary,
    absentDays: att.alpha,
    absentDeduction,
    tripAllowance,
    medicalReimburse,
    bpjsKesehatan,
    pph21,
    netSalary,
  };
}

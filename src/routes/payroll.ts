import { desc, eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db";
import { bankAccounts, departments, payrolls, users } from "../db/schema";
import { adminOnly, auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { generatePayrollSchema, salarySchema } from "../schemas";
import { generateAllSummaries } from "../services/attendanceSummary";
import { calculatePayroll } from "../services/payroll";
import { toId } from "../utils";

const router = Router();
router.use(auth);

// Admin: atur gaji pokok
router.patch(
  "/salary/:userId",
  adminOnly,
  validate(salarySchema),
  async (req, res) => {
    const userId = toId(req.params.userId);
    if (!userId) return res.status(400).json({ message: "userId tidak valid" });

    const [user] = await db
      .update(users)
      .set({ salary: req.body.salary })
      .where(eq(users.id, userId))
      .returning({ id: users.id, name: users.name, salary: users.salary });

    if (!user) return res.status(404).json({ message: "User tidak ditemukan" });
    res.json(user);
  },
);

// Admin: generate gaji semua karyawan
router.post(
  "/generate",
  adminOnly,
  validate(generatePayrollSchema),
  async (req, res) => {
    const { period, refreshAttendance } = req.body;

    // hitung ulang rekap dari absen harian (opsional)
    if (refreshAttendance) await generateAllSummaries(period);

    const employees = await db
      .select()
      .from(users)
      .where(eq(users.role, "employee"));
    const generated = [];
    const skipped = [];

    for (const emp of employees) {
      const calc = await calculatePayroll(emp, period);
      if (!calc) {
        skipped.push({
          employeeId: emp.id,
          name: emp.name,
          reason: "Rekap absensi belum ada",
        });
        continue;
      }
      const [row] = await db
        .insert(payrolls)
        .values({ employeeId: emp.id, period, ...calc })
        .onConflictDoUpdate({
          target: [payrolls.employeeId, payrolls.period],
          set: { ...calc },
        })
        .returning();
      generated.push(row);
    }

    res.json({
      period,
      generated: generated.length,
      skipped,
      payrolls: generated,
    });
  },
);
// Admin: daftar gaji + info rekening
router.get("/", adminOnly, async (req, res) => {
  const period = String(req.query.period ?? "");
  const rows = await db
    .select({
      employeeId: payrolls.employeeId,
      name: users.name,
      department: departments.name,
      period: payrolls.period,
      basicSalary: payrolls.basicSalary,
      absentDeduction: payrolls.absentDeduction,
      tripAllowance: payrolls.tripAllowance,
      medicalReimburse: payrolls.medicalReimburse,
      bpjsKesehatan: payrolls.bpjsKesehatan,
      pph21: payrolls.pph21,
      netSalary: payrolls.netSalary,
      bank: bankAccounts.bank,
      accountNo: bankAccounts.accountNo,
    })
    .from(payrolls)
    .innerJoin(users, eq(users.id, payrolls.employeeId))
    .leftJoin(departments, eq(departments.id, users.departmentId))
    .leftJoin(bankAccounts, eq(bankAccounts.employeeId, payrolls.employeeId))
    .where(period ? eq(payrolls.period, period) : undefined)
    .orderBy(desc(payrolls.period), users.id);

  res.json(rows.map((r) => ({ ...r, siapTransfer: Boolean(r.accountNo) })));
});

// Karyawan: slip gaji sendiri
router.get("/me", async (req, res) => {
  const rows = await db
    .select()
    .from(payrolls)
    .where(eq(payrolls.employeeId, res.locals.userId))
    .orderBy(desc(payrolls.period));
  res.json(rows);
});

export default router;

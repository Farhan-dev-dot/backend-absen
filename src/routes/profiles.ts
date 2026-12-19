import { eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db";
import { bankAccounts, departments, taxProfiles, users } from "../db/schema";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { bankSchema } from "../schemas";

const router = Router();
router.use(auth);

router.get("/", async (req, res) => {
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      salary: users.salary,
      department: departments.name,
      bank: bankAccounts.bank,
      accountNo: bankAccounts.accountNo,
      ptkpStatus: taxProfiles.ptkpStatus,
      hasNpwp: taxProfiles.hasNpwp,
    })
    .from(users)
    .leftJoin(departments, eq(departments.id, users.departmentId))
    .leftJoin(bankAccounts, eq(bankAccounts.employeeId, users.id))
    .leftJoin(taxProfiles, eq(taxProfiles.employeeId, users.id))
    .where(eq(users.id, res.locals.userId));
  res.json(row);
});

// Karyawan mengisi / mengubah rekening sendiri
router.put("/bank", validate(bankSchema), async (req, res) => {
  const [row] = await db
    .insert(bankAccounts)
    .values({ employeeId: res.locals.userId, ...req.body })
    .onConflictDoUpdate({ target: bankAccounts.employeeId, set: req.body })
    .returning();
  res.json(row);
});

export default router;

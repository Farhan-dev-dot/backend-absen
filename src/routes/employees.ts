import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Router } from "express";
import { db } from "../db";
import { bankAccounts, departments, taxProfiles, users } from "../db/schema";
import { adminOnly, auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  bankSchema,
  employeeCreateSchema,
  employeeUpdateSchema,
  taxSchema,
} from "../schemas";
import { toId } from "../utils";

const router = Router();
router.use(auth, adminOnly);

const publicCols = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  departmentId: users.departmentId,
  managerId: users.managerId,
  salary: users.salary,
};

router.get("/", async (req, res) => {
  const manager = alias(users, "manager");
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      salary: users.salary,
      department: departments.name,
      manager: manager.name,
      bank: bankAccounts.bank,
      accountNo: bankAccounts.accountNo,
      ptkpStatus: taxProfiles.ptkpStatus,
      hasNpwp: taxProfiles.hasNpwp,
    })
    .from(users)
    .leftJoin(departments, eq(departments.id, users.departmentId))
    .leftJoin(manager, eq(manager.id, users.managerId))
    .leftJoin(bankAccounts, eq(bankAccounts.employeeId, users.id))
    .leftJoin(taxProfiles, eq(taxProfiles.employeeId, users.id))
    .orderBy(users.id);
  res.json(rows);
});

router.post("/", validate(employeeCreateSchema), async (req, res) => {
  const b = req.body;
  const [exist] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, b.email));
  if (exist) return res.status(409).json({ message: "Email sudah terdaftar" });

  const [row] = await db
    .insert(users)
    .values({
      name: b.name,
      email: b.email,
      password: await bcrypt.hash(b.password, 10),
      role: b.role ?? "employee",
      departmentId: b.departmentId ?? null,
      managerId: b.managerId ?? null,
      salary: b.salary ?? 0,
    })
    .returning(publicCols);
  res.status(201).json(row);
});

router.patch("/:id", validate(employeeUpdateSchema), async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ message: "id tidak valid" });
  if (Object.keys(req.body).length === 0)
    return res.status(400).json({ message: "Tidak ada data yang diubah" });
  if (req.body.managerId === id)
    return res.status(400).json({ message: "Atasan tidak boleh diri sendiri" });

  const [row] = await db
    .update(users)
    .set(req.body)
    .where(eq(users.id, id))
    .returning(publicCols);
  if (!row)
    return res.status(404).json({ message: "Karyawan tidak ditemukan" });
  res.json(row);
});

// Atur rekening bank karyawan
router.put("/:id/bank", validate(bankSchema), async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ message: "id tidak valid" });
  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, id));
  if (!u) return res.status(404).json({ message: "Karyawan tidak ditemukan" });

  const [row] = await db
    .insert(bankAccounts)
    .values({ employeeId: id, ...req.body })
    .onConflictDoUpdate({ target: bankAccounts.employeeId, set: req.body })
    .returning();
  res.json(row);
});

// Atur profil pajak (PTKP dan NPWP)
router.put("/:id/tax", validate(taxSchema), async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ message: "id tidak valid" });
  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, id));
  if (!u) return res.status(404).json({ message: "Karyawan tidak ditemukan" });

  const [row] = await db
    .insert(taxProfiles)
    .values({ employeeId: id, ...req.body })
    .onConflictDoUpdate({ target: taxProfiles.employeeId, set: req.body })
    .returning();
  res.json(row);
});

export default router;

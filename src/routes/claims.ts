import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db";
import { medicalClaims, users } from "../db/schema";
import { adminOnly, auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { medicalPolicy } from "../policy";
import { claimSchema, claimStatusSchema } from "../schemas";

const router = Router();
router.use(auth);

// tambahkan info nominal yang akan dibayar (setelah plafon)
const withPayable = <
  T extends { status: string; type: string; amount: number },
>(
  r: T,
) => ({
  ...r,
  dibayar:
    r.status === "APPROVED"
      ? Math.min(r.amount, medicalPolicy.caps[r.type] ?? 0)
      : 0,
});

router.post("/", validate(claimSchema), async (req, res) => {
  const [row] = await db
    .insert(medicalClaims)
    .values({
      ...req.body,
      claimId: `MC-${Date.now()}`,
      employeeId: res.locals.userId,
      status: "PENDING",
    })
    .returning();
  res.status(201).json(row);
});

router.get("/me", async (req, res) => {
  const rows = await db
    .select()
    .from(medicalClaims)
    .where(eq(medicalClaims.employeeId, res.locals.userId))
    .orderBy(desc(medicalClaims.claimDate));
  res.json(rows.map(withPayable));
});

// Admin: ?status=PENDING
router.get("/", adminOnly, async (req, res) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const rows = await db
    .select({
      claimId: medicalClaims.claimId,
      employeeId: medicalClaims.employeeId,
      name: users.name,
      claimDate: medicalClaims.claimDate,
      type: medicalClaims.type,
      amount: medicalClaims.amount,
      status: medicalClaims.status,
    })
    .from(medicalClaims)
    .innerJoin(users, eq(users.id, medicalClaims.employeeId))
    .where(status ? eq(medicalClaims.status, status) : undefined)
    .orderBy(desc(medicalClaims.claimDate));
  res.json(rows.map(withPayable));
});

router.patch(
  "/:claimId/status",
  adminOnly,
  validate(claimStatusSchema),
  async (req, res) => {
    const [row] = await db
      .update(medicalClaims)
      .set({ status: req.body.status })
      .where(
        and(
          eq(medicalClaims.claimId, req.params.claimId),
          eq(medicalClaims.status, "PENDING"),
        ),
      )
      .returning();
    if (!row)
      return res
        .status(404)
        .json({ message: "Klaim tidak ditemukan atau sudah diproses" });
    res.json(withPayable(row));
  },
);

export default router;

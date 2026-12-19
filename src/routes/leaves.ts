import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db";
import { leaveRequests, users } from "../db/schema";
import { adminOnly, auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { leaveSchema, leaveStatusSchema } from "../schemas";
import { toId } from "../utils";

const router = Router();
router.use(auth);

router.post("/", validate(leaveSchema), async (req, res) => {
  const [row] = await db
    .insert(leaveRequests)
    .values({ ...req.body, employeeId: res.locals.userId, status: "PENDING" })
    .returning();
  res.status(201).json(row);
});

router.get("/me", async (req, res) => {
  const rows = await db
    .select()
    .from(leaveRequests)
    .where(eq(leaveRequests.employeeId, res.locals.userId))
    .orderBy(desc(leaveRequests.createdAt));
  res.json(rows);
});

// Admin: ?status=PENDING
router.get("/", adminOnly, async (req, res) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const rows = await db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      name: users.name,
      type: leaveRequests.type,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      reason: leaveRequests.reason,
      status: leaveRequests.status,
    })
    .from(leaveRequests)
    .innerJoin(users, eq(users.id, leaveRequests.employeeId))
    .where(status ? eq(leaveRequests.status, status) : undefined)
    .orderBy(desc(leaveRequests.createdAt));
  res.json(rows);
});

router.patch(
  "/:id/status",
  adminOnly,
  validate(leaveStatusSchema),
  async (req, res) => {
    const id = toId(req.params.id);
    if (!id) return res.status(400).json({ message: "id tidak valid" });

    const [row] = await db
      .update(leaveRequests)
      .set({ status: req.body.status })
      .where(and(eq(leaveRequests.id, id), eq(leaveRequests.status, "PENDING")))
      .returning();
    if (!row)
      return res
        .status(404)
        .json({ message: "Pengajuan tidak ditemukan atau sudah diproses" });
    res.json(row);
  },
);

export default router;

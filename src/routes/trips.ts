import { and, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db";
import { businessTrips, users } from "../db/schema";
import { adminOnly, auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { tripSchema, tripStatusSchema } from "../schemas";

const router = Router();
router.use(auth);

router.post("/", validate(tripSchema), async (req, res) => {
  const [row] = await db
    .insert(businessTrips)
    .values({
      ...req.body,
      tripId: `BT-${Date.now()}`,
      employeeId: res.locals.userId,
      status: "PLANNED",
    })
    .returning();
  res.status(201).json(row);
});

router.get("/me", async (req, res) => {
  const rows = await db
    .select()
    .from(businessTrips)
    .where(eq(businessTrips.employeeId, res.locals.userId))
    .orderBy(desc(businessTrips.startDate));
  res.json(rows);
});

// Admin: ?status=PLANNED
router.get("/", adminOnly, async (req, res) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const rows = await db
    .select({
      tripId: businessTrips.tripId,
      employeeId: businessTrips.employeeId,
      name: users.name,
      destination: businessTrips.destination,
      startDate: businessTrips.startDate,
      endDate: businessTrips.endDate,
      dailyAllowance: businessTrips.dailyAllowance,
      transportCost: businessTrips.transportCost,
      accommodationCost: businessTrips.accommodationCost,
      status: businessTrips.status,
    })
    .from(businessTrips)
    .innerJoin(users, eq(users.id, businessTrips.employeeId))
    .where(status ? eq(businessTrips.status, status) : undefined)
    .orderBy(desc(businessTrips.startDate));
  res.json(rows);
});

// Admin: tandai perjalanan selesai (dibayar di payroll) atau batal
router.patch(
  "/:tripId/status",
  adminOnly,
  validate(tripStatusSchema),
  async (req, res) => {
    const [row] = await db
      .update(businessTrips)
      .set({ status: req.body.status })
      .where(
        and(
          eq(businessTrips.tripId, req.params.tripId),
          eq(businessTrips.status, "PLANNED"),
        ),
      )
      .returning();
    if (!row)
      return res
        .status(404)
        .json({ message: "Perjalanan tidak ditemukan atau sudah diproses" });
    res.json(row);
  },
);

export default router;

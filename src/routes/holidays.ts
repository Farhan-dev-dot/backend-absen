import { eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "../db";
import { holidays } from "../db/schema";
import { adminOnly, auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { holidaySchema } from "../schemas";

const router = Router();
router.use(auth);

router.get("/", async (req, res) => {
  res.json(await db.select().from(holidays).orderBy(holidays.date));
});

router.post("/", adminOnly, validate(holidaySchema), async (req, res) => {
  const [row] = await db
    .insert(holidays)
    .values(req.body)
    .onConflictDoNothing()
    .returning();
  if (!row) return res.status(409).json({ message: "Tanggal libur sudah ada" });
  res.status(201).json(row);
});

router.delete("/:date", adminOnly, async (req, res) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req.params.date))
    return res.status(400).json({ message: "Format date harus YYYY-MM-DD" });
  const [row] = await db
    .delete(holidays)
    .where(eq(holidays.date, req.params.date))
    .returning();
  if (!row)
    return res.status(404).json({ message: "Tanggal libur tidak ditemukan" });
  res.json({ deleted: row });
});

export default router;

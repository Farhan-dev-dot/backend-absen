import { Router } from "express";
import { db } from "../db";
import { departments } from "../db/schema";
import { adminOnly, auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { departmentSchema } from "../schemas";

const router = Router();
router.use(auth);

router.get("/", async (req, res) => {
  res.json(await db.select().from(departments).orderBy(departments.id));
});

router.post("/", adminOnly, validate(departmentSchema), async (req, res) => {
  const [row] = await db.insert(departments).values(req.body).returning();
  res.status(201).json(row);
});

export default router;

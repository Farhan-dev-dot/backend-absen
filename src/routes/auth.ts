import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { db } from "../db";
import { users } from "../db/schema";
import { validate } from "../middleware/validate";
import { loginSchema, registerSchema } from "../schemas";

const router = Router();

router.post("/register", validate(registerSchema), async (req, res) => {
  const { name, email, password } = req.body;

  const [exist] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email));
  if (exist) return res.status(409).json({ message: "Email sudah terdaftar" });

  const [user] = await db
    .insert(users)
    .values({ name, email, password: await bcrypt.hash(password, 10) })
    .returning({ id: users.id, name: users.name, email: users.email });
  res.status(201).json(user);
});

router.post("/login", validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ message: "Email atau password salah" });

  const token = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET!,
    { expiresIn: "1d" },
  );
  res.json({ token });
});

export default router;

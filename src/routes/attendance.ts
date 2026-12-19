import { and, between, desc, eq, isNull } from "drizzle-orm";
import { Router } from "express";
import { WORK_START } from "../config";
import { db } from "../db";
import { attendances, attendanceSummaries, users } from "../db/schema";
import { adminOnly, auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { periodBodySchema, periodSchema } from "../schemas";
import {
  generateAllSummaries,
  periodRange,
} from "../services/attendanceSummary";
import { todayWIB } from "../utils";

const router = Router();
router.use(auth);

const nowWIB = () =>
  new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Jakarta",
    hour12: false,
  });
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// ---------- Karyawan ----------
router.post("/check-in", async (req, res) => {
  const userId = res.locals.userId;
  const date = todayWIB();

  const exist = await db
    .select()
    .from(attendances)
    .where(and(eq(attendances.userId, userId), eq(attendances.date, date)));
  if (exist.length)
    return res.status(400).json({ message: "Sudah absen masuk hari ini" });

  const lateMinutes = Math.max(toMinutes(nowWIB()) - toMinutes(WORK_START), 0);
  const [row] = await db
    .insert(attendances)
    .values({
      userId,
      date,
      checkIn: new Date(),
      status: lateMinutes > 0 ? "terlambat" : "hadir",
      lateMinutes,
    })
    .returning();
  res.status(201).json(row);
});

router.post("/check-out", async (req, res) => {
  const [row] = await db
    .update(attendances)
    .set({ checkOut: new Date() })
    .where(
      and(
        eq(attendances.userId, res.locals.userId),
        eq(attendances.date, todayWIB()),
        isNull(attendances.checkOut),
      ),
    )
    .returning();
  if (!row)
    return res
      .status(400)
      .json({ message: "Belum absen masuk atau sudah absen pulang" });
  res.json(row);
});

router.get("/me", async (req, res) => {
  const rows = await db
    .select()
    .from(attendances)
    .where(eq(attendances.userId, res.locals.userId))
    .orderBy(desc(attendances.date));
  res.json(rows);
});

// ---------- Admin ----------

// Siapa sudah / belum absen pada tanggal tertentu (default hari ini): ?date=2026-12-19
router.get("/", adminOnly, async (req, res) => {
  const date = String(req.query.date ?? todayWIB());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
    return res.status(400).json({ message: "Format date harus YYYY-MM-DD" });

  const present = await db
    .select({
      employeeId: users.id,
      name: users.name,
      checkIn: attendances.checkIn,
      checkOut: attendances.checkOut,
      status: attendances.status,
      lateMinutes: attendances.lateMinutes,
    })
    .from(attendances)
    .innerJoin(users, eq(users.id, attendances.userId))
    .where(eq(attendances.date, date))
    .orderBy(attendances.checkIn);

  const all = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.role, "employee"));
  const ids = new Set(present.map((p) => p.employeeId));
  res.json({
    date,
    hadir: present,
    belumAbsen: all.filter((u) => !ids.has(u.id)),
  });
});

// Rekap per karyawan untuk satu bulan: ?period=2026-12
router.get("/recap", adminOnly, async (req, res) => {
  const period = String(req.query.period ?? "");
  if (!periodSchema.safeParse(period).success)
    return res.status(400).json({ message: "Format period harus YYYY-MM" });

  const { start, end } = periodRange(period);
  const emps = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.role, "employee"))
    .orderBy(users.id);
  const rows = await db
    .select()
    .from(attendances)
    .where(between(attendances.date, start, end));

  const recap = emps.map((e) => {
    const mine = rows.filter((r) => r.userId === e.id);
    return {
      employeeId: e.id,
      name: e.name,
      hadir: mine.length,
      terlambat: mine.filter((r) => r.status === "terlambat").length,
      totalMenitTerlambat: mine.reduce((s, r) => s + r.lateMinutes, 0),
      belumCheckOut: mine.filter((r) => !r.checkOut).length,
    };
  });
  res.json({ period, recap });
});

// Hitung rekap bulanan (hadir/sakit/cuti/alpha) dari absen harian + izin + libur
router.post(
  "/summary/generate",
  adminOnly,
  validate(periodBodySchema),
  async (req, res) => {
    const rows = await generateAllSummaries(req.body.period);
    res.json({ period: req.body.period, count: rows.length, summaries: rows });
  },
);

// Lihat hasil rekap bulanan: ?period=2026-12
router.get("/summary", adminOnly, async (req, res) => {
  const period = String(req.query.period ?? "");
  if (!periodSchema.safeParse(period).success)
    return res.status(400).json({ message: "Format period harus YYYY-MM" });

  const rows = await db
    .select({
      employeeId: attendanceSummaries.employeeId,
      name: users.name,
      hariKerja: attendanceSummaries.hariKerja,
      hadir: attendanceSummaries.hadir,
      sakit: attendanceSummaries.sakit,
      cuti: attendanceSummaries.cuti,
      alpha: attendanceSummaries.alpha,
    })
    .from(attendanceSummaries)
    .innerJoin(users, eq(users.id, attendanceSummaries.employeeId))
    .where(eq(attendanceSummaries.period, period))
    .orderBy(users.id);
  res.json({ period, summaries: rows });
});

export default router;

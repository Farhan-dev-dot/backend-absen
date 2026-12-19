import {
  AnyPgColumn,
  boolean,
  date,
  integer,
  pgTable,
  serial,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
});

// users = akun login sekaligus data karyawan
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 150 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default("employee"),
  departmentId: integer("department_id").references(() => departments.id),
  managerId: integer("manager_id").references((): AnyPgColumn => users.id),
  salary: integer("salary").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const bankAccounts = pgTable("bank_accounts", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .unique()
    .references(() => users.id),
  bank: varchar("bank", { length: 50 }).notNull(),
  accountNo: varchar("account_no", { length: 30 }).notNull(),
});

// Absen harian (check-in / check-out dari aplikasi)
export const attendances = pgTable(
  "attendances",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    date: date("date", { mode: "string" }).notNull(),
    checkIn: timestamp("check_in").notNull(),
    checkOut: timestamp("check_out"),
    status: varchar("status", { length: 20 }).notNull().default("hadir"),
    lateMinutes: integer("late_minutes").notNull().default(0),
  },
  (t) => [unique().on(t.userId, t.date)],
);

// Rekap absensi bulanan (inilah yang dibaca payroll)
export const attendanceSummaries = pgTable(
  "attendance_summaries",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => users.id),
    period: varchar("period", { length: 7 }).notNull(), // "2026-11"
    hariKerja: integer("hari_kerja").notNull(),
    hadir: integer("hadir").notNull(),
    sakit: integer("sakit").notNull(),
    cuti: integer("cuti").notNull(),
    alpha: integer("alpha").notNull(),
  },
  (t) => [unique().on(t.employeeId, t.period)],
);

export const businessTrips = pgTable("business_trips", {
  tripId: varchar("trip_id", { length: 20 }).primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => users.id),
  destination: varchar("destination", { length: 100 }).notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  dailyAllowance: integer("daily_allowance").notNull(),
  transportCost: integer("transport_cost").notNull(),
  accommodationCost: integer("accommodation_cost").notNull(),
  status: varchar("status", { length: 20 }).notNull(), // PLANNED / COMPLETED / CANCELLED
});

export const medicalClaims = pgTable("medical_claims", {
  claimId: varchar("claim_id", { length: 20 }).primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => users.id),
  claimDate: date("claim_date", { mode: "string" }).notNull(),
  type: varchar("type", { length: 30 }).notNull(), // RAWAT_JALAN / RAWAT_INAP / KACAMATA
  amount: integer("amount").notNull(),
  status: varchar("status", { length: 20 }).notNull(), // PENDING / APPROVED / REJECTED
});

export const taxProfiles = pgTable("tax_profiles", {
  employeeId: integer("employee_id")
    .primaryKey()
    .references(() => users.id),
  ptkpStatus: varchar("ptkp_status", { length: 10 }).notNull(), // TK/0, K/0, K/1, ...
  hasNpwp: boolean("has_npwp").notNull().default(true),
});

export const payrolls = pgTable(
  "payrolls",
  {
    id: serial("id").primaryKey(),
    employeeId: integer("employee_id")
      .notNull()
      .references(() => users.id),
    period: varchar("period", { length: 7 }).notNull(),
    basicSalary: integer("basic_salary").notNull(),
    absentDays: integer("absent_days").notNull(),
    absentDeduction: integer("absent_deduction").notNull(),
    tripAllowance: integer("trip_allowance").notNull(),
    medicalReimburse: integer("medical_reimburse").notNull(),
    bpjsKesehatan: integer("bpjs_kesehatan").notNull(),
    pph21: integer("pph21").notNull(),
    netSalary: integer("net_salary").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [unique().on(t.employeeId, t.period)],
);
export const holidays = pgTable("holidays", {
  date: date("date", { mode: "string" }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
});

export const leaveRequests = pgTable("leave_requests", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => users.id),
  type: varchar("type", { length: 10 }).notNull(), // SAKIT / CUTI
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  reason: varchar("reason", { length: 255 }),
  status: varchar("status", { length: 20 }).notNull().default("PENDING"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

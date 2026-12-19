import { z } from "zod";

const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format harus YYYY-MM-DD");
export const periodSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Format harus YYYY-MM");
const money = z.number().int().min(0);
const id = z.number().int().positive();

const validRange = {
  check: (o: { startDate: string; endDate: string }) =>
    o.endDate >= o.startDate,
  opts: { message: "endDate tidak boleh sebelum startDate", path: ["endDate"] },
};

// auth
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(150),
  password: z.string().min(6).max(100),
});
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

// payroll & absensi
export const salarySchema = z.object({ salary: money });
export const periodBodySchema = z.object({ period: periodSchema });
export const generatePayrollSchema = z.object({
  period: periodSchema,
  refreshAttendance: z.boolean().optional(),
});

// izin / cuti
export const leaveSchema = z
  .object({
    type: z.enum(["SAKIT", "CUTI"]),
    startDate: dateStr,
    endDate: dateStr,
    reason: z.string().max(255).optional(),
  })
  .refine(validRange.check, validRange.opts);
export const leaveStatusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
});

// klaim medical
export const claimSchema = z.object({
  claimDate: dateStr,
  type: z.enum(["RAWAT_JALAN", "RAWAT_INAP", "KACAMATA"]),
  amount: z.number().int().positive(),
});
export const claimStatusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
});

// perjalanan dinas
export const tripSchema = z
  .object({
    destination: z.string().trim().min(2).max(100),
    startDate: dateStr,
    endDate: dateStr,
    dailyAllowance: money,
    transportCost: money,
    accommodationCost: money,
  })
  .refine(validRange.check, validRange.opts);
export const tripStatusSchema = z.object({
  status: z.enum(["COMPLETED", "CANCELLED"]),
});

// rekening & pajak
export const bankSchema = z.object({
  bank: z.string().trim().min(2).max(50),
  accountNo: z
    .string()
    .regex(/^\d{6,30}$/, "Nomor rekening harus 6-30 digit angka"),
});
export const taxSchema = z.object({
  ptkpStatus: z.enum(["TK/0", "K/0", "K/1", "K/2", "K/3"]),
  hasNpwp: z.boolean(),
});

// karyawan & departemen & libur
const employeeFields = {
  name: z.string().trim().min(2).max(100),
  role: z.enum(["employee", "admin"]),
  departmentId: id.nullable(),
  managerId: id.nullable(),
  salary: money,
};
export const employeeCreateSchema = z
  .object({
    ...employeeFields,
    email: z.string().trim().toLowerCase().email().max(150),
    password: z.string().min(6).max(100),
  })
  .partial({ role: true, departmentId: true, managerId: true, salary: true });
export const employeeUpdateSchema = z.object(employeeFields).partial();
export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
});
export const holidaySchema = z.object({
  date: dateStr,
  name: z.string().trim().min(2).max(100),
});

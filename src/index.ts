import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import attendanceRoutes from "./routes/attendance";
import authRoutes from "./routes/auth";
import claimRoutes from "./routes/claims";
import departmentRoutes from "./routes/departments";
import employeeRoutes from "./routes/employees";
import holidayRoutes from "./routes/holidays";
import leaveRoutes from "./routes/leaves";
import payrollRoutes from "./routes/payroll";
import profileRoutes from "./routes/profile";
import tripRoutes from "./routes/trips";

const app = express();
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/claims", claimRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/holidays", holidayRoutes);

app.use((req, res) =>
  res.status(404).json({ message: "Endpoint tidak ditemukan" }),
);

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  const code = err?.cause?.code ?? err?.code;
  if (err?.type === "entity.parse.failed")
    return res.status(400).json({ message: "JSON tidak valid" });
  if (code === "23503")
    return res.status(400).json({
      message: "Data referensi tidak ditemukan (cek departmentId / managerId)",
    });
  if (code === "23505")
    return res.status(409).json({ message: "Data duplikat" });
  console.error(err);
  res.status(500).json({ message: "Terjadi kesalahan server" });
});

app.listen(process.env.PORT || 3000, () =>
  console.log(`Server jalan di port ${process.env.PORT || 3000}`),
);

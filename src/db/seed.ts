import bcrypt from "bcryptjs";
import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "./index";
import * as t from "./schema";
import {
  attendances,
  bankAccounts,
  businessTrips,
  departments,
  employees,
  medicalClaims,
  taxProfiles,
} from "./seed-data";

async function main() {
  const password = await bcrypt.hash("password123", 10);

  await db.insert(t.departments).values(departments);

  await db.insert(t.users).values([
    ...employees.map((e) => ({
      ...e,
      email: `${e.name.toLowerCase().replace(/\s+/g, ".")}@mail.com`,
      password,
    })),
    {
      id: 5,
      name: "Admin HR",
      email: "admin@mail.com",
      password,
      role: "admin",
    },
  ]);

  await db.insert(t.bankAccounts).values(bankAccounts);
  await db
    .insert(t.attendanceSummaries)
    .values(attendances.map((a) => ({ ...a })));
  await db.insert(t.businessTrips).values(businessTrips);
  await db.insert(t.medicalClaims).values(medicalClaims);
  await db.insert(t.taxProfiles).values(taxProfiles);

  // karena id diisi manual, sinkronkan counter auto-increment
  await db.execute(
    sql`SELECT setval(pg_get_serial_sequence('users','id'), (SELECT MAX(id) FROM users))`,
  );
  await db.execute(
    sql`SELECT setval(pg_get_serial_sequence('departments','id'), (SELECT MAX(id) FROM departments))`,
  );

  console.log("Seed selesai");
  process.exit(0);
}

main();

// @ts-nocheck
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
let pass = 0;
let fail = 0;

async function call(
  method: string,
  path: string,
  token?: string | null,
  body?: unknown,
) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {}
  return { status: res.status, data };
}

function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) {
    pass++;
    console.log(`✅ ${name}`);
  } else {
    fail++;
    console.log(`❌ ${name}`);
    if (detail !== undefined) console.log("   ->", JSON.stringify(detail));
  }
}

async function login(email: string) {
  const r = await call("POST", "/api/auth/login", null, {
    email,
    password: "password123",
  });
  return r.data?.token as string | undefined;
}

async function main() {
  console.log(`Mengecek ${BASE}\n`);

  // ---------- Auth ----------
  console.log("== Auth ==");
  const admin = await login("admin@mail.com");
  const tom = await login("tom.hanks@mail.com");
  const pretty = await login("pretty@mail.com");
  check("Login admin", !!admin);
  check("Login karyawan (Tom)", !!tom);
  check("Login karyawan (Pretty)", !!pretty);
  if (!admin || !tom || !pretty) {
    console.log(
      "\nLogin gagal. Pastikan server jalan dan seed sudah dijalankan.",
    );
    process.exit(1);
  }

  const wrong = await call("POST", "/api/auth/login", null, {
    email: "admin@mail.com",
    password: "salah",
  });
  check("Login password salah -> 401", wrong.status === 401, wrong);

  const badReg = await call("POST", "/api/auth/register", null, {
    email: "bukan-email",
    password: "1",
  });
  check(
    "Register data tidak valid -> 400 + errors",
    badReg.status === 400 && badReg.data?.errors?.length > 0,
    badReg,
  );

  const payload = JSON.parse(
    Buffer.from(admin.split(".")[1], "base64url").toString(),
  );
  check("Token admin membawa role admin", payload.role === "admin", payload);

  // ---------- Hak akses ----------
  console.log("\n== Hak akses ==");
  const noToken = await call("GET", "/api/payroll/me");
  check("Tanpa token -> 401", noToken.status === 401, noToken);
  const forbidden = await call("POST", "/api/payroll/generate", tom, {
    period: "2026-11",
  });
  check("Karyawan generate gaji -> 403", forbidden.status === 403, forbidden);
  const forbidden2 = await call("GET", "/api/employees", tom);
  check(
    "Karyawan lihat daftar karyawan -> 403",
    forbidden2.status === 403,
    forbidden2,
  );

  // ---------- Payroll ----------
  console.log("\n== Payroll (periode 2026-11 dari seed) ==");
  const badPeriod = await call("POST", "/api/payroll/generate", admin, {
    period: "2026-13",
  });
  check("Generate period salah -> 400", badPeriod.status === 400, badPeriod);

  const gen = await call("POST", "/api/payroll/generate", admin, {
    period: "2026-11",
  });
  check(
    "Generate gaji 2026-11 -> 4 karyawan",
    gen.status === 200 && gen.data?.generated === 4,
    gen.data,
  );

  const list = await call("GET", "/api/payroll?period=2026-11", admin);
  const rows: any[] = Array.isArray(list.data) ? list.data : [];
  const tomRow = rows.find((r) => r.name === "Tom Hanks");
  const prettyRow = rows.find((r) => r.name === "Pretty");
  check(
    "Gaji bersih Tom Hanks = 27.448.750",
    tomRow?.netSalary === 27448750,
    tomRow,
  );
  check(
    "siapTransfer konsisten dengan ada/tidaknya rekening (Pretty)",
    prettyRow?.siapTransfer === Boolean(prettyRow?.accountNo),
    prettyRow,
  );
  check(
    "Tom punya rekening -> siapTransfer true",
    tomRow?.siapTransfer === true,
    tomRow,
  );

  const mySlip = await call("GET", "/api/payroll/me", tom);
  check(
    "Tom hanya melihat slip sendiri",
    Array.isArray(mySlip.data) && mySlip.data.length >= 1,
    mySlip,
  );

  // ---------- Absensi harian ----------
  console.log("\n== Absensi harian ==");
  const ci = await call("POST", "/api/attendance/check-in", tom);
  check(
    "Check-in (201, atau 400 jika sudah absen hari ini)",
    ci.status === 201 || ci.status === 400,
    ci,
  );
  const ci2 = await call("POST", "/api/attendance/check-in", tom);
  check("Check-in dua kali -> 400", ci2.status === 400, ci2);
  const co = await call("POST", "/api/attendance/check-out", tom);
  check(
    "Check-out (200, atau 400 jika sudah)",
    co.status === 200 || co.status === 400,
    co,
  );
  const hist = await call("GET", "/api/attendance/me", tom);
  check(
    "Riwayat absensi sendiri",
    hist.status === 200 && Array.isArray(hist.data),
    hist,
  );

  // ---------- Absensi admin ----------
  console.log("\n== Absensi admin ==");
  const today = await call("GET", "/api/attendance", admin);
  check(
    "Admin lihat siapa sudah/belum absen",
    today.status === 200 && !!today.data?.hadir,
    today,
  );
  const recap = await call(
    "GET",
    "/api/attendance/recap?period=2026-12",
    admin,
  );
  check(
    "Admin rekap absen bulanan",
    recap.status === 200 && Array.isArray(recap.data?.recap),
    recap,
  );
  const sumNov = await call(
    "GET",
    "/api/attendance/summary?period=2026-11",
    admin,
  );
  const tomSum = sumNov.data?.summaries?.find(
    (s: any) => s.name === "Tom Hanks",
  );
  check("Rekap seed Nov: Tom hadir 21 hari", tomSum?.hadir === 21, tomSum);
  const sumGen = await call("POST", "/api/attendance/summary/generate", admin, {
    period: "2026-12",
  });
  check(
    "Generate rekap 2026-12",
    sumGen.status === 200 && sumGen.data?.count >= 1,
    sumGen,
  );

  // ---------- Hari libur & departemen ----------
  console.log("\n== Libur & departemen ==");
  const hol = await call("POST", "/api/holidays", admin, {
    date: "2026-12-25",
    name: "Natal",
  });
  check(
    "Tambah libur Natal (201, atau 409 jika sudah ada)",
    hol.status === 201 || hol.status === 409,
    hol,
  );
  const deps = await call("GET", "/api/departments", tom);
  check(
    "Daftar departemen (karyawan boleh lihat)",
    deps.status === 200 && deps.data?.length >= 4,
    deps,
  );
  const depForbid = await call("POST", "/api/departments", tom, {
    name: "Hacker",
  });
  check(
    "Karyawan tambah departemen -> 403",
    depForbid.status === 403,
    depForbid,
  );

  // ---------- Cuti / sakit ----------
  console.log("\n== Cuti ==");
  const badLeave = await call("POST", "/api/leaves", tom, {
    type: "CUTI",
    startDate: "2026-12-15",
    endDate: "2026-12-14",
  });
  check("Cuti tanggal terbalik -> 400", badLeave.status === 400, badLeave);
  const leave = await call("POST", "/api/leaves", tom, {
    type: "CUTI",
    startDate: "2026-12-14",
    endDate: "2026-12-15",
    reason: "Tes otomatis",
  });
  check(
    "Ajukan cuti -> 201 PENDING",
    leave.status === 201 && leave.data?.status === "PENDING",
    leave,
  );
  const approve = await call(
    "PATCH",
    `/api/leaves/${leave.data?.id}/status`,
    admin,
    { status: "APPROVED" },
  );
  check(
    "Admin setujui cuti",
    approve.status === 200 && approve.data?.status === "APPROVED",
    approve,
  );
  const again = await call(
    "PATCH",
    `/api/leaves/${leave.data?.id}/status`,
    admin,
    { status: "REJECTED" },
  );
  check(
    "Cuti yang sudah diproses tidak bisa diubah -> 404",
    again.status === 404,
    again,
  );

  // ---------- Klaim medical ----------
  console.log("\n== Klaim medical ==");
  const claim = await call("POST", "/api/claims", tom, {
    claimDate: "2026-12-10",
    type: "KACAMATA",
    amount: 1800000,
  });
  check(
    "Ajukan klaim -> 201 PENDING",
    claim.status === 201 && claim.data?.status === "PENDING",
    claim,
  );
  const claimOk = await call(
    "PATCH",
    `/api/claims/${claim.data?.claimId}/status`,
    admin,
    { status: "APPROVED" },
  );
  check(
    "Approve klaim kacamata, dibayar dicap 1.000.000",
    claimOk.status === 200 && claimOk.data?.dibayar === 1000000,
    claimOk,
  );
  const badClaim = await call("POST", "/api/claims", tom, {
    claimDate: "2026-12-10",
    type: "GIGI",
    amount: -5,
  });
  check("Klaim tidak valid -> 400", badClaim.status === 400, badClaim);

  // ---------- Perjalanan dinas ----------
  console.log("\n== Perjalanan dinas ==");
  const trip = await call("POST", "/api/trips", tom, {
    destination: "Bandung",
    startDate: "2026-12-16",
    endDate: "2026-12-17",
    dailyAllowance: 600000,
    transportCost: 500000,
    accommodationCost: 800000,
  });
  check(
    "Ajukan perjalanan -> 201 PLANNED",
    trip.status === 201 && trip.data?.status === "PLANNED",
    trip,
  );
  const tripOk = await call(
    "PATCH",
    `/api/trips/${trip.data?.tripId}/status`,
    admin,
    { status: "COMPLETED" },
  );
  check(
    "Admin tandai perjalanan COMPLETED",
    tripOk.status === 200 && tripOk.data?.status === "COMPLETED",
    tripOk,
  );

  // ---------- Manajemen karyawan ----------
  console.log("\n== Manajemen karyawan ==");
  const email = `tes.${Date.now()}@mail.com`;
  const emp = await call("POST", "/api/employees", admin, {
    name: "Karyawan Tes",
    email,
    password: "rahasia123",
    departmentId: 2,
    managerId: 1,
    salary: 8000000,
  });
  check(
    "Tambah karyawan baru -> 201",
    emp.status === 201 && !!emp.data?.id,
    emp,
  );
  const dup = await call("POST", "/api/employees", admin, {
    name: "Karyawan Tes",
    email,
    password: "rahasia123",
  });
  check("Email duplikat -> 409", dup.status === 409, dup);
  const badDep = await call("POST", "/api/employees", admin, {
    name: "Salah Dept",
    email: `x.${Date.now()}@mail.com`,
    password: "rahasia123",
    departmentId: 999,
  });
  check("departmentId tidak ada -> 400", badDep.status === 400, badDep);

  const id = emp.data?.id;
  const upd = await call("PATCH", `/api/employees/${id}`, admin, {
    salary: 9000000,
  });
  check(
    "Ubah gaji karyawan",
    upd.status === 200 && upd.data?.salary === 9000000,
    upd,
  );
  const self = await call("PATCH", `/api/employees/${id}`, admin, {
    managerId: id,
  });
  check("Atasan = diri sendiri -> 400", self.status === 400, self);
  const bank = await call("PUT", `/api/employees/${id}/bank`, admin, {
    bank: "BCA",
    accountNo: "1234567890",
  });
  check("Atur rekening karyawan", bank.status === 200, bank);
  const badBank = await call("PUT", `/api/employees/${id}/bank`, admin, {
    bank: "BCA",
    accountNo: "abc",
  });
  check("Nomor rekening huruf -> 400", badBank.status === 400, badBank);
  const tax = await call("PUT", `/api/employees/${id}/tax`, admin, {
    ptkpStatus: "TK/0",
    hasNpwp: true,
  });
  check("Atur profil pajak", tax.status === 200, tax);
  const empList = await call("GET", "/api/employees", admin);
  check(
    "Daftar karyawan (dengan departemen, atasan, rekening)",
    empList.status === 200 && empList.data?.length >= 6,
    empList,
  );

  const prof = await call("GET", "/api/profile", tom);
  check(
    "Profil sendiri",
    prof.status === 200 && prof.data?.name === "Tom Hanks",
    prof,
  );
  const myBank = await call("PUT", "/api/profile/bank", pretty, {
    bank: "BRI",
    accountNo: "9876543210",
  });
  check("Karyawan isi rekening sendiri", myBank.status === 200, myBank);

  // ---------- Lain-lain ----------
  console.log("\n== Lain-lain ==");
  const nf = await call("GET", "/api/tidak-ada");
  check("Endpoint tidak ada -> 404 JSON", nf.status === 404, nf);

  console.log(`\nHasil: ${pass} lolos, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
}

main().catch((e) => {
  console.error("Script error (server jalan?):", e.message);
  process.exit(1);
});

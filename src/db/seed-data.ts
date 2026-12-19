// @ts-nocheck

const employees = [
  {
    id: 1,
    name: "Tom Hanks",
    departmentId: 3,
    managerId: null,
    salary: 21_000_000,
  },
  {
    id: 2,
    name: "Winona Ryder",
    departmentId: 2,
    managerId: 1,
    salary: 15_850_000,
  },
  { id: 3, name: "Revalina", departmentId: 4, managerId: 1, salary: 9_500_000 },
  { id: 4, name: "Pretty", departmentId: 5, managerId: 2, salary: 11_800_000 },
];
const departments = [
  { id: 2, name: "Engineering" },
  { id: 3, name: "Sales" },
  { id: 4, name: "Marketing" },
  { id: 5, name: "Operations" },
];
// Rekening bank: karyawan id 4 sengaja TIDAK punya rekening
const bankAccounts = [
  { employeeId: 1, bank: "BCA", accountNo: "1234567890" },
  { employeeId: 2, bank: "Mandiri", accountNo: "2345678901" },
  { employeeId: 3, bank: "BNI", accountNo: "3456789012" },
];

// Helper: nunggu sekian milisecond untuk simulasikan query DB / request jaringan yang lambat
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 1. ABSENSI: ringkasan per karyawan per periode.
// hadir + sakit + cuti + alpha harus sama dengan hariKerja.
// Hanya alpha yang memotong gaji (gaji / hariKerja x alpha).
const attendances = [
  {
    employeeId: 1,
    period: "2026-11",
    hariKerja: 21,
    hadir: 21,
    sakit: 0,
    cuti: 0,
    alpha: 0,
  },
  {
    employeeId: 2,
    period: "2026-11",
    hariKerja: 21,
    hadir: 19,
    sakit: 1,
    cuti: 1,
    alpha: 0,
  },
  {
    employeeId: 3,
    period: "2026-11",
    hariKerja: 21,
    hadir: 18,
    sakit: 0,
    cuti: 1,
    alpha: 2,
  },
  {
    employeeId: 4,
    period: "2026-11",
    hariKerja: 21,
    hadir: 20,
    sakit: 0,
    cuti: 0,
    alpha: 1,
  },
];
// 2. PERJALANAN DINAS: hanya status COMPLETED pada periode berjalan yang dibayar.
// Total = (jumlah hari x uang harian) + transport + akomodasi.
const businessTrips = [
  {
    tripId: "BT-001",
    employeeId: 1,
    destination: "Surabaya",
    startDate: "2026-11-09",
    endDate: "2026-11-11",
    dailyAllowance: 750_000,
    transportCost: 1_800_000,
    accommodationCost: 2_400_000,
    status: "COMPLETED",
  },
  {
    tripId: "BT-002",
    employeeId: 2,
    destination: "Singapura",
    startDate: "2026-11-16",
    endDate: "2026-11-19",
    dailyAllowance: 1_500_000,
    transportCost: 4_500_000,
    accommodationCost: 6_000_000,
    status: "COMPLETED",
  },
  {
    tripId: "BT-003",
    employeeId: 2,
    destination: "Bandung",
    startDate: "2026-11-25",
    endDate: "2026-11-26",
    dailyAllowance: 600_000,
    transportCost: 500_000,
    accommodationCost: 800_000,
    status: "CANCELLED",
  }, // dibatalkan: tidak dihitung
  {
    tripId: "BT-004",
    employeeId: 4,
    destination: "Medan",
    startDate: "2026-11-23",
    endDate: "2026-11-24",
    dailyAllowance: 600_000,
    transportCost: 1_200_000,
    accommodationCost: 800_000,
    status: "COMPLETED",
  },
  {
    tripId: "BT-005",
    employeeId: 3,
    destination: "Jakarta",
    startDate: "2026-12-07",
    endDate: "2026-12-08",
    dailyAllowance: 600_000,
    transportCost: 700_000,
    accommodationCost: 900_000,
    status: "PLANNED",
  },
  // periode Desember: tidak dihitung
];
// 3. MEDICAL: klaim reimburse. Hanya APPROVED yang dihitung, dengan plafon per jenis klaim.
// Selain itu ada iuran BPJS Kesehatan (potongan): 1% dari gaji, dasar maksimal Rp12.000.000.
const medicalClaims = [
  {
    claimId: "MC-001",
    employeeId: 1,
    claimDate: "2026-11-05",
    type: "RAWAT_JALAN",
    amount: 850_000,
    status: "APPROVED",
  },
  {
    claimId: "MC-002",
    employeeId: 1,
    claimDate: "2026-11-18",
    type: "KACAMATA",
    amount: 1_800_000,
    status: "APPROVED",
  }, // dicap Rp1.000.000
  {
    claimId: "MC-003",
    employeeId: 2,
    claimDate: "2026-11-12",
    type: "RAWAT_INAP",
    amount: 7_500_000,
    status: "APPROVED",
  },

  {
    claimId: "MC-004",
    employeeId: 3,
    claimDate: "2026-11-20",
    type: "RAWAT_JALAN",
    amount: 400_000,
    status: "PENDING",
  }, // belum disetujui
  {
    claimId: "MC-005",
    employeeId: 3,
    claimDate: "2026-11-08",
    type: "RAWAT_JALAN",
    amount: 300_000,
    status: "REJECTED",
  }, // ditolak
  {
    claimId: "MC-006",
    employeeId: 4,
    claimDate: "2026-11-14",
    type: "RAWAT_JALAN",
    amount: 2_000_000,
    status: "APPROVED",
  }, // dicap Rp1.500.000
];
const medicalPolicy = {
  caps: { RAWAT_JALAN: 1_500_000, RAWAT_INAP: 10_000_000, KACAMATA: 1_000_000 }, // plafon per klaim
  bpjsKesehatanRate: 0.01,
  bpjsKesehatanMaxBase: 12_000_000,
};

// 4. PAJAK PPh 21 (disederhanakan untuk pembelajaran, BUKAN acuan pajakresmi).
// Metode: penghasilan bulanan x 12, dikurangi biaya jabatan (5%, maks Rp6.000.000/tahun)
// dan PTKP, lalu tarif progresif. Tanpa NPWP: tarif ditambah 20%.

const taxProfiles = [
  { employeeId: 1, ptkpStatus: "K/2", hasNpwp: true },
  { employeeId: 2, ptkpStatus: "K/0", hasNpwp: true },
  { employeeId: 3, ptkpStatus: "TK/0", hasNpwp: true },
  { employeeId: 4, ptkpStatus: "TK/0", hasNpwp: false }, // tanpa NPWP
];
const ptkpTable = {
  "TK/0": 54_000_000,
  "K/0": 58_500_000,
  "K/1": 63_000_000,
  "K/2": 67_500_000,
  "K/3": 72_000_000,
};
const taxBrackets = [
  { upTo: 60_000_000, rate: 0.05 },
  { upTo: 250_000_000, rate: 0.15 },
  { upTo: 500_000_000, rate: 0.25 },
  { upTo: 5_000_000_000, rate: 0.3 },
  { upTo: Infinity, rate: 0.35 },
];
export {
  attendances,
  bankAccounts,
  businessTrips,
  departments,
  employees,
  medicalClaims,
  medicalPolicy,
  ptkpTable,
  sleep,
  taxBrackets,
  taxProfiles,
};

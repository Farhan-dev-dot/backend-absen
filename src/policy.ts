export const medicalPolicy = {
  caps: {
    RAWAT_JALAN: 1_500_000,
    RAWAT_INAP: 10_000_000,
    KACAMATA: 1_000_000,
  } as Record<string, number>,
  bpjsKesehatanRate: 0.01,
  bpjsKesehatanMaxBase: 12_000_000,
};

export const ptkpTable: Record<string, number> = {
  "TK/0": 54_000_000,
  "K/0": 58_500_000,
  "K/1": 63_000_000,
  "K/2": 67_500_000,
  "K/3": 72_000_000,
};

export const taxBrackets = [
  { upTo: 60_000_000, rate: 0.05 },
  { upTo: 250_000_000, rate: 0.15 },
  { upTo: 500_000_000, rate: 0.25 },
  { upTo: 5_000_000_000, rate: 0.3 },
  { upTo: Infinity, rate: 0.35 },
];

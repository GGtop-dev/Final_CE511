// Personal Income Tax Calculator — ภาษีเงินได้บุคคลธรรมดา (ภ.ง.ด.90 / ภ.ง.ด.91)
// อัตราก้าวหน้า 8 ขั้น — ปี 2568

export interface PersonalDeductions {
  personalAllowance?: number;    // ค่าลดหย่อนส่วนตัว (60,000 บาท)
  spouseAllowance?: number;      // คู่สมรส (60,000 บาท)
  childAllowance?: number;       // บุตร/คนละ 30,000 บาท
  parentCare?: number;           // อุปการะบิดามารดา/คน 30,000 บาท
  disabledCare?: number;         // อุปการะคนพิการ/คน 60,000 บาท
  lifeInsurance?: number;        // เบี้ยประกันชีวิต (ไม่เกิน 100,000 บาท)
  healthInsurance?: number;      // เบี้ยประกันสุขภาพ (ไม่เกิน 25,000 บาท)
  socialSecurity?: number;       // เงินสมทบประกันสังคม (ไม่เกิน 9,000 บาท)
  rmf?: number;                  // RMF (ไม่เกิน 30% ของรายได้ และ 500,000 บาท)
  ssf?: number;                  // SSF (ไม่เกิน 30% ของรายได้ และ 200,000 บาท)
  mortgageInterest?: number;     // ดอกเบี้ยบ้าน (ไม่เกิน 100,000 บาท)
  donation?: number;             // เงินบริจาคทั่วไป (ไม่เกิน 10% ของรายได้หลังหัก)
  easyEReceipt?: number;         // Easy e-Receipt (ไม่เกิน 50,000 บาท)
}

export interface TaxBracket {
  from: number;
  to: number | null;
  rate: number;
  tax: number;
  taxableInBracket: number;
}

export interface PersonalTaxResult {
  grossIncome: number;
  expenseDeduction: number;
  totalDeductions: number;
  netIncome: number;
  taxBrackets: TaxBracket[];
  grossTax: number;
  taxCredit: number;        // เครดิตภาษี (เช่น เงินปันผล)
  netTax: number;           // ภาษีที่ต้องชำระจริง
  summary: string;
}

// อัตราภาษีเงินได้บุคคลธรรมดา (8 ขั้น) — from ใช้เป็น cumulative start
const PERSONAL_TAX_BRACKETS = [
  { from: 0,         to: 150_000,   rate: 0.00 },
  { from: 150_000,   to: 300_000,   rate: 0.05 },
  { from: 300_000,   to: 500_000,   rate: 0.10 },
  { from: 500_000,   to: 750_000,   rate: 0.15 },
  { from: 750_000,   to: 1_000_000, rate: 0.20 },
  { from: 1_000_000, to: 2_000_000, rate: 0.25 },
  { from: 2_000_000, to: 5_000_000, rate: 0.30 },
  { from: 5_000_000, to: null,      rate: 0.35 },
] as const;

/** คำนวณค่าใช้จ่ายหักได้ (50% ของรายได้ ไม่เกิน 100,000 บาท สำหรับเงินเดือน) */
export function calculateExpenseDeduction(grossIncome: number): number {
  return Math.min(grossIncome * 0.5, 100_000);
}

/** คำนวณผลรวมค่าลดหย่อนทั้งหมด (ตรวจสอบเพดานแต่ละรายการ) */
export function sumDeductions(
  d: PersonalDeductions,
  grossIncome: number
): number {
  const personal     = d.personalAllowance ?? 60_000;
  const spouse       = d.spouseAllowance ?? 0;
  const child        = (d.childAllowance ?? 0);
  const parent       = (d.parentCare ?? 0);
  const disabled     = (d.disabledCare ?? 0);
  const life         = Math.min(d.lifeInsurance ?? 0, 100_000);
  const health       = Math.min(d.healthInsurance ?? 0, 25_000);
  const social       = Math.min(d.socialSecurity ?? 0, 9_000);
  const rmf          = Math.min(d.rmf ?? 0, grossIncome * 0.30, 500_000);
  const ssf          = Math.min(d.ssf ?? 0, grossIncome * 0.30, 200_000);
  const mortgage     = Math.min(d.mortgageInterest ?? 0, 100_000);
  const easyReceipt  = Math.min(d.easyEReceipt ?? 0, 50_000);

  const subtotal = personal + spouse + child + parent + disabled +
    life + health + social + rmf + ssf + mortgage + easyReceipt;

  // เงินบริจาค: ไม่เกิน 10% ของรายได้หลังหักค่าใช้จ่ายและค่าลดหย่อนข้างต้น
  const baseForDonation = Math.max(0, grossIncome - calculateExpenseDeduction(grossIncome) - subtotal);
  const donation = Math.min(d.donation ?? 0, baseForDonation * 0.10);

  return parseFloat((subtotal + donation).toFixed(2));
}

/**
 * คำนวณภาษีเงินได้บุคคลธรรมดา
 * @param grossIncome รายได้รวมทั้งปี (ก่อนหักค่าใช้จ่าย)
 * @param deductions  รายการค่าลดหย่อน
 * @param taxCredit   เครดิตภาษี (ถ้ามี)
 */
export function calculatePersonalIncomeTax(
  grossIncome: number,
  deductions: PersonalDeductions = {},
  taxCredit = 0
): PersonalTaxResult {
  if (grossIncome < 0) throw new Error("grossIncome must not be negative");

  const expenseDeduction = calculateExpenseDeduction(grossIncome);
  const totalDeductions = sumDeductions(deductions, grossIncome);
  const netIncome = Math.max(0, grossIncome - expenseDeduction - totalDeductions);

  const taxBrackets: TaxBracket[] = [];
  let remaining = netIncome;
  let grossTax = 0;

  for (const b of PERSONAL_TAX_BRACKETS) {
    if (remaining <= 0) break;
    const size = b.to !== null ? b.to - b.from : Infinity;
    const taxableInBracket = parseFloat(Math.min(remaining, size).toFixed(2));
    const tax = parseFloat((taxableInBracket * b.rate).toFixed(2));

    taxBrackets.push({ from: b.from, to: b.to, rate: b.rate, tax, taxableInBracket });
    grossTax += tax;
    remaining -= taxableInBracket;
  }

  grossTax = parseFloat(grossTax.toFixed(2));
  const netTax = parseFloat(Math.max(0, grossTax - taxCredit).toFixed(2));

  const summary = [
    `รายได้รวม: ${grossIncome.toLocaleString("th-TH")} บาท`,
    `เงินได้สุทธิ: ${netIncome.toLocaleString("th-TH")} บาท`,
    `ภาษีที่ต้องชำระ: ${netTax.toLocaleString("th-TH")} บาท`,
  ].join(" | ");

  return {
    grossIncome, expenseDeduction, totalDeductions,
    netIncome, taxBrackets, grossTax, taxCredit, netTax, summary,
  };
}

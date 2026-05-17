// Withholding Tax Calculator — ภาษีหัก ณ ที่จ่าย
// ภ.ง.ด.1 (เงินเดือน) / ภ.ง.ด.3 (บุคคลธรรมดา) / ภ.ง.ด.53 (นิติบุคคล)

export type WHT_FORM = "PND1" | "PND3" | "PND53";

export interface WithholdingTaxRecord {
  payeeName: string;
  payeeType: "individual" | "juristic";
  paymentType: string;
  paymentAmount: number;
  whtRate: number;
  whtAmount: number;
  form: WHT_FORM;
}

export interface MonthlyWHTResult {
  year: number;
  month: number;
  pnd1Records: WithholdingTaxRecord[];
  pnd3Records: WithholdingTaxRecord[];
  pnd53Records: WithholdingTaxRecord[];
  totalPND1: number;
  totalPND3: number;
  totalPND53: number;
  grandTotal: number;
}

// อัตราภาษีหัก ณ ที่จ่าย ตามประเภทรายการ
export const WHT_RATES: Record<string, { rate: number; description: string }> = {
  salary:          { rate: 0,    description: "เงินเดือน (คำนวณตามอัตราก้าวหน้า)" },
  service_indiv:   { rate: 0.03, description: "ค่าจ้างทั่วไป บุคคลธรรมดา 3%" },
  service_juristic:{ rate: 0.03, description: "ค่าบริการ นิติบุคคล 3%" },
  rent_land:       { rate: 0.05, description: "ค่าเช่าที่ดิน/อาคาร 5%" },
  professional:    { rate: 0.03, description: "ค่าวิชาชีพอิสระ 3%" },
  prize:           { rate: 0.05, description: "รางวัล/ส่วนลด 5%" },
  dividend:        { rate: 0.10, description: "เงินปันผล 10%" },
  interest:        { rate: 0.15, description: "ดอกเบี้ย 15%" },
  royalty:         { rate: 0.03, description: "ค่าลิขสิทธิ์ 3%" },
};

/** คำนวณ WHT จำนวนเงิน (รองรับทุกอัตรา ยกเว้น salary ซึ่งคำนวณแยก) */
export function calculateWHT(
  paymentAmount: number,
  rate: number
): number {
  if (paymentAmount < 0) throw new Error("paymentAmount must not be negative");
  if (rate < 0 || rate > 1) throw new Error("rate must be between 0 and 1");
  return parseFloat((paymentAmount * rate).toFixed(2));
}

/**
 * คำนวณภาษีหัก ณ ที่จ่ายเงินเดือน (ภ.ง.ด.1)
 * ใช้ Personal Income Tax แบบก้าวหน้า หารด้วย 12 เดือน
 */
export function calculateSalaryWHT(monthlySalary: number): number {
  const annualSalary = monthlySalary * 12;
  // หักค่าใช้จ่าย 50% ไม่เกิน 100,000 บาท
  const expenseDeduction = Math.min(annualSalary * 0.5, 100_000);
  // หักค่าลดหย่อนส่วนตัว 60,000 บาท
  const personalAllowance = 60_000;
  const netIncome = Math.max(0, annualSalary - expenseDeduction - personalAllowance);

  const annualTax = calculateProgressiveTax(netIncome);
  return parseFloat((annualTax / 12).toFixed(2));
}

function calculateProgressiveTax(netIncome: number): number {
  const brackets = [
    { from: 0,         to: 150_000,   rate: 0.00 },
    { from: 150_000,   to: 300_000,   rate: 0.05 },
    { from: 300_000,   to: 500_000,   rate: 0.10 },
    { from: 500_000,   to: 750_000,   rate: 0.15 },
    { from: 750_000,   to: 1_000_000, rate: 0.20 },
    { from: 1_000_000, to: 2_000_000, rate: 0.25 },
    { from: 2_000_000, to: 5_000_000, rate: 0.30 },
    { from: 5_000_000, to: null,      rate: 0.35 },
  ];

  let tax = 0;
  let remaining = netIncome;

  for (const b of brackets) {
    if (remaining <= 0) break;
    const size = b.to !== null ? b.to - b.from : Infinity;
    const taxable = Math.min(remaining, size);
    tax += taxable * b.rate;
    remaining -= taxable;
  }

  return parseFloat(tax.toFixed(2));
}

/** สร้างรายงาน WHT รายเดือน */
export function buildMonthlyWHTReport(
  year: number,
  month: number,
  records: Array<{
    payeeName: string;
    payeeType: "individual" | "juristic";
    paymentType: keyof typeof WHT_RATES;
    paymentAmount: number;
  }>
): MonthlyWHTResult {
  const pnd1Records: WithholdingTaxRecord[] = [];
  const pnd3Records: WithholdingTaxRecord[] = [];
  const pnd53Records: WithholdingTaxRecord[] = [];

  for (const r of records) {
    const rateInfo = WHT_RATES[r.paymentType] ?? { rate: 0.03, description: r.paymentType };
    const whtAmount =
      r.paymentType === "salary"
        ? calculateSalaryWHT(r.paymentAmount)
        : calculateWHT(r.paymentAmount, rateInfo.rate);

    const record: WithholdingTaxRecord = {
      payeeName: r.payeeName,
      payeeType: r.payeeType,
      paymentType: rateInfo.description,
      paymentAmount: r.paymentAmount,
      whtRate: rateInfo.rate,
      whtAmount,
      form: r.paymentType === "salary"
        ? "PND1"
        : r.payeeType === "individual"
        ? "PND3"
        : "PND53",
    };

    if (record.form === "PND1") pnd1Records.push(record);
    else if (record.form === "PND3") pnd3Records.push(record);
    else pnd53Records.push(record);
  }

  const sum = (arr: WithholdingTaxRecord[]) =>
    parseFloat(arr.reduce((s, r) => s + r.whtAmount, 0).toFixed(2));

  const totalPND1 = sum(pnd1Records);
  const totalPND3 = sum(pnd3Records);
  const totalPND53 = sum(pnd53Records);
  const grandTotal = parseFloat((totalPND1 + totalPND3 + totalPND53).toFixed(2));

  return {
    year, month,
    pnd1Records, pnd3Records, pnd53Records,
    totalPND1, totalPND3, totalPND53, grandTotal,
  };
}

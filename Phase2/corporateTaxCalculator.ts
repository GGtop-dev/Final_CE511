// Corporate Income Tax Calculator — ภาษีเงินได้นิติบุคคล
// อัตราขั้นบันได SME ปี 2568 (ทุนจดทะเบียน ≤ 5 ล้านบาท, รายได้ ≤ 30 ล้านบาท/ปี)

export interface SMECorporateTaxResult {
  netProfit: number;
  taxBreakdown: TaxBracketResult[];
  totalTax: number;
  effectiveRate: number;  // % อัตราภาษีที่แท้จริง
  halfYearTax: number;    // ภาษีครึ่งปี (ภ.ง.ด.51) — ประมาณ 50%
  summary: string;
}

export interface TaxBracketResult {
  from: number;
  to: number | null;
  rate: number;
  taxableAmount: number;
  tax: number;
  label: string;
}

// อัตราภาษีนิติบุคคล SME (3 ขั้น) — from ใช้เป็น cumulative start (ไม่มี gap)
const SME_BRACKETS = [
  { from: 0,         to: 300_000,   rate: 0.00, label: "ยกเว้นภาษี" },
  { from: 300_000,   to: 3_000_000, rate: 0.15, label: "15%" },
  { from: 3_000_000, to: null,      rate: 0.20, label: "20%" },
] as const;

export function isSMEEligible(paidUpCapital: number, annualRevenue: number): boolean {
  return paidUpCapital <= 5_000_000 && annualRevenue <= 30_000_000;
}

/**
 * คำนวณภาษีเงินได้นิติบุคคล SME
 * @param netProfit กำไรสุทธิหลังหักค่าใช้จ่ายที่ยอมรับได้
 */
export function calculateCorporateTax(netProfit: number): SMECorporateTaxResult {
  if (netProfit < 0) {
    return {
      netProfit,
      taxBreakdown: [],
      totalTax: 0,
      effectiveRate: 0,
      halfYearTax: 0,
      summary: "ขาดทุน — ไม่มีภาษีที่ต้องชำระ",
    };
  }

  const taxBreakdown: TaxBracketResult[] = [];
  let remaining = netProfit;
  let totalTax = 0;

  for (const bracket of SME_BRACKETS) {
    if (remaining <= 0) break;

    const bracketMax = bracket.to !== null ? bracket.to - bracket.from : Infinity;
    const taxableAmount = Math.min(remaining, bracketMax);
    const tax = parseFloat((taxableAmount * bracket.rate).toFixed(2));

    taxBreakdown.push({
      from: bracket.from,
      to: bracket.to,
      rate: bracket.rate,
      taxableAmount: parseFloat(taxableAmount.toFixed(2)),
      tax,
      label: bracket.label,
    });

    totalTax += tax;
    remaining -= taxableAmount;
  }

  totalTax = parseFloat(totalTax.toFixed(2));
  const effectiveRate =
    netProfit > 0 ? parseFloat(((totalTax / netProfit) * 100).toFixed(2)) : 0;
  const halfYearTax = parseFloat((totalTax * 0.5).toFixed(2));

  const summary = [
    `กำไรสุทธิ: ${netProfit.toLocaleString("th-TH")} บาท`,
    `ภาษีที่ต้องชำระ: ${totalTax.toLocaleString("th-TH")} บาท`,
    `อัตราภาษีที่แท้จริง: ${effectiveRate}%`,
    `ภาษีครึ่งปี (ภ.ง.ด.51): ${halfYearTax.toLocaleString("th-TH")} บาท`,
  ].join(" | ");

  return { netProfit, taxBreakdown, totalTax, effectiveRate, halfYearTax, summary };
}

/** คำนวณกำไรสุทธิจากรายได้และค่าใช้จ่ายที่ยอมรับได้ */
export function calculateNetProfit(
  totalRevenue: number,
  deductibleExpenses: number
): number {
  return Math.max(0, parseFloat((totalRevenue - deductibleExpenses).toFixed(2)));
}

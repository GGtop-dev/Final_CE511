// VAT Calculator — ภาษีมูลค่าเพิ่ม (ภ.พ.30)
// อัตรา VAT 7% (ลดชั่วคราวจาก 10%) — ปี 2568

export const VAT_RATE = 0.07;

export interface VATTransaction {
  description: string;
  baseAmount: number;
  vatAmount: number;
  type: "output" | "input";
}

export interface MonthlyVATResult {
  year: number;
  month: number;
  outputTax: number;   // ภาษีขาย
  inputTax: number;    // ภาษีซื้อ
  vatPayable: number;  // VAT คงเหลือ (+ = ต้องจ่าย, - = ขอคืน)
  transactions: VATTransaction[];
  summary: string;
}

/** คำนวณ VAT จากราคาก่อน VAT */
export function calculateVAT(baseAmount: number): number {
  if (baseAmount < 0) throw new Error("baseAmount must not be negative");
  return parseFloat((baseAmount * VAT_RATE).toFixed(2));
}

/** แยก VAT ออกจากราคารวม VAT แล้ว */
export function extractVATFromTotal(totalWithVAT: number): {
  baseAmount: number;
  vatAmount: number;
} {
  if (totalWithVAT < 0) throw new Error("totalWithVAT must not be negative");
  const baseAmount = parseFloat((totalWithVAT / (1 + VAT_RATE)).toFixed(2));
  const vatAmount = parseFloat((totalWithVAT - baseAmount).toFixed(2));
  return { baseAmount, vatAmount };
}

/**
 * คำนวณ VAT รายเดือน (ภ.พ.30)
 * VAT ที่ต้องชำระ = ภาษีขาย − ภาษีซื้อ
 */
export function calculateMonthlyVAT(
  year: number,
  month: number,
  incomes: Array<{ baseAmount: number; vatAmount: number }>,
  expenses: Array<{ baseAmount: number; vatAmount: number; isVatDeductible?: boolean }>
): MonthlyVATResult {
  const outputTax = parseFloat(
    incomes.reduce((sum, t) => sum + t.vatAmount, 0).toFixed(2)
  );
  const inputTax = parseFloat(
    expenses
      .filter((e) => e.isVatDeductible !== false)
      .reduce((sum, t) => sum + t.vatAmount, 0)
      .toFixed(2)
  );
  const vatPayable = parseFloat((outputTax - inputTax).toFixed(2));

  const transactions: VATTransaction[] = [
    ...incomes.map((i) => ({
      description: "รายได้",
      baseAmount: i.baseAmount,
      vatAmount: i.vatAmount,
      type: "output" as const,
    })),
    ...expenses
      .filter((e) => e.isVatDeductible !== false)
      .map((e) => ({
        description: "รายจ่าย",
        baseAmount: e.baseAmount,
        vatAmount: e.vatAmount,
        type: "input" as const,
      })),
  ];

  const summary =
    vatPayable >= 0
      ? `VAT ที่ต้องชำระ: ${vatPayable.toLocaleString("th-TH")} บาท`
      : `VAT ที่ขอคืนได้: ${Math.abs(vatPayable).toLocaleString("th-TH")} บาท`;

  return { year, month, outputTax, inputTax, vatPayable, transactions, summary };
}

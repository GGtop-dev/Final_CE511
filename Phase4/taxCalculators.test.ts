// Unit Tests — ครอบคลุม Phase 2 Tax Engine ทั้งหมด
// Framework: Jest  (npm install --save-dev jest ts-jest @types/jest)

import { calculateVAT, extractVATFromTotal, calculateMonthlyVAT, VAT_RATE } from "../Phase2/vatCalculator";
import { calculateCorporateTax, calculateNetProfit, isSMEEligible } from "../Phase2/corporateTaxCalculator";
import { calculateWHT, calculateSalaryWHT, buildMonthlyWHTReport } from "../Phase2/withholdingTaxCalculator";
import { calculatePersonalIncomeTax, sumDeductions } from "../Phase2/personalTaxCalculator";
import { generateAnnualTaxCalendar, getUpcomingEvents, getOverdueEvents } from "../Phase3/taxCalendar";
import { importIncomeCSV, importExpenseCSV, validateCSVHeaders } from "../Phase3/csvImporter";
import { buildDashboard, percentChange } from "../Phase3/dashboard";

// ─────────────────────────────────────────────
// VAT Calculator Tests
// ─────────────────────────────────────────────
describe("VAT Calculator", () => {
  test("คำนวณ VAT 7% จากราคาฐาน", () => {
    expect(calculateVAT(100)).toBe(7);
    expect(calculateVAT(1000)).toBe(70);
    expect(calculateVAT(0)).toBe(0);
  });

  test("แยก VAT จากราคารวม (107 → base 100, vat 7)", () => {
    const result = extractVATFromTotal(107);
    expect(result.baseAmount).toBe(100);
    expect(result.vatAmount).toBe(7);
  });

  test("แยก VAT จากราคา 0 ให้ได้ 0", () => {
    const result = extractVATFromTotal(0);
    expect(result.baseAmount).toBe(0);
    expect(result.vatAmount).toBe(0);
  });

  test("VAT rate ต้องเป็น 0.07", () => {
    expect(VAT_RATE).toBe(0.07);
  });

  test("คำนวณ VAT รายเดือน: outputTax > inputTax → vatPayable บวก", () => {
    const result = calculateMonthlyVAT(
      2568, 1,
      [{ baseAmount: 100_000, vatAmount: 7_000 }],
      [{ baseAmount: 50_000, vatAmount: 3_500 }]
    );
    expect(result.outputTax).toBe(7_000);
    expect(result.inputTax).toBe(3_500);
    expect(result.vatPayable).toBe(3_500);
  });

  test("คำนวณ VAT รายเดือน: inputTax > outputTax → vatPayable ลบ (ขอคืนได้)", () => {
    const result = calculateMonthlyVAT(
      2568, 2,
      [{ baseAmount: 50_000, vatAmount: 3_500 }],
      [{ baseAmount: 100_000, vatAmount: 7_000 }]
    );
    expect(result.vatPayable).toBe(-3_500);
  });

  test("รายจ่ายที่ isVatDeductible=false ไม่ถูกนับเป็น inputTax", () => {
    const result = calculateMonthlyVAT(
      2568, 3,
      [{ baseAmount: 100_000, vatAmount: 7_000 }],
      [
        { baseAmount: 50_000, vatAmount: 3_500, isVatDeductible: true },
        { baseAmount: 20_000, vatAmount: 1_400, isVatDeductible: false },
      ]
    );
    expect(result.inputTax).toBe(3_500);
    expect(result.vatPayable).toBe(3_500);
  });

  test("calculateVAT ต้องโยน error ถ้า baseAmount ติดลบ", () => {
    expect(() => calculateVAT(-100)).toThrow();
  });
});

// ─────────────────────────────────────────────
// Corporate Tax Calculator Tests
// ─────────────────────────────────────────────
describe("Corporate Tax Calculator (SME)", () => {
  test("กำไร 0 → ภาษี 0", () => {
    const r = calculateCorporateTax(0);
    expect(r.totalTax).toBe(0);
  });

  test("กำไร 300,000 → ยกเว้นภาษี (0%)", () => {
    const r = calculateCorporateTax(300_000);
    expect(r.totalTax).toBe(0);
  });

  test("กำไร 600,000 → ภาษี 15% ของส่วนเกิน 300,000", () => {
    // (600,000 - 300,000) × 15% = 45,000
    const r = calculateCorporateTax(600_000);
    expect(r.totalTax).toBe(45_000);
  });

  test("กำไร 3,000,000 → ภาษีชั้น 15% เต็ม", () => {
    // (3,000,000 - 300,000) × 15% = 405,000
    const r = calculateCorporateTax(3_000_000);
    expect(r.totalTax).toBe(405_000);
  });

  test("กำไร 5,000,000 → มีชั้น 20% ด้วย", () => {
    // ชั้น 1: 300,000 × 0% = 0
    // ชั้น 2: 2,700,000 × 15% = 405,000
    // ชั้น 3: 2,000,000 × 20% = 400,000 → รวม 805,000
    const r = calculateCorporateTax(5_000_000);
    expect(r.totalTax).toBe(805_000);
  });

  test("กำไรติดลบ → ภาษี 0 (ขาดทุน)", () => {
    const r = calculateCorporateTax(-500_000);
    expect(r.totalTax).toBe(0);
  });

  test("ภาษีครึ่งปี = 50% ของภาษีรวม", () => {
    const r = calculateCorporateTax(600_000);
    expect(r.halfYearTax).toBe(r.totalTax * 0.5);
  });

  test("isSMEEligible: ทุน 5M รายได้ 30M → true", () => {
    expect(isSMEEligible(5_000_000, 30_000_000)).toBe(true);
  });

  test("isSMEEligible: ทุน 6M → false", () => {
    expect(isSMEEligible(6_000_000, 10_000_000)).toBe(false);
  });

  test("calculateNetProfit: revenue - expenses", () => {
    expect(calculateNetProfit(1_000_000, 600_000)).toBe(400_000);
  });

  test("calculateNetProfit: ขาดทุน → 0 (ไม่ติดลบ)", () => {
    expect(calculateNetProfit(100_000, 200_000)).toBe(0);
  });
});

// ─────────────────────────────────────────────
// Withholding Tax Tests
// ─────────────────────────────────────────────
describe("Withholding Tax Calculator", () => {
  test("WHT 3% จาก 100,000 = 3,000", () => {
    expect(calculateWHT(100_000, 0.03)).toBe(3_000);
  });

  test("WHT 15% (ดอกเบี้ย) จาก 50,000 = 7,500", () => {
    expect(calculateWHT(50_000, 0.15)).toBe(7_500);
  });

  test("calculateWHT: จำนวนติดลบ → error", () => {
    expect(() => calculateWHT(-1, 0.03)).toThrow();
  });

  test("calculateWHT: อัตรา > 1 → error", () => {
    expect(() => calculateWHT(1000, 1.5)).toThrow();
  });

  test("เงินเดือน 20,000/เดือน → WHT ต้องเป็น 0 (ต่ำกว่าเพดานยกเว้น)", () => {
    // Annual 240,000 − expense 100,000 − personal 60,000 = net 80,000 < 150,000 → 0%
    const wht = calculateSalaryWHT(20_000);
    expect(wht).toBe(0);
  });

  test("buildMonthlyWHTReport แยก PND1/PND3/PND53 ได้ถูกต้อง", () => {
    const result = buildMonthlyWHTReport(2568, 1, [
      { payeeName: "สมชาย", payeeType: "individual", paymentType: "salary",        paymentAmount: 30_000 },
      { payeeName: "วานิช",  payeeType: "individual", paymentType: "service_indiv", paymentAmount: 100_000 },
      { payeeName: "บริษัท ABC", payeeType: "juristic", paymentType: "service_juristic", paymentAmount: 200_000 },
    ]);
    expect(result.pnd1Records).toHaveLength(1);
    expect(result.pnd3Records).toHaveLength(1);
    expect(result.pnd53Records).toHaveLength(1);
    expect(result.totalPND3).toBe(3_000);
    expect(result.totalPND53).toBe(6_000);
  });
});

// ─────────────────────────────────────────────
// Personal Income Tax Tests
// ─────────────────────────────────────────────
describe("Personal Income Tax Calculator", () => {
  test("รายได้ 150,000 (ก่อนหักค่าใช้จ่าย) → ภาษี 0", () => {
    // หักค่าใช้จ่าย 50% = 75,000 + ลดหย่อนส่วนตัว 60,000 → เงินได้สุทธิ 15,000 → ขั้น 0%
    const r = calculatePersonalIncomeTax(150_000, { personalAllowance: 60_000 });
    expect(r.netTax).toBe(0);
  });

  test("รายได้ 500,000 → มีภาษีบ้าง", () => {
    const r = calculatePersonalIncomeTax(500_000, { personalAllowance: 60_000 });
    expect(r.netTax).toBeGreaterThan(0);
  });

  test("ค่าลดหย่อนประกันชีวิต เพดาน 100,000 บาท", () => {
    const d1 = sumDeductions({ personalAllowance: 60_000, lifeInsurance: 80_000 }, 1_000_000);
    const d2 = sumDeductions({ personalAllowance: 60_000, lifeInsurance: 150_000 }, 1_000_000);
    expect(d2 - d1).toBe(20_000); // d2 capped at 100,000, so only 20,000 more than 80,000
  });

  test("ค่าลดหย่อนประกันสุขภาพ เพดาน 25,000 บาท", () => {
    const d = sumDeductions({ personalAllowance: 60_000, healthInsurance: 30_000 }, 1_000_000);
    const dCapped = sumDeductions({ personalAllowance: 60_000, healthInsurance: 25_000 }, 1_000_000);
    expect(d).toBe(dCapped);
  });

  test("taxCredit ลดภาษีที่ต้องชำระ", () => {
    const r1 = calculatePersonalIncomeTax(1_000_000, { personalAllowance: 60_000 }, 0);
    const r2 = calculatePersonalIncomeTax(1_000_000, { personalAllowance: 60_000 }, 5_000);
    expect(r2.netTax).toBe(Math.max(0, r1.netTax - 5_000));
  });

  test("รายได้ 0 → ภาษี 0", () => {
    const r = calculatePersonalIncomeTax(0);
    expect(r.netTax).toBe(0);
  });

  test("รายได้ติดลบ → throw error", () => {
    expect(() => calculatePersonalIncomeTax(-1)).toThrow();
  });
});

// ─────────────────────────────────────────────
// Tax Calendar Tests
// ─────────────────────────────────────────────
describe("Tax Calendar", () => {
  test("สร้างปฏิทินปี 2568 ต้องมีกิจกรรมมากกว่า 30 รายการ", () => {
    const events = generateAnnualTaxCalendar(2568);
    expect(events.length).toBeGreaterThan(30);
  });

  test("VAT deadline เดือน 1 ต้องเป็นวันที่ 15", () => {
    const events = generateAnnualTaxCalendar(2568);
    const vatJan = events.find((e) => e.id === "VAT-2568-01");
    expect(vatJan?.dueDate).toBe("2568-01-15");
  });

  test("ภ.ง.ด.51 ต้องเป็นวันที่ 31 ส.ค.", () => {
    const events = generateAnnualTaxCalendar(2568);
    const halfYear = events.find((e) => e.id === "CIT-HALF-2568");
    expect(halfYear?.dueDate).toBe("2568-08-31");
  });

  test("getUpcomingEvents คืนเฉพาะกิจกรรมใน 30 วัน", () => {
    const events = generateAnnualTaxCalendar(2026);
    // Use a fixed date for determinism
    const from = new Date("2026-01-01");
    const upcoming = getUpcomingEvents(events, 30, from);
    expect(upcoming.every((e) => e.dueDate <= "2026-01-31")).toBe(true);
  });

  test("getOverdueEvents: past events มากกว่า 0 ถ้าปีผ่านมาแล้ว", () => {
    const events = generateAnnualTaxCalendar(2020);
    const overdue = getOverdueEvents(events, new Date("2021-01-01"));
    expect(overdue.length).toBeGreaterThan(0);
  });
});

// ─────────────────────────────────────────────
// CSV Importer Tests
// ─────────────────────────────────────────────
describe("CSV Importer", () => {
  const incomeCSV = `date,description,amount,vat_amount,category,document_no
2026-01-15,ขายสินค้า,100000,7000,รายได้จากการขาย,INV-001
2026-01-20,ให้บริการ,50000,3500,รายได้จากบริการ,INV-002`;

  const expenseCSV = `date,description,amount,vat_amount,category,is_deductible,is_vat_deductible
2026-01-10,ค่าเช่าสำนักงาน,30000,2100,ค่าเช่า,true,true
2026-01-12,ค่าอาหารรับรอง,5000,350,ค่าบันเทิง,false,false`;

  test("importIncomeCSV: parse 2 rows สำเร็จ", () => {
    const result = importIncomeCSV(incomeCSV);
    expect(result.success).toHaveLength(2);
    expect(result.errors).toHaveLength(0);
    expect(result.success[0].amount).toBe(100_000);
    expect(result.success[0].vatAmount).toBe(7_000);
  });

  test("importExpenseCSV: parse 2 rows สำเร็จ", () => {
    const result = importExpenseCSV(expenseCSV);
    expect(result.success).toHaveLength(2);
    expect(result.success[1].isDeductible).toBe(false);
    expect(result.success[1].isVatDeductible).toBe(false);
  });

  test("importIncomeCSV: row ที่ไม่มี amount → error", () => {
    const bad = `date,description,category\n2026-01-01,test,อื่นๆ`;
    const result = importIncomeCSV(bad);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  test("validateCSVHeaders: คอลัมน์ครบ → valid", () => {
    const r = validateCSVHeaders(incomeCSV, ["date", "amount", "vat_amount"]);
    expect(r.valid).toBe(true);
    expect(r.missing).toHaveLength(0);
  });

  test("validateCSVHeaders: คอลัมน์ขาด → invalid", () => {
    const r = validateCSVHeaders(incomeCSV, ["date", "amount", "nonexistent_col"]);
    expect(r.valid).toBe(false);
    expect(r.missing).toContain("nonexistent_col");
  });
});

// ─────────────────────────────────────────────
// Dashboard Tests
// ─────────────────────────────────────────────
describe("Dashboard", () => {
  const monthlyData = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    revenue: 1_000_000,
    expense: 600_000,
    vat: 28_000,
    withholdingTax: 9_000,
    socialSecurity: 3_750,
  }));

  test("buildDashboard: annualRevenue รวมถูกต้อง", () => {
    const d = buildDashboard("บริษัท ทดสอบ จำกัด", 2026, monthlyData, 500_000, 0, []);
    expect(d.annualRevenue).toBe(12_000_000);
    expect(d.annualExpense).toBe(7_200_000);
    expect(d.netProfit).toBe(4_800_000);
  });

  test("buildDashboard: grandTotal รวมทุกภาษี", () => {
    const d = buildDashboard("บริษัท ทดสอบ จำกัด", 2026, monthlyData, 500_000, 100_000, []);
    const expected =
      monthlyData.reduce((s, m) => s + m.vat + m.withholdingTax + m.socialSecurity, 0) +
      500_000 + 100_000;
    expect(d.annualTax.grandTotal).toBeCloseTo(expected, 2);
  });

  test("percentChange: เปลี่ยนจาก 0 → 100 = 100%", () => {
    expect(percentChange(100, 0)).toBe(100);
  });

  test("percentChange: ลดจาก 200 → 100 = -50%", () => {
    expect(percentChange(100, 200)).toBe(-50);
  });

  test("percentChange: ไม่เปลี่ยน → 0%", () => {
    expect(percentChange(500, 500)).toBe(0);
  });
});

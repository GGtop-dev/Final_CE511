// Dashboard — แดชบอร์ดภาพรวมภาษีและการเงิน SME

export interface MonthlyTaxSummary {
  month: number;
  vat: number;
  withholdingTax: number;
  socialSecurity: number;
  total: number;
}

export interface AnnualTaxSummary {
  year: number;
  corporateTax: number;
  personalTax: number;
  totalVAT: number;
  totalWithholding: number;
  totalSocialSecurity: number;
  grandTotal: number;
}

export interface DashboardData {
  businessName: string;
  year: number;
  annualRevenue: number;
  annualExpense: number;
  netProfit: number;
  monthlySummaries: MonthlyTaxSummary[];
  annualTax: AnnualTaxSummary;
  upcomingDeadlines: TaxDeadline[];
  alerts: string[];
}

export interface TaxDeadline {
  dueDate: string;       // ISO date
  taxType: string;
  formNumber: string;
  description: string;
  isOverdue: boolean;
}

/**
 * รวบรวมข้อมูลสำหรับแดชบอร์ด
 */
export function buildDashboard(
  businessName: string,
  year: number,
  monthlyData: Array<{
    month: number;
    revenue: number;
    expense: number;
    vat: number;
    withholdingTax: number;
    socialSecurity: number;
  }>,
  corporateTax: number,
  personalTax: number,
  deadlines: TaxDeadline[]
): DashboardData {
  const annualRevenue = parseFloat(
    monthlyData.reduce((s, m) => s + m.revenue, 0).toFixed(2)
  );
  const annualExpense = parseFloat(
    monthlyData.reduce((s, m) => s + m.expense, 0).toFixed(2)
  );
  const netProfit = parseFloat((annualRevenue - annualExpense).toFixed(2));

  const monthlySummaries: MonthlyTaxSummary[] = monthlyData.map((m) => ({
    month: m.month,
    vat: m.vat,
    withholdingTax: m.withholdingTax,
    socialSecurity: m.socialSecurity,
    total: parseFloat((m.vat + m.withholdingTax + m.socialSecurity).toFixed(2)),
  }));

  const totalVAT = parseFloat(monthlySummaries.reduce((s, m) => s + m.vat, 0).toFixed(2));
  const totalWithholding = parseFloat(
    monthlySummaries.reduce((s, m) => s + m.withholdingTax, 0).toFixed(2)
  );
  const totalSocialSecurity = parseFloat(
    monthlySummaries.reduce((s, m) => s + m.socialSecurity, 0).toFixed(2)
  );
  const grandTotal = parseFloat(
    (corporateTax + personalTax + totalVAT + totalWithholding + totalSocialSecurity).toFixed(2)
  );

  const annualTax: AnnualTaxSummary = {
    year, corporateTax, personalTax,
    totalVAT, totalWithholding, totalSocialSecurity, grandTotal,
  };

  const today = new Date().toISOString().split("T")[0];
  const upcomingDeadlines = deadlines
    .map((d) => ({ ...d, isOverdue: d.dueDate < today }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const alerts: string[] = [];
  const overdue = upcomingDeadlines.filter((d) => d.isOverdue);
  if (overdue.length > 0) {
    alerts.push(`⚠️ มีแบบภาษีค้างยื่น ${overdue.length} รายการ`);
  }
  if (annualRevenue > 30_000_000) {
    alerts.push("⚠️ รายได้เกิน 30 ล้านบาท — ตรวจสอบสิทธิ์ SME");
  }

  return {
    businessName, year, annualRevenue, annualExpense, netProfit,
    monthlySummaries, annualTax, upcomingDeadlines, alerts,
  };
}

/** ฟอร์แมตตัวเลขเป็นรูปแบบเงินบาทไทย */
export function formatTHB(amount: number): string {
  return `${amount.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท`;
}

/** คำนวณ % เปลี่ยนแปลงระหว่าง 2 ช่วงเวลา */
export function percentChange(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100;
  return parseFloat((((current - previous) / Math.abs(previous)) * 100).toFixed(2));
}

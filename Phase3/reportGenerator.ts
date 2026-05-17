// Report Generator — สร้างรายงานสรุปภาษี (text/JSON พร้อมส่งออก PDF/Excel)

import type { DashboardData } from "./dashboard";

export interface TaxReport {
  title: string;
  generatedAt: string;
  businessName: string;
  year: number;
  sections: ReportSection[];
}

export interface ReportSection {
  heading: string;
  rows: Array<{ label: string; value: string }>;
}

/** สร้างรายงานสรุปภาษีรายปี (JSON structure พร้อม render เป็น PDF/Excel) */
export function generateAnnualTaxReport(data: DashboardData): TaxReport {
  const fmt = (n: number) =>
    n.toLocaleString("th-TH", { minimumFractionDigits: 2 }) + " บาท";

  const financialSection: ReportSection = {
    heading: "สรุปผลการดำเนินงาน",
    rows: [
      { label: "รายได้รวมทั้งปี",   value: fmt(data.annualRevenue) },
      { label: "ค่าใช้จ่ายรวมทั้งปี", value: fmt(data.annualExpense) },
      { label: "กำไรสุทธิ",          value: fmt(data.netProfit) },
    ],
  };

  const taxSection: ReportSection = {
    heading: "สรุปภาระภาษีรายปี",
    rows: [
      { label: "VAT รวมทั้งปี",             value: fmt(data.annualTax.totalVAT) },
      { label: "ภาษีหัก ณ ที่จ่ายรวม",       value: fmt(data.annualTax.totalWithholding) },
      { label: "ประกันสังคมรวม",              value: fmt(data.annualTax.totalSocialSecurity) },
      { label: "ภาษีเงินได้นิติบุคคล",        value: fmt(data.annualTax.corporateTax) },
      { label: "ภาษีเงินได้บุคคลธรรมดา",     value: fmt(data.annualTax.personalTax) },
      { label: "ภาระภาษีรวมทั้งสิ้น",        value: fmt(data.annualTax.grandTotal) },
    ],
  };

  const monthlySection: ReportSection = {
    heading: "ภาระภาษีรายเดือน",
    rows: data.monthlySummaries.map((m) => ({
      label: `เดือน ${m.month}`,
      value: fmt(m.total),
    })),
  };

  return {
    title: `รายงานสรุปภาษีประจำปี ${data.year}`,
    generatedAt: new Date().toISOString(),
    businessName: data.businessName,
    year: data.year,
    sections: [financialSection, taxSection, monthlySection],
  };
}

/** Render รายงานเป็นข้อความ (ใช้สำหรับ preview หรือส่ง email) */
export function renderReportAsText(report: TaxReport): string {
  const lines: string[] = [
    "=".repeat(60),
    report.title,
    `กิจการ: ${report.businessName}`,
    `สร้างเมื่อ: ${new Date(report.generatedAt).toLocaleString("th-TH")}`,
    "=".repeat(60),
  ];

  for (const section of report.sections) {
    lines.push("", `[ ${section.heading} ]`);
    for (const row of section.rows) {
      lines.push(`  ${row.label.padEnd(30)} ${row.value}`);
    }
  }

  lines.push("", "=".repeat(60));
  return lines.join("\n");
}

/** Render รายงานเป็น CSV (สำหรับส่งออก Excel) */
export function renderReportAsCSV(report: TaxReport): string {
  const rows: string[] = [
    `"${report.title}"`,
    `"กิจการ","${report.businessName}"`,
    `"ปีภาษี","${report.year}"`,
    `"สร้างเมื่อ","${report.generatedAt}"`,
    "",
  ];

  for (const section of report.sections) {
    rows.push(`"${section.heading}"`);
    rows.push(`"รายการ","จำนวนเงิน"`);
    for (const row of section.rows) {
      rows.push(`"${row.label}","${row.value}"`);
    }
    rows.push("");
  }

  return rows.join("\n");
}

/**
 * สร้าง VAT Summary สำหรับ ภ.พ.30
 * (ส่งโครงสร้างนี้ให้ Puppeteer/PDFKit render เป็น PDF)
 */
export function generateVAT30Report(
  businessName: string,
  taxId: string,
  year: number,
  month: number,
  outputTax: number,
  inputTax: number,
  vatPayable: number
): string {
  return [
    `แบบแสดงรายการภาษีมูลค่าเพิ่ม (ภ.พ.30)`,
    `ชื่อกิจการ: ${businessName}  เลขประจำตัวผู้เสียภาษี: ${taxId}`,
    `สำหรับเดือน: ${month}/${year}`,
    ``,
    `ภาษีขาย (Output Tax):   ${outputTax.toLocaleString("th-TH")} บาท`,
    `ภาษีซื้อ (Input Tax):    ${inputTax.toLocaleString("th-TH")} บาท`,
    `VAT ที่ต้องชำระ:          ${vatPayable.toLocaleString("th-TH")} บาท`,
    ``,
    `กำหนดยื่น: วันที่ 15 ของเดือนถัดไป`,
  ].join("\n");
}

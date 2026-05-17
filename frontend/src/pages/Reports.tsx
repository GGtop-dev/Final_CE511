import { useState } from "react";
import { api } from "../utils/api";

interface MonthlyTax {
  month: number;
  vat: number;
  withholdingTax: number;
  socialSecurity: number;
  total: number;
}

interface AnnualTax {
  totalVAT: number;
  totalWithholding: number;
  totalSocialSecurity: number;
  corporateTax: number;
  personalTax: number;
  grandTotal: number;
}

interface ReportData {
  businessName: string;
  year: number;
  annualRevenue: number;
  annualExpense: number;
  netProfit: number;
  monthlySummaries: MonthlyTax[];
  annualTax: AnnualTax;
}

const CURRENT_YEAR = new Date().getFullYear();
const YEARS  = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
                 "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

function fmt(n: number) {
  return n.toLocaleString("th-TH", { minimumFractionDigits: 2 });
}

export default function Reports() {
  const [year, setYear]       = useState(CURRENT_YEAR);
  const [data, setData]       = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [downloading, setDownloading] = useState(false);

  async function loadReport() {
    setError("");
    setLoading(true);
    try {
      const res = await api.get<ReportData>(`/api/reports/summary/${year}`);
      setData(res);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  async function downloadCSV() {
    setDownloading(true);
    try {
      const csvText = await api.get<string>(`/api/reports/summary/${year}?format=csv`);
      const blob = new Blob(["﻿" + csvText], { type: "text/csv;charset=utf-8;" });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href     = url;
      a.download = `tax-report-${year}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "ไม่สามารถดาวน์โหลดได้");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">รายงานสรุปภาษี</h2>
        <p className="text-gray-500 text-sm">รายงานภาระภาษีและผลการดำเนินงานรายปี</p>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-xl shadow-sm p-4 flex gap-3 items-end flex-wrap">
        <div>
          <label className="text-xs font-medium text-gray-600 block mb-1">ปีภาษี</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm">
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <button onClick={loadReport} disabled={loading}
          className="bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium px-5 py-1.5 rounded-lg">
          {loading ? "กำลังโหลด…" : "ดึงรายงาน"}
        </button>
        {data && (
          <button onClick={downloadCSV} disabled={downloading}
            className="border border-gray-300 hover:bg-gray-50 disabled:opacity-50 text-gray-700 text-sm font-medium px-5 py-1.5 rounded-lg">
            {downloading ? "กำลังดาวน์โหลด…" : "ดาวน์โหลด CSV"}
          </button>
        )}
      </div>

      {error && <p className="text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}

      {data && (
        <>
          {/* Business header */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-bold text-gray-800 text-lg">{data.businessName}</h3>
            <p className="text-gray-500 text-sm">รายงานประจำปี {data.year}</p>
          </div>

          {/* Financial summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-green-500">
              <p className="text-xs text-gray-500 mb-1">รายได้รวมทั้งปี</p>
              <p className="text-2xl font-bold text-gray-800">฿{fmt(data.annualRevenue)}</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-red-400">
              <p className="text-xs text-gray-500 mb-1">ค่าใช้จ่ายรวมทั้งปี</p>
              <p className="text-2xl font-bold text-gray-800">฿{fmt(data.annualExpense)}</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-blue-500">
              <p className="text-xs text-gray-500 mb-1">กำไรสุทธิ</p>
              <p className={`text-2xl font-bold ${data.netProfit >= 0 ? "text-gray-800" : "text-red-600"}`}>
                ฿{fmt(data.netProfit)}
              </p>
            </div>
          </div>

          {/* Annual tax summary */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3">สรุปภาระภาษีรายปี</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { label: "VAT (ภ.พ.30) รวม",           value: data.annualTax.totalVAT },
                { label: "ภาษีหัก ณ ที่จ่ายรวม",        value: data.annualTax.totalWithholding },
                { label: "ประกันสังคมรวม",               value: data.annualTax.totalSocialSecurity },
                { label: "ภาษีเงินได้นิติบุคคล",         value: data.annualTax.corporateTax },
                { label: "ภาษีเงินได้บุคคลธรรมดา",      value: data.annualTax.personalTax },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between py-2 border-b text-sm">
                  <span className="text-gray-600">{label}</span>
                  <span className="font-medium">฿{fmt(value)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between pt-3 font-bold text-base border-t mt-2">
              <span>ภาระภาษีรวมทั้งสิ้น</span>
              <span className="text-red-600">฿{fmt(data.annualTax.grandTotal)}</span>
            </div>
          </div>

          {/* Monthly breakdown */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3">ภาระภาษีรายเดือน</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    {[
                      { label: "เดือน",         align: "text-left"  },
                      { label: "VAT",           align: "text-right" },
                      { label: "หัก ณ ที่จ่าย", align: "text-right" },
                      { label: "ประกันสังคม",   align: "text-right" },
                      { label: "รวม",           align: "text-right" },
                    ].map((h) => (
                      <th key={h.label} className={`${h.align} px-4 py-2 text-xs font-medium text-gray-500`}>{h.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.monthlySummaries.map((m) => (
                    <tr key={m.month} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-4 py-2 font-medium text-gray-700">{MONTHS[m.month - 1]}</td>
                      <td className="px-4 py-2 text-right text-gray-600">{fmt(m.vat)}</td>
                      <td className="px-4 py-2 text-right text-gray-600">{fmt(m.withholdingTax)}</td>
                      <td className="px-4 py-2 text-right text-gray-600">{fmt(m.socialSecurity)}</td>
                      <td className="px-4 py-2 text-right font-semibold">{fmt(m.total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t bg-gray-50">
                  <tr className="font-bold">
                    <td className="px-4 py-2">รวมทั้งปี</td>
                    <td className="px-4 py-2 text-right">{fmt(data.annualTax.totalVAT)}</td>
                    <td className="px-4 py-2 text-right">{fmt(data.annualTax.totalWithholding)}</td>
                    <td className="px-4 py-2 text-right">{fmt(data.annualTax.totalSocialSecurity)}</td>
                    <td className="px-4 py-2 text-right text-blue-700">
                      {fmt(data.annualTax.totalVAT + data.annualTax.totalWithholding + data.annualTax.totalSocialSecurity)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

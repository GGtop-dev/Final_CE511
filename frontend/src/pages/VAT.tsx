import { useState } from "react";
import { api } from "../utils/api";

interface VATTransaction {
  description: string;
  baseAmount: number;
  vatAmount: number;
  type: "output" | "input";
}

interface MonthlyVATResult {
  year: number;
  month: number;
  outputTax: number;
  inputTax: number;
  vatPayable: number;
  transactions: VATTransaction[];
  summary: string;
}

const CURRENT_YEAR = new Date().getFullYear();
const YEARS  = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);
const MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

function fmt(n: number) {
  return n.toLocaleString("th-TH", { minimumFractionDigits: 2 });
}

export default function VAT() {
  const [year, setYear]     = useState(CURRENT_YEAR);
  const [month, setMonth]   = useState(new Date().getMonth() + 1);
  const [result, setResult] = useState<MonthlyVATResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]   = useState("");

  async function calculate() {
    setError("");
    setLoading(true);
    try {
      const data = await api.get<MonthlyVATResult>(`/api/tax/vat/${year}/${month}`);
      setResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  const payable = result ? result.vatPayable >= 0 : false;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">VAT — ภาษีมูลค่าเพิ่ม</h2>
        <p className="text-gray-500 text-sm">คำนวณ VAT รายเดือน (ภ.พ.30) อัตรา 7%</p>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-xl shadow-sm p-4 flex gap-3 items-end flex-wrap">
        <div>
          <label className="text-xs font-medium text-gray-600 block mb-1">ปี</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm">
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600 block mb-1">เดือน</label>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm">
            {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <button onClick={calculate} disabled={loading}
          className="bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium px-5 py-1.5 rounded-lg">
          {loading ? "กำลังคำนวณ…" : "คำนวณ"}
        </button>
      </div>

      {error && <p className="text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}

      {result && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-green-500">
              <p className="text-xs text-gray-500 mb-1">ภาษีขาย (Output Tax)</p>
              <p className="text-2xl font-bold text-gray-800">฿{fmt(result.outputTax)}</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm p-4 border-l-4 border-orange-400">
              <p className="text-xs text-gray-500 mb-1">ภาษีซื้อ (Input Tax)</p>
              <p className="text-2xl font-bold text-gray-800">฿{fmt(result.inputTax)}</p>
            </div>
            <div className={`bg-white rounded-xl shadow-sm p-4 border-l-4 ${payable ? "border-red-500" : "border-blue-500"}`}>
              <p className="text-xs text-gray-500 mb-1">{payable ? "VAT ที่ต้องชำระ" : "VAT ที่ขอคืนได้"}</p>
              <p className={`text-2xl font-bold ${payable ? "text-red-600" : "text-blue-600"}`}>
                ฿{fmt(Math.abs(result.vatPayable))}
              </p>
            </div>
          </div>

          {/* Calculation detail */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3">
              รายละเอียด {MONTHS[result.month - 1]} {result.year}
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">ภาษีขาย (Output Tax)</span>
                <span className="text-green-700 font-medium">+ ฿{fmt(result.outputTax)}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-600">ภาษีซื้อ (Input Tax)</span>
                <span className="text-orange-600 font-medium">− ฿{fmt(result.inputTax)}</span>
              </div>
              <div className="flex justify-between py-2 font-bold">
                <span>{payable ? "VAT ที่ต้องชำระ" : "VAT คืน"}</span>
                <span className={payable ? "text-red-600" : "text-blue-600"}>
                  ฿{fmt(Math.abs(result.vatPayable))}
                </span>
              </div>
            </div>
            <p className="mt-3 text-xs text-gray-500">
              กำหนดยื่น ภ.พ.30: วันที่ 15 ของเดือนถัดไป
              {" "}({result.month === 12 ? 1 : result.month + 1}/{result.month === 12 ? result.year + 1 : result.year})
            </p>
          </div>

          {/* Transactions */}
          {result.transactions.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm p-4">
              <h3 className="font-semibold text-gray-700 mb-3">รายการภาษี ({result.transactions.length} รายการ)</h3>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">ประเภท</th>
                    <th className="text-right px-3 py-2 text-xs font-medium text-gray-500">มูลค่าฐาน</th>
                    <th className="text-right px-3 py-2 text-xs font-medium text-gray-500">VAT</th>
                  </tr>
                </thead>
                <tbody>
                  {result.transactions.map((t, i) => (
                    <tr key={i} className="border-b border-gray-50">
                      <td className="px-3 py-2">
                        <span className={`inline-block text-xs px-2 py-0.5 rounded-full ${
                          t.type === "output" ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"
                        }`}>
                          {t.type === "output" ? "ภาษีขาย" : "ภาษีซื้อ"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right text-gray-600">{fmt(t.baseAmount)}</td>
                      <td className="px-3 py-2 text-right font-medium">{fmt(t.vatAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

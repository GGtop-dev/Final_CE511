import { useState } from "react";
import { api } from "../utils/api";

interface TaxBracketResult {
  from: number;
  to: number | null;
  rate: number;
  taxableAmount: number;
  tax: number;
  label: string;
}

interface CorporateTaxResult {
  year: number;
  totalRevenue: number;
  deductibleExpenses: number;
  netProfit: number;
  taxBreakdown: TaxBracketResult[];
  totalTax: number;
  effectiveRate: number;
  halfYearTax: number;
  summary: string;
}

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);

function fmt(n: number) {
  return n.toLocaleString("th-TH", { minimumFractionDigits: 2 });
}

export default function CorporateTax() {
  const [year, setYear]       = useState(CURRENT_YEAR);
  const [result, setResult]   = useState<CorporateTaxResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  async function calculate() {
    setError("");
    setLoading(true);
    try {
      const data = await api.get<CorporateTaxResult>(`/api/tax/corporate/${year}`);
      setResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">ภาษีเงินได้นิติบุคคล</h2>
        <p className="text-gray-500 text-sm">คำนวณภาษีนิติบุคคล SME (ภ.ง.ด.50 / ภ.ง.ด.51)</p>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 flex gap-3 items-end flex-wrap">
        <div>
          <label className="text-xs font-medium text-gray-600 block mb-1">ปีภาษี</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm">
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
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
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: "รายได้รวม",         value: result.totalRevenue,       color: "border-green-500" },
              { label: "ค่าใช้จ่ายที่หักได้", value: result.deductibleExpenses, color: "border-orange-400" },
              { label: "กำไรสุทธิ",          value: result.netProfit,          color: "border-blue-500" },
              { label: "ภาษีที่ต้องชำระ",    value: result.totalTax,           color: "border-red-500" },
            ].map(({ label, value, color }) => (
              <div key={label} className={`bg-white rounded-xl shadow-sm p-4 border-l-4 ${color}`}>
                <p className="text-xs text-gray-500 mb-1">{label}</p>
                <p className="text-lg font-bold text-gray-800">฿{fmt(value)}</p>
              </div>
            ))}
          </div>

          {/* Tax brackets */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3">อัตราภาษีขั้นบันได SME</h3>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">ช่วงกำไรสุทธิ</th>
                  <th className="text-center px-4 py-2 text-xs font-medium text-gray-500">อัตรา</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">กำไรที่คำนวณ</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">ภาษี</th>
                </tr>
              </thead>
              <tbody>
                {result.taxBreakdown.map((b, i) => (
                  <tr key={i} className="border-b border-gray-50">
                    <td className="px-4 py-2.5 text-gray-700">
                      ฿{fmt(b.from)} – {b.to ? `฿${fmt(b.to)}` : "ขึ้นไป"}
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        b.rate === 0 ? "bg-green-100 text-green-700"
                          : b.rate <= 0.15 ? "bg-yellow-100 text-yellow-700"
                          : "bg-red-100 text-red-700"
                      }`}>{b.label}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-600">{fmt(b.taxableAmount)}</td>
                    <td className="px-4 py-2.5 text-right font-medium">{fmt(b.tax)}</td>
                  </tr>
                ))}
                {result.taxBreakdown.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-4 text-center text-gray-400">
                      ขาดทุน — ไม่มีภาษีที่ต้องชำระ
                    </td>
                  </tr>
                )}
              </tbody>
              {result.taxBreakdown.length > 0 && (
                <tfoot className="border-t">
                  <tr className="font-bold">
                    <td colSpan={3} className="px-4 py-2.5 text-gray-700">รวมภาษีนิติบุคคล</td>
                    <td className="px-4 py-2.5 text-right text-red-600">฿{fmt(result.totalTax)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Additional info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl shadow-sm p-4">
              <h3 className="font-semibold text-gray-700 mb-2">ภาษีครึ่งปี (ภ.ง.ด.51)</h3>
              <p className="text-3xl font-bold text-blue-700">฿{fmt(result.halfYearTax)}</p>
              <p className="text-xs text-gray-500 mt-1">ยื่นภายใน 31 สิงหาคม</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm p-4">
              <h3 className="font-semibold text-gray-700 mb-2">อัตราภาษีที่แท้จริง</h3>
              <p className="text-3xl font-bold text-gray-800">{result.effectiveRate}%</p>
              <p className="text-xs text-gray-500 mt-1">
                เงื่อนไข SME: ทุนจดทะเบียน ≤ 5 ล้านบาท, รายได้ ≤ 30 ล้านบาท/ปี
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

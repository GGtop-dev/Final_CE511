import { useState } from "react";
import { api } from "../utils/api";

interface WHTRecord {
  payeeName: string;
  payeeType: "individual" | "juristic";
  paymentType: string;
  paymentAmount: number;
  whtRate: number;
  whtAmount: number;
  form: "PND1" | "PND3" | "PND53";
}

interface MonthlyWHTResult {
  year: number;
  month: number;
  pnd1Records: WHTRecord[];
  pnd3Records: WHTRecord[];
  pnd53Records: WHTRecord[];
  totalPND1: number;
  totalPND3: number;
  totalPND53: number;
  grandTotal: number;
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

function WHTSection({ title, records, total, color }: {
  title: string;
  records: WHTRecord[];
  total: number;
  color: string;
}) {
  if (records.length === 0) return null;
  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      <div className={`px-4 py-3 ${color} border-b`}>
        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-gray-700">{title}</h3>
          <span className="font-bold text-gray-800">฿{fmt(total)}</span>
        </div>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b">
          <tr>
            {[
              { label: "ผู้รับเงิน",          align: "text-left"   },
              { label: "ประเภทรายจ่าย",       align: "text-left"   },
              { label: "จำนวนเงิน",           align: "text-right"  },
              { label: "อัตรา",               align: "text-center" },
              { label: "ภาษีหัก ณ ที่จ่าย",   align: "text-right"  },
            ].map((h) => (
              <th key={h.label} className={`${h.align} px-4 py-2 text-xs font-medium text-gray-500`}>{h.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {records.map((r, i) => (
            <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
              <td className="px-4 py-2.5">
                <div className="font-medium text-gray-800">{r.payeeName}</div>
                <div className="text-xs text-gray-400">{r.payeeType === "individual" ? "บุคคลธรรมดา" : "นิติบุคคล"}</div>
              </td>
              <td className="px-4 py-2.5 text-gray-600 text-xs">{r.paymentType}</td>
              <td className="px-4 py-2.5 text-right text-gray-700">{fmt(r.paymentAmount)}</td>
              <td className="px-4 py-2.5 text-center text-gray-600">{(r.whtRate * 100).toFixed(0)}%</td>
              <td className="px-4 py-2.5 text-right font-medium text-red-600">{fmt(r.whtAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function WithholdingTax() {
  const [year, setYear]       = useState(CURRENT_YEAR);
  const [month, setMonth]     = useState(new Date().getMonth() + 1);
  const [result, setResult]   = useState<MonthlyWHTResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  async function calculate() {
    setError("");
    setLoading(true);
    try {
      const data = await api.get<MonthlyWHTResult>(`/api/tax/withholding/${year}/${month}`);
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
        <h2 className="text-2xl font-bold text-gray-800">ภาษีหัก ณ ที่จ่าย</h2>
        <p className="text-gray-500 text-sm">สรุป ภ.ง.ด.1 / ภ.ง.ด.3 / ภ.ง.ด.53 รายเดือน</p>
      </div>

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
          {/* Total summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: "ภ.ง.ด.1 (เงินเดือน)", value: result.totalPND1,  color: "border-blue-500" },
              { label: "ภ.ง.ด.3 (บุคคลธรรมดา)", value: result.totalPND3, color: "border-purple-500" },
              { label: "ภ.ง.ด.53 (นิติบุคคล)", value: result.totalPND53, color: "border-orange-400" },
              { label: "รวมทั้งสิ้น",           value: result.grandTotal, color: "border-red-500" },
            ].map(({ label, value, color }) => (
              <div key={label} className={`bg-white rounded-xl shadow-sm p-4 border-l-4 ${color}`}>
                <p className="text-xs text-gray-500 mb-1">{label}</p>
                <p className="text-xl font-bold text-gray-800">฿{fmt(value)}</p>
              </div>
            ))}
          </div>

          <WHTSection
            title="ภ.ง.ด.1 — ภาษีหัก ณ ที่จ่ายเงินเดือนพนักงาน"
            records={result.pnd1Records}
            total={result.totalPND1}
            color="bg-blue-50"
          />
          <WHTSection
            title="ภ.ง.ด.3 — ภาษีหัก ณ ที่จ่าย บุคคลธรรมดา"
            records={result.pnd3Records}
            total={result.totalPND3}
            color="bg-purple-50"
          />
          <WHTSection
            title="ภ.ง.ด.53 — ภาษีหัก ณ ที่จ่าย นิติบุคคล"
            records={result.pnd53Records}
            total={result.totalPND53}
            color="bg-orange-50"
          />

          {result.pnd1Records.length === 0 && result.pnd3Records.length === 0 && result.pnd53Records.length === 0 && (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center text-gray-400">
              ไม่มีรายการภาษีหัก ณ ที่จ่ายในเดือนนี้
            </div>
          )}

          <p className="text-xs text-gray-400">
            กำหนดยื่น: วันที่ 15 ของเดือนถัดไป (กรณียื่นออนไลน์)
          </p>
        </>
      )}
    </div>
  );
}

import { useState, FormEvent } from "react";
import { api } from "../utils/api";

interface TaxBracket {
  from: number;
  to: number | null;
  rate: number;
  tax: number;
  taxableInBracket: number;
}

interface PersonalTaxResult {
  year: number;
  grossIncome: number;
  expenseDeduction: number;
  totalDeductions: number;
  netIncome: number;
  taxBrackets: TaxBracket[];
  grossTax: number;
  taxCredit: number;
  netTax: number;
  summary: string;
}

interface DeductionForm {
  personalAllowance: number;
  spouseAllowance: number;
  childAllowance: number;
  parentCare: number;
  disabledCare: number;
  lifeInsurance: number;
  healthInsurance: number;
  socialSecurity: number;
  rmf: number;
  ssf: number;
  mortgageInterest: number;
  donation: number;
  easyEReceipt: number;
  taxCredit: number;
}

const DEDUCTION_FIELDS: { key: keyof DeductionForm; label: string; cap: string }[] = [
  { key: "personalAllowance", label: "ค่าลดหย่อนส่วนตัว",         cap: "60,000 บาท" },
  { key: "spouseAllowance",   label: "คู่สมรส",                    cap: "60,000 บาท" },
  { key: "childAllowance",    label: "บุตร (รวม)",                 cap: "30,000/คน" },
  { key: "parentCare",        label: "อุปการะบิดามารดา",           cap: "30,000/คน" },
  { key: "disabledCare",      label: "อุปการะคนพิการ",             cap: "60,000/คน" },
  { key: "lifeInsurance",     label: "เบี้ยประกันชีวิต",           cap: "≤ 100,000" },
  { key: "healthInsurance",   label: "เบี้ยประกันสุขภาพ",          cap: "≤ 25,000" },
  { key: "socialSecurity",    label: "เงินสมทบประกันสังคม",        cap: "≤ 9,000" },
  { key: "rmf",               label: "RMF",                        cap: "≤ 30% รายได้, 500,000" },
  { key: "ssf",               label: "SSF",                        cap: "≤ 30% รายได้, 200,000" },
  { key: "mortgageInterest",  label: "ดอกเบี้ยบ้าน",              cap: "≤ 100,000" },
  { key: "donation",          label: "เงินบริจาค",                 cap: "≤ 10% เงินได้หลังหัก" },
  { key: "easyEReceipt",      label: "Easy e-Receipt",             cap: "≤ 50,000" },
  { key: "taxCredit",         label: "เครดิตภาษี (เงินปันผล)",    cap: "" },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);

const EMPTY_FORM: DeductionForm = {
  personalAllowance: 60_000,
  spouseAllowance: 0, childAllowance: 0, parentCare: 0, disabledCare: 0,
  lifeInsurance: 0, healthInsurance: 0, socialSecurity: 9_000,
  rmf: 0, ssf: 0, mortgageInterest: 0, donation: 0, easyEReceipt: 0,
  taxCredit: 0,
};

function fmt(n: number) {
  return n.toLocaleString("th-TH", { minimumFractionDigits: 2 });
}

export default function PersonalTax() {
  const [year, setYear]       = useState(CURRENT_YEAR);
  const [form, setForm]       = useState<DeductionForm>(EMPTY_FORM);
  const [result, setResult]   = useState<PersonalTaxResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  function setField(key: keyof DeductionForm, val: number) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // Send deductions as query params so server uses DB income + our deduction values
      const params = new URLSearchParams(
        Object.entries(form).map(([k, v]) => [k, String(v)])
      );
      const data = await api.get<PersonalTaxResult>(
        `/api/tax/personal/${year}?${params.toString()}`
      );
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
        <h2 className="text-2xl font-bold text-gray-800">ภาษีเงินได้บุคคลธรรมดา</h2>
        <p className="text-gray-500 text-sm">คำนวณภาษี ภ.ง.ด.90 / ภ.ง.ด.91 พร้อมค่าลดหย่อน</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Deductions form */}
        <div className="bg-white rounded-xl shadow-sm p-4 space-y-1">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-700">รายการค่าลดหย่อน</h3>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}
              className="border border-gray-300 rounded-lg px-3 py-1 text-sm">
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>

          {DEDUCTION_FIELDS.map(({ key, label, cap }) => (
            <div key={key} className="flex items-center gap-2 py-1 border-b border-gray-50">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-700">{label}</p>
                {cap && <p className="text-xs text-gray-400">{cap}</p>}
              </div>
              <input
                type="number"
                min="0"
                step="1"
                value={form[key]}
                onChange={(e) => setField(key, Number(e.target.value))}
                className="w-32 border border-gray-300 rounded-lg px-2 py-1 text-sm text-right"
              />
            </div>
          ))}

          {error && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="pt-3">
            <button type="submit" disabled={loading}
              className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium py-2 rounded-lg">
              {loading ? "กำลังคำนวณ…" : "คำนวณภาษี"}
            </button>
          </div>
        </div>

        {/* Result */}
        <div className="space-y-4">
          {result ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "รายได้รวม",       value: result.grossIncome,      color: "border-green-500" },
                  { label: "หักค่าใช้จ่าย",    value: result.expenseDeduction, color: "border-gray-400" },
                  { label: "ค่าลดหย่อนรวม",   value: result.totalDeductions,  color: "border-blue-400" },
                  { label: "เงินได้สุทธิ",     value: result.netIncome,        color: "border-purple-400" },
                ].map(({ label, value, color }) => (
                  <div key={label} className={`bg-white rounded-xl shadow-sm p-3 border-l-4 ${color}`}>
                    <p className="text-xs text-gray-500 mb-0.5">{label}</p>
                    <p className="text-base font-bold text-gray-800">฿{fmt(value)}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl shadow-sm p-4">
                <h3 className="font-semibold text-gray-700 mb-3">อัตราภาษีก้าวหน้า</h3>
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left px-3 py-2 text-xs font-medium text-gray-500">ช่วงเงินได้สุทธิ</th>
                      <th className="text-center px-3 py-2 text-xs font-medium text-gray-500">อัตรา</th>
                      <th className="text-right px-3 py-2 text-xs font-medium text-gray-500">ภาษี</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.taxBrackets.filter((b) => b.taxableInBracket > 0).map((b, i) => (
                      <tr key={i} className="border-b border-gray-50">
                        <td className="px-3 py-2 text-gray-600">
                          ฿{fmt(b.from)} – {b.to ? `฿${fmt(b.to)}` : "ขึ้นไป"}
                        </td>
                        <td className="px-3 py-2 text-center text-gray-600">{(b.rate * 100).toFixed(0)}%</td>
                        <td className="px-3 py-2 text-right font-medium">{fmt(b.tax)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-3 space-y-1 text-sm border-t pt-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">ภาษีก่อนหักเครดิต</span>
                    <span>฿{fmt(result.grossTax)}</span>
                  </div>
                  {result.taxCredit > 0 && (
                    <div className="flex justify-between text-blue-600">
                      <span>เครดิตภาษี</span>
                      <span>− ฿{fmt(result.taxCredit)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-base pt-1 border-t">
                    <span>ภาษีที่ต้องชำระ</span>
                    <span className="text-red-600">฿{fmt(result.netTax)}</span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-gray-400">
                กำหนดยื่น ภ.ง.ด.90/91: ภายใน 31 มีนาคม ของปีถัดไป
              </p>
            </>
          ) : (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center text-gray-400">
              กรอกค่าลดหย่อนและกดคำนวณภาษี
            </div>
          )}
        </div>
      </form>
    </div>
  );
}

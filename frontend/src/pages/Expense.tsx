import { useEffect, useState, FormEvent } from "react";
import { api } from "../utils/api";

type Category =
  | "cost_of_goods" | "salary" | "rent" | "utilities" | "marketing"
  | "professional_fee" | "depreciation" | "entertainment" | "other_expense";

interface ExpenseRow {
  id: string;
  date: string;
  description: string;
  amount: string;
  vat_amount: string;
  total_amount: string;
  category: Category;
  is_deductible: boolean;
  deductible_percent: number;
  vendor_name: string | null;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ExpenseBody {
  date: string;
  description: string;
  amount: number;
  vatAmount: number;
  category: Category;
  isDeductible: boolean;
  isVatDeductible: boolean;
  deductiblePercent: number;
  documentNo: string;
  vendorName: string;
  notes: string;
}

const CATEGORIES: { value: Category; label: string }[] = [
  { value: "cost_of_goods",   label: "ต้นทุนสินค้า" },
  { value: "salary",          label: "เงินเดือนและค่าแรง" },
  { value: "rent",            label: "ค่าเช่า" },
  { value: "utilities",       label: "ค่าสาธารณูปโภค" },
  { value: "marketing",       label: "ค่าโฆษณาและการตลาด" },
  { value: "professional_fee",label: "ค่าวิชาชีพ" },
  { value: "depreciation",    label: "ค่าเสื่อมราคา" },
  { value: "entertainment",   label: "ค่าบันเทิง (หักได้ 50%)" },
  { value: "other_expense",   label: "ค่าใช้จ่ายอื่นๆ" },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS  = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i);
const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `เดือน ${i + 1}` }));

function fmt(n: string | number) {
  return Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2 });
}

const EMPTY_FORM: ExpenseBody = {
  date: "", description: "", amount: 0, vatAmount: 0,
  category: "other_expense", isDeductible: true, isVatDeductible: true,
  deductiblePercent: 100, documentNo: "", vendorName: "", notes: "",
};

export default function Expense() {
  const [rows, setRows]             = useState<ExpenseRow[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [year, setYear]             = useState(CURRENT_YEAR);
  const [month, setMonth]           = useState(0);
  const [page, setPage]             = useState(1);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState("");
  const [showForm, setShowForm]     = useState(false);
  const [editing, setEditing]       = useState<string | null>(null);
  const [form, setForm]             = useState<ExpenseBody>(EMPTY_FORM);
  const [saving, setSaving]         = useState(false);
  const [formError, setFormError]   = useState("");

  function buildQuery() {
    const p = new URLSearchParams({ page: String(page), limit: "20", year: String(year) });
    if (month) p.set("month", String(month));
    return p.toString();
  }

  useEffect(() => {
    setLoading(true);
    api.get<{ data: ExpenseRow[]; pagination: Pagination }>(`/api/expense?${buildQuery()}`)
      .then((r) => { setRows(r.data); setPagination(r.pagination); })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [year, month, page]);

  function openAdd() {
    setForm({ ...EMPTY_FORM, date: new Date().toISOString().split("T")[0] });
    setEditing(null);
    setFormError("");
    setShowForm(true);
  }

  function openEdit(row: ExpenseRow) {
    setForm({
      date: row.date.split("T")[0],
      description: row.description,
      amount: Number(row.amount),
      vatAmount: Number(row.vat_amount),
      category: row.category,
      isDeductible: row.is_deductible,
      isVatDeductible: true,
      deductiblePercent: row.deductible_percent,
      documentNo: "",
      vendorName: row.vendor_name ?? "",
      notes: "",
    });
    setEditing(row.id);
    setFormError("");
    setShowForm(true);
  }

  async function handleDelete(id: string) {
    if (!confirm("ยืนยันการลบรายการนี้?")) return;
    try {
      await api.delete(`/api/expense/${id}`);
      setRows((prev) => prev.filter((r) => r.id !== id));
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      if (editing) {
        const updated = await api.put<ExpenseRow>(`/api/expense/${editing}`, form);
        setRows((prev) => prev.map((r) => (r.id === editing ? updated : r)));
      } else {
        const created = await api.post<ExpenseRow>("/api/expense", form);
        setRows((prev) => [created, ...prev]);
      }
      setShowForm(false);
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  }

  function setField<K extends keyof ExpenseBody>(key: K, val: ExpenseBody[K]) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">รายจ่าย</h2>
          <p className="text-gray-500 text-sm">บันทึกค่าใช้จ่ายและใบเสร็จรับเงิน</p>
        </div>
        <button onClick={openAdd} className="bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-4 py-2 rounded-lg">
          + เพิ่มรายจ่าย
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 flex gap-3 flex-wrap">
        <select value={year} onChange={(e) => { setYear(Number(e.target.value)); setPage(1); }}
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm">
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={month} onChange={(e) => { setMonth(Number(e.target.value)); setPage(1); }}
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm">
          <option value={0}>ทุกเดือน</option>
          {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <p className="p-6 text-gray-500">กำลังโหลด…</p>
        ) : error ? (
          <p className="p-6 text-red-600">{error}</p>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {[
                    { label: "วันที่",      align: "text-left"   },
                    { label: "รายละเอียด", align: "text-left"   },
                    { label: "ประเภท",     align: "text-left"   },
                    { label: "จำนวนเงิน",  align: "text-right"  },
                    { label: "VAT",        align: "text-right"  },
                    { label: "หักได้",     align: "text-center" },
                    { label: "",           align: "text-left"   },
                  ].map((h) => (
                    <th key={h.label} className={`${h.align} px-4 py-3 text-xs font-medium text-gray-500`}>{h.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap">{r.date.split("T")[0]}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-gray-800">{r.description}</div>
                      {r.vendor_name && <div className="text-xs text-gray-400">{r.vendor_name}</div>}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-600">{CATEGORIES.find((c) => c.value === r.category)?.label}</td>
                    <td className="px-4 py-2.5 text-right text-gray-700">{fmt(r.amount)}</td>
                    <td className="px-4 py-2.5 text-right text-gray-500">{fmt(r.vat_amount)}</td>
                    <td className="px-4 py-2.5 text-center">
                      {r.is_deductible
                        ? <span className="text-green-600 text-xs font-medium">{r.deductible_percent}%</span>
                        : <span className="text-gray-400 text-xs">—</span>}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <button onClick={() => openEdit(r)} className="text-blue-600 hover:underline text-xs mr-3">แก้ไข</button>
                      <button onClick={() => handleDelete(r.id)} className="text-red-500 hover:underline text-xs">ลบ</button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">ไม่มีรายการ</td></tr>
                )}
              </tbody>
            </table>
            {pagination && pagination.totalPages > 1 && (
              <div className="flex justify-between items-center px-4 py-3 border-t text-sm text-gray-600">
                <span>รายการ {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} จาก {pagination.total}</span>
                <div className="flex gap-2">
                  <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
                    className="px-3 py-1 border rounded disabled:opacity-40">ก่อนหน้า</button>
                  <button disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1 border rounded disabled:opacity-40">ถัดไป</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-gray-800 mb-4">{editing ? "แก้ไขรายจ่าย" : "เพิ่มรายจ่าย"}</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600">วันที่</label>
                  <input type="date" value={form.date} onChange={(e) => setField("date", e.target.value)} required
                    className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">ประเภท</label>
                  <select value={form.category} onChange={(e) => setField("category", e.target.value as Category)}
                    className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm">
                    {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">รายละเอียด</label>
                <input value={form.description} onChange={(e) => setField("description", e.target.value)} required
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600">จำนวนเงิน (ก่อน VAT)</label>
                  <input type="number" min="0" step="0.01" value={form.amount}
                    onChange={(e) => setField("amount", Number(e.target.value))} required
                    className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">VAT (บาท)</label>
                  <input type="number" min="0" step="0.01" value={form.vatAmount}
                    onChange={(e) => setField("vatAmount", Number(e.target.value))}
                    className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600">ชื่อผู้ขาย / เจ้าหนี้</label>
                  <input value={form.vendorName} onChange={(e) => setField("vendorName", e.target.value)}
                    className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600">% หักได้ (0–100)</label>
                  <input type="number" min="0" max="100" value={form.deductiblePercent}
                    onChange={(e) => setField("deductiblePercent", Number(e.target.value))}
                    className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm" />
                </div>
              </div>
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.isDeductible}
                    onChange={(e) => setField("isDeductible", e.target.checked)} />
                  หักภาษีนิติบุคคลได้
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.isVatDeductible}
                    onChange={(e) => setField("isVatDeductible", e.target.checked)} />
                  ภาษีซื้อหักได้
                </label>
              </div>
              {formError && <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">ยกเลิก</button>
                <button type="submit" disabled={saving}
                  className="px-4 py-2 text-sm bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white rounded-lg">
                  {saving ? "กำลังบันทึก…" : "บันทึก"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

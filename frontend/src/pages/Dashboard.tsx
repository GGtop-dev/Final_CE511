import { useEffect, useState } from "react";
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

interface Deadline {
  dueDate: string;
  taxType: string;
  formNumber: string;
  description: string;
  isOverdue: boolean;
}

interface DashboardData {
  businessName: string;
  year: number;
  annualRevenue: number;
  annualExpense: number;
  netProfit: number;
  monthlySummaries: MonthlyTax[];
  annualTax: AnnualTax;
  upcomingDeadlines: Deadline[];
  alerts: string[];
}

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
                 "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

function fmt(n: number) {
  return n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className={`bg-white rounded-xl border-l-4 ${color} shadow-sm p-4`}>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className="text-xl font-bold text-gray-800">{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const year = new Date().getFullYear();
  const [data, setData]       = useState<DashboardData | null>(null);
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<DashboardData>(`/api/reports/summary/${year}`)
      .then(setData)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [year]);

  if (loading) return <p className="text-gray-500">กำลังโหลด…</p>;
  if (error)   return <p className="text-red-600 bg-red-50 p-4 rounded-lg">{error}</p>;
  if (!data)   return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">{data.businessName}</h2>
        <p className="text-gray-500 text-sm">แดชบอร์ดภาพรวมปี {year}</p>
      </div>

      {data.alerts.map((a, i) => (
        <div key={i} className="bg-yellow-50 border border-yellow-300 text-yellow-800 rounded-lg px-4 py-3 text-sm">
          {a}
        </div>
      ))}

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="รายได้รวม"    value={`฿${fmt(data.annualRevenue)}`} color="border-green-500" />
        <StatCard label="ค่าใช้จ่ายรวม" value={`฿${fmt(data.annualExpense)}`} color="border-red-400" />
        <StatCard label="กำไรสุทธิ"    value={`฿${fmt(data.netProfit)}`}    color="border-blue-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly tax table */}
        <div className="bg-white rounded-xl shadow-sm p-4">
          <h3 className="font-semibold text-gray-700 mb-3">ภาระภาษีรายเดือน</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-500 border-b">
                  <th className="text-left py-2">เดือน</th>
                  <th className="text-right py-2">VAT</th>
                  <th className="text-right py-2">หัก ณ ที่จ่าย</th>
                  <th className="text-right py-2">ประกันสังคม</th>
                  <th className="text-right py-2 font-medium">รวม</th>
                </tr>
              </thead>
              <tbody>
                {data.monthlySummaries.map((m) => (
                  <tr key={m.month} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-1.5 text-gray-600">{MONTHS[m.month - 1]}</td>
                    <td className="text-right text-gray-700">{fmt(m.vat)}</td>
                    <td className="text-right text-gray-700">{fmt(m.withholdingTax)}</td>
                    <td className="text-right text-gray-700">{fmt(m.socialSecurity)}</td>
                    <td className="text-right font-medium">{fmt(m.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Annual tax + upcoming deadlines */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3">สรุปภาระภาษีรายปี</h3>
            {([
              ["VAT รวม",                data.annualTax.totalVAT],
              ["ภาษีหัก ณ ที่จ่ายรวม",  data.annualTax.totalWithholding],
              ["ประกันสังคมรวม",         data.annualTax.totalSocialSecurity],
              ["ภาษีนิติบุคคล",          data.annualTax.corporateTax],
              ["ภาษีบุคคลธรรมดา",       data.annualTax.personalTax],
            ] as [string, number][]).map(([label, val]) => (
              <div key={label} className="flex justify-between text-sm py-1 border-b border-gray-50">
                <span className="text-gray-600">{label}</span>
                <span>฿{fmt(val)}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm pt-2 font-bold">
              <span>ภาระภาษีรวมทั้งสิ้น</span>
              <span className="text-blue-700">฿{fmt(data.annualTax.grandTotal)}</span>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3">กำหนดการใกล้ถึง</h3>
            {data.upcomingDeadlines.length === 0 ? (
              <p className="text-gray-400 text-sm">ไม่มีกำหนดการ</p>
            ) : (
              data.upcomingDeadlines.slice(0, 5).map((d, i) => (
                <div key={i} className={`flex items-start gap-2 py-1.5 text-sm border-b border-gray-50 ${d.isOverdue ? "text-red-600" : "text-gray-700"}`}>
                  <span className="font-mono text-xs mt-0.5 w-24 shrink-0">{d.dueDate}</span>
                  <div>
                    <p className="font-medium">{d.formNumber}</p>
                    <p className="text-xs text-gray-500">{d.description}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

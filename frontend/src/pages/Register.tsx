import { useState, FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api, setTokens } from "../utils/api";

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    businessName: "",
    taxId: "",
    juristicId: "",
    businessType: "company_limited" as "sole_proprietor" | "partnership" | "company_limited",
    vatRegistered: false,
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const target = e.target as HTMLInputElement;
    const value  = target.type === "checkbox" ? target.checked : target.value;
    setForm((prev) => ({ ...prev, [target.name]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("รหัสผ่านไม่ตรงกัน");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<{ accessToken: string; refreshToken: string; businessId: string }>(
        "/api/auth/register",
        {
          businessName: form.businessName,
          taxId:        form.taxId,
          juristicId:   form.juristicId || undefined,
          businessType: form.businessType,
          vatRegistered: form.vatRegistered,
          email:        form.email,
          password:     form.password,
        }
      );
      setTokens(res.accessToken, res.refreshToken);
      navigate("/");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-blue-50 flex items-center justify-center py-8">
      <div className="bg-white rounded-xl shadow-md w-full max-w-lg p-8">
        <h1 className="text-2xl font-bold text-blue-800 mb-1">SME Tax System</h1>
        <p className="text-gray-500 text-sm mb-6">สมัครสมาชิก — ลงทะเบียนธุรกิจของคุณ</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Business Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              ชื่อธุรกิจ <span className="text-red-500">*</span>
            </label>
            <input
              name="businessName"
              type="text"
              value={form.businessName}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="บริษัท ตัวอย่าง จำกัด"
            />
          </div>

          {/* Tax ID */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              เลขประจำตัวผู้เสียภาษี (13 หลัก) <span className="text-red-500">*</span>
            </label>
            <input
              name="taxId"
              type="text"
              value={form.taxId}
              onChange={handleChange}
              required
              maxLength={13}
              pattern="\d{13}"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="1234567890123"
            />
          </div>

          {/* Juristic ID (optional) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              เลขทะเบียนนิติบุคคล <span className="text-gray-400 font-normal">(ถ้ามี)</span>
            </label>
            <input
              name="juristicId"
              type="text"
              value={form.juristicId}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="0105xxxxxxx"
            />
          </div>

          {/* Business Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              ประเภทธุรกิจ <span className="text-red-500">*</span>
            </label>
            <select
              name="businessType"
              value={form.businessType}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="company_limited">บริษัทจำกัด</option>
              <option value="partnership">ห้างหุ้นส่วน</option>
              <option value="sole_proprietor">บุคคลธรรมดา / เจ้าของคนเดียว</option>
            </select>
          </div>

          {/* VAT Registered */}
          <div className="flex items-center gap-2">
            <input
              name="vatRegistered"
              type="checkbox"
              id="vatRegistered"
              checked={form.vatRegistered}
              onChange={handleChange}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded"
            />
            <label htmlFor="vatRegistered" className="text-sm text-gray-700">
              จดทะเบียน VAT
            </label>
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              อีเมล <span className="text-red-500">*</span>
            </label>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="email@example.com"
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              รหัสผ่าน <span className="text-red-500">*</span>
            </label>
            <input
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="••••••••"
            />
            <p className="text-xs text-gray-400 mt-1">
              อย่างน้อย 8 ตัว, ตัวพิมพ์ใหญ่+เล็ก, ตัวเลข และอักขระพิเศษ เช่น Test1234!
            </p>
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              ยืนยันรหัสผ่าน <span className="text-red-500">*</span>
            </label>
            <input
              name="confirmPassword"
              type="password"
              value={form.confirmPassword}
              onChange={handleChange}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-medium py-2 rounded-lg transition-colors"
          >
            {loading ? "กำลังสมัคร…" : "สมัครสมาชิก"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-4">
          มีบัญชีแล้ว?{" "}
          <Link to="/login" className="text-blue-700 hover:underline font-medium">
            เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </div>
  );
}

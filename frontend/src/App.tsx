import { Routes, Route, NavLink, Navigate, useNavigate } from "react-router-dom";
import { isLoggedIn, clearTokens } from "./utils/api";
import Login      from "./pages/Login";
import Register   from "./pages/Register";
import Dashboard  from "./pages/Dashboard";
import Income     from "./pages/Income";
import Expense    from "./pages/Expense";
import VAT        from "./pages/VAT";
import CorporateTax    from "./pages/CorporateTax";
import WithholdingTax  from "./pages/WithholdingTax";
import PersonalTax     from "./pages/PersonalTax";
import Reports         from "./pages/Reports";

const NAV = [
  { to: "/",              label: "แดชบอร์ด" },
  { to: "/income",        label: "รายรับ" },
  { to: "/expense",       label: "รายจ่าย" },
  { to: "/vat",           label: "VAT" },
  { to: "/corporate-tax", label: "ภาษีนิติบุคคล" },
  { to: "/withholding",   label: "ภาษีหัก ณ ที่จ่าย" },
  { to: "/personal-tax",  label: "ภาษีบุคคลธรรมดา" },
  { to: "/reports",       label: "รายงาน" },
];

function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();

  function handleLogout() {
    clearTokens();
    navigate("/login");
  }

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-56 bg-blue-800 text-white flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-blue-700">
          <h1 className="font-bold text-lg leading-tight">SME Tax System</h1>
          <p className="text-blue-300 text-xs mt-1">ระบบคำนวณภาษี SME</p>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `block px-4 py-2.5 text-sm transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white font-medium"
                    : "text-blue-200 hover:bg-blue-700"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-blue-700">
          <button
            onClick={handleLogout}
            className="w-full text-sm text-blue-300 hover:text-white py-1"
          >
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto p-6">{children}</main>
    </div>
  );
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  return isLoggedIn() ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login"    element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/*"
        element={
          <PrivateRoute>
            <Layout>
              <Routes>
                <Route path="/"              element={<Dashboard />} />
                <Route path="/income"        element={<Income />} />
                <Route path="/expense"       element={<Expense />} />
                <Route path="/vat"           element={<VAT />} />
                <Route path="/corporate-tax" element={<CorporateTax />} />
                <Route path="/withholding"   element={<WithholdingTax />} />
                <Route path="/personal-tax"  element={<PersonalTax />} />
                <Route path="/reports"       element={<Reports />} />
              </Routes>
            </Layout>
          </PrivateRoute>
        }
      />
    </Routes>
  );
}

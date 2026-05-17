// server.ts — Express entry point for SME Tax Calculator System
// Wires all Phase 1–3 handlers into a single runnable app

import express, { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";

import { register, login, refreshTokens, logout } from "./Phase1/auth";
import {
  getIncomes, getIncomeById, createIncome, updateIncome,
  deleteIncome, getIncomeSummary,
} from "./Phase1/income";
import {
  getExpenses, getExpenseById, createExpense, updateExpense,
  deleteExpense, getExpenseSummary,
} from "./Phase1/expense";
import { authenticate, requireRole } from "./Phase1/middleware";
import { query, checkDBHealth } from "./Phase1/db";

import { calculateMonthlyVAT } from "./Phase2/vatCalculator";
import { calculateCorporateTax, calculateNetProfit } from "./Phase2/corporateTaxCalculator";
import { buildMonthlyWHTReport, WHT_RATES } from "./Phase2/withholdingTaxCalculator";
import { calculatePersonalIncomeTax, PersonalDeductions } from "./Phase2/personalTaxCalculator";
import { generateAnnualTaxCalendar } from "./Phase3/taxCalendar";
import { generateAnnualTaxReport, renderReportAsCSV } from "./Phase3/reportGenerator";
import { buildDashboard } from "./Phase3/dashboard";
import { importIncomeCSV, importExpenseCSV } from "./Phase3/csvImporter";

const app = express();
const PORT = parseInt(process.env.PORT ?? "3000", 10);

// ─── Security & Parsing middleware ───────────────────────
app.use(helmet());
app.disable("x-powered-by");
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",") ?? ["http://localhost:5173"],
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "คำขอมากเกินไป กรุณาลองใหม่ภายหลัง" },
});

// ─── Health check ─────────────────────────────────────────
app.get("/health", async (_req: Request, res: Response) => {
  const dbOk = await checkDBHealth();
  res.status(dbOk ? 200 : 503).json({ status: dbOk ? "ok" : "degraded", db: dbOk });
});

// ─── Auth routes ──────────────────────────────────────────
app.post("/api/auth/register", authLimiter, register);
app.post("/api/auth/login",    authLimiter, login);
app.post("/api/auth/refresh",  authLimiter, refreshTokens);
app.post("/api/auth/logout",   authenticate, logout);

// ─── Income routes ────────────────────────────────────────
app.get("/api/income/summary", authenticate, getIncomeSummary);
app.get("/api/income",         authenticate, getIncomes);
app.get("/api/income/:id",     authenticate, getIncomeById);
app.post("/api/income",        authenticate, requireRole("owner", "accountant"), createIncome);
app.put("/api/income/:id",     authenticate, requireRole("owner", "accountant"), updateIncome);
app.delete("/api/income/:id",  authenticate, requireRole("owner"), deleteIncome);

// ─── Expense routes ───────────────────────────────────────
app.get("/api/expense/summary", authenticate, getExpenseSummary);
app.get("/api/expense",         authenticate, getExpenses);
app.get("/api/expense/:id",     authenticate, getExpenseById);
app.post("/api/expense",        authenticate, requireRole("owner", "accountant"), createExpense);
app.put("/api/expense/:id",     authenticate, requireRole("owner", "accountant"), updateExpense);
app.delete("/api/expense/:id",  authenticate, requireRole("owner"), deleteExpense);

// ─── Tax routes ───────────────────────────────────────────

// GET /api/tax/vat/:year/:month — คำนวณ VAT รายเดือน (ภ.พ.30)
app.get("/api/tax/vat/:year/:month", authenticate, async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const year  = parseInt(req.params.year, 10);
  const month = parseInt(req.params.month, 10);

  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    res.status(400).json({ error: "ปีหรือเดือนไม่ถูกต้อง" });
    return;
  }

  try {
    const [incomeRows, expenseRows] = await Promise.all([
      query<{ base_amount: string; vat_amount: string }>(
        `SELECT amount AS base_amount, vat_amount
         FROM incomes
         WHERE business_id = $1
           AND EXTRACT(YEAR  FROM date) = $2
           AND EXTRACT(MONTH FROM date) = $3`,
        [businessId, year, month]
      ),
      query<{ base_amount: string; vat_amount: string; is_vat_deductible: boolean }>(
        `SELECT amount AS base_amount, vat_amount, is_vat_deductible
         FROM expenses
         WHERE business_id = $1
           AND EXTRACT(YEAR  FROM date) = $2
           AND EXTRACT(MONTH FROM date) = $3`,
        [businessId, year, month]
      ),
    ]);

    const incomes  = incomeRows.rows.map((r) => ({
      baseAmount: parseFloat(r.base_amount),
      vatAmount:  parseFloat(r.vat_amount),
    }));
    const expenses = expenseRows.rows.map((r) => ({
      baseAmount:      parseFloat(r.base_amount),
      vatAmount:       parseFloat(r.vat_amount),
      isVatDeductible: r.is_vat_deductible,
    }));

    res.json(calculateMonthlyVAT(year, month, incomes, expenses));
  } catch {
    res.status(500).json({ error: "ไม่สามารถคำนวณ VAT ได้" });
  }
});

// GET /api/tax/corporate/:year — คำนวณภาษีเงินได้นิติบุคคล
app.get("/api/tax/corporate/:year", authenticate, async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const year = parseInt(req.params.year, 10);

  if (isNaN(year)) { res.status(400).json({ error: "ปีไม่ถูกต้อง" }); return; }

  try {
    const [incomeRow, expenseRow] = await Promise.all([
      query<{ total: string }>(
        `SELECT COALESCE(SUM(amount), 0) AS total
         FROM incomes
         WHERE business_id = $1 AND EXTRACT(YEAR FROM date) = $2`,
        [businessId, year]
      ),
      query<{ total: string }>(
        `SELECT COALESCE(SUM(amount * deductible_percent / 100.0), 0) AS total
         FROM expenses
         WHERE business_id = $1
           AND EXTRACT(YEAR FROM date) = $2
           AND is_deductible = TRUE`,
        [businessId, year]
      ),
    ]);

    const totalRevenue       = parseFloat(incomeRow.rows[0].total);
    const deductibleExpenses = parseFloat(expenseRow.rows[0].total);
    const netProfit          = calculateNetProfit(totalRevenue, deductibleExpenses);

    res.json({ year, totalRevenue, deductibleExpenses, ...calculateCorporateTax(netProfit) });
  } catch {
    res.status(500).json({ error: "ไม่สามารถคำนวณภาษีนิติบุคคลได้" });
  }
});

// GET /api/tax/withholding/:year/:month — คำนวณภาษีหัก ณ ที่จ่าย
app.get("/api/tax/withholding/:year/:month", authenticate, async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const year  = parseInt(req.params.year, 10);
  const month = parseInt(req.params.month, 10);

  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    res.status(400).json({ error: "ปีหรือเดือนไม่ถูกต้อง" });
    return;
  }

  try {
    // Active employees contribute salary WHT (PND1) every month
    const empRows = await query<{ name: string; monthly_salary: string }>(
      "SELECT name, monthly_salary FROM employees WHERE business_id = $1 AND is_active = TRUE",
      [businessId]
    );

    // Service/rent expenses in the month map to PND3/PND53
    const expenseRows = await query<{
      description: string;
      vendor_name: string | null;
      vendor_tax_id: string | null;
      amount: string;
      category: string;
    }>(
      `SELECT description, vendor_name, vendor_tax_id, amount, category
       FROM expenses
       WHERE business_id = $1
         AND EXTRACT(YEAR  FROM date) = $2
         AND EXTRACT(MONTH FROM date) = $3
         AND category IN ('professional_fee', 'rent')`,
      [businessId, year, month]
    );

    type WHTRateKey = keyof typeof WHT_RATES;
    type WHTInput   = Parameters<typeof buildMonthlyWHTReport>[2][number];

    const categoryToPaymentType: Record<string, WHTRateKey> = {
      professional_fee: "professional",
      rent:             "rent_land",
    };

    const records: WHTInput[] = [
      ...empRows.rows.map((e) => ({
        payeeName:     e.name,
        payeeType:     "individual" as const,
        paymentType:   "salary" as WHTRateKey,
        paymentAmount: parseFloat(e.monthly_salary),
      })),
      ...expenseRows.rows.map((e) => ({
        payeeName:     e.vendor_name ?? e.description,
        payeeType:     e.vendor_tax_id ? ("juristic" as const) : ("individual" as const),
        paymentType:   (categoryToPaymentType[e.category] ?? "service_indiv") as WHTRateKey,
        paymentAmount: parseFloat(e.amount),
      })),
    ];

    res.json(buildMonthlyWHTReport(year, month, records));
  } catch {
    res.status(500).json({ error: "ไม่สามารถคำนวณภาษีหัก ณ ที่จ่ายได้" });
  }
});

// GET /api/tax/personal/:year — คำนวณภาษีเงินได้บุคคลธรรมดา
// รับค่าลดหย่อนจาก query params (จาก UI) หรือจาก DB ถ้าไม่มี query params
app.get("/api/tax/personal/:year", authenticate, async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const year = parseInt(req.params.year, 10);

  if (isNaN(year)) { res.status(400).json({ error: "ปีไม่ถูกต้อง" }); return; }

  const DEDUCTION_KEYS: (keyof PersonalDeductions)[] = [
    "personalAllowance", "spouseAllowance", "childAllowance", "parentCare",
    "disabledCare", "lifeInsurance", "healthInsurance", "socialSecurity",
    "rmf", "ssf", "mortgageInterest", "donation", "easyEReceipt",
  ];

  try {
    const incomeRow = await query<{ total: string }>(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM incomes
       WHERE business_id = $1 AND EXTRACT(YEAR FROM date) = $2`,
      [businessId, year]
    );
    const grossIncome = parseFloat(incomeRow.rows[0].total);

    // Prefer query-param deductions (sent by PersonalTax.tsx form) over DB values
    const qp = req.query as Record<string, string>;
    const hasQueryDeductions = DEDUCTION_KEYS.some((k) => k in qp);

    let deductions: PersonalDeductions;
    if (hasQueryDeductions) {
      deductions = {};
      for (const key of DEDUCTION_KEYS) {
        if (qp[key] !== undefined) {
          (deductions as Record<string, number>)[key] = parseFloat(qp[key]);
        }
      }
    } else {
      const deductionRows = await query<{ deduction_type: string; amount: string }>(
        "SELECT deduction_type, amount FROM personal_deductions WHERE business_id = $1 AND year = $2",
        [businessId, year]
      );
      deductions = {};
      for (const row of deductionRows.rows) {
        (deductions as Record<string, number>)[row.deduction_type] = parseFloat(row.amount);
      }
    }

    const taxCredit = qp.taxCredit ? parseFloat(qp.taxCredit) : 0;
    res.json({ year, ...calculatePersonalIncomeTax(grossIncome, deductions, taxCredit) });
  } catch {
    res.status(500).json({ error: "ไม่สามารถคำนวณภาษีเงินได้บุคคลธรรมดาได้" });
  }
});

// ─── Tax Calendar ─────────────────────────────────────────
// GET /api/calendar?year=2568
app.get("/api/calendar", authenticate, (req: Request, res: Response) => {
  const year = parseInt((req.query.year as string | undefined) ?? String(new Date().getFullYear()), 10);
  if (isNaN(year)) { res.status(400).json({ error: "ปีไม่ถูกต้อง" }); return; }
  res.json(generateAnnualTaxCalendar(year));
});

// ─── Reports ──────────────────────────────────────────────
// GET /api/reports/summary/:year
app.get("/api/reports/summary/:year", authenticate, async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const year = parseInt(req.params.year, 10);

  if (isNaN(year)) { res.status(400).json({ error: "ปีไม่ถูกต้อง" }); return; }

  try {
    const [bizRow, monthlyRows] = await Promise.all([
      query<{ name: string }>(
        "SELECT name FROM businesses WHERE id = $1",
        [businessId]
      ),
      query<{
        month: string; revenue: string; expense: string;
        vat: string; wht: string; ss: string;
      }>(
        `SELECT
           m.month,
           COALESCE(i.total_amount, 0)       AS revenue,
           COALESCE(e.total_amount, 0)        AS expense,
           COALESCE(i.total_vat, 0)           AS vat,
           COALESCE(mtr_wht.amount_due, 0)    AS wht,
           COALESCE(mtr_ss.amount_due, 0)     AS ss
         FROM generate_series(1, 12) AS m(month)
         LEFT JOIN (
           SELECT EXTRACT(MONTH FROM date)::SMALLINT AS month,
                  SUM(amount) AS total_amount, SUM(vat_amount) AS total_vat
           FROM incomes
           WHERE business_id = $1 AND EXTRACT(YEAR FROM date) = $2
           GROUP BY 1
         ) i ON i.month = m.month
         LEFT JOIN (
           SELECT EXTRACT(MONTH FROM date)::SMALLINT AS month, SUM(amount) AS total_amount
           FROM expenses
           WHERE business_id = $1 AND EXTRACT(YEAR FROM date) = $2
           GROUP BY 1
         ) e ON e.month = m.month
         LEFT JOIN monthly_tax_records mtr_wht
           ON mtr_wht.business_id = $1 AND mtr_wht.year = $2
              AND mtr_wht.month = m.month AND mtr_wht.tax_type LIKE 'WHT%'
         LEFT JOIN monthly_tax_records mtr_ss
           ON mtr_ss.business_id = $1 AND mtr_ss.year = $2
              AND mtr_ss.month = m.month AND mtr_ss.tax_type = 'SOCIAL_SECURITY'
         ORDER BY m.month`,
        [businessId, year]
      ),
    ]);

    const businessName = bizRow.rows[0]?.name ?? "";
    const monthlyData = monthlyRows.rows.map((r) => ({
      month:          parseInt(r.month, 10),
      revenue:        parseFloat(r.revenue),
      expense:        parseFloat(r.expense),
      vat:            parseFloat(r.vat),
      withholdingTax: parseFloat(r.wht),
      socialSecurity: parseFloat(r.ss),
    }));

    // Use cached corporate/personal tax from monthly_tax_records if available
    const annualTaxRow = await query<{ tax_type: string; amount_due: string }>(
      `SELECT tax_type, SUM(amount_due) AS amount_due
       FROM monthly_tax_records
       WHERE business_id = $1 AND year = $2
         AND tax_type IN ('CORPORATE', 'PERSONAL')
       GROUP BY tax_type`,
      [businessId, year]
    );
    const corporateTax = parseFloat(
      annualTaxRow.rows.find((r) => r.tax_type === "CORPORATE")?.amount_due ?? "0"
    );
    const personalTax = parseFloat(
      annualTaxRow.rows.find((r) => r.tax_type === "PERSONAL")?.amount_due ?? "0"
    );

    const deadlines = generateAnnualTaxCalendar(year).slice(0, 5);
    const dashboard = buildDashboard(businessName, year, monthlyData, corporateTax, personalTax, deadlines);

    const format = req.query.format as string | undefined;
    if (format === "csv") {
      const report = generateAnnualTaxReport(dashboard);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="tax-report-${year}.csv"`);
      res.send(renderReportAsCSV(report));
      return;
    }

    res.json(dashboard);
  } catch {
    res.status(500).json({ error: "ไม่สามารถสร้างรายงานสรุปได้" });
  }
});

// ─── CSV Import routes ────────────────────────────────────
// POST /api/income/csv
app.post("/api/income/csv", authenticate, requireRole("owner", "accountant"), (req: Request, res: Response) => {
  const { csvText } = req.body as { csvText?: string };
  if (!csvText) { res.status(400).json({ error: "กรุณาส่งข้อมูล CSV ในฟิลด์ csvText" }); return; }
  res.json(importIncomeCSV(csvText));
});

// POST /api/expense/csv
app.post("/api/expense/csv", authenticate, requireRole("owner", "accountant"), (req: Request, res: Response) => {
  const { csvText } = req.body as { csvText?: string };
  if (!csvText) { res.status(400).json({ error: "กรุณาส่งข้อมูล CSV ในฟิลด์ csvText" }); return; }
  res.json(importExpenseCSV(csvText));
});

// ─── Employee routes ──────────────────────────────────────
// GET /api/employee
app.get("/api/employee", authenticate, async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const includeInactive = req.query.includeInactive === "true";
  const whereClause = includeInactive
    ? "WHERE business_id = $1"
    : "WHERE business_id = $1 AND is_active = TRUE";
  try {
    const result = await query(
      `SELECT id, name, tax_id, monthly_salary, hired_date, is_active
       FROM employees ${whereClause} ORDER BY name`,
      [businessId]
    );
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: "ไม่สามารถดึงข้อมูลพนักงานได้" });
  }
});

// POST /api/employee
app.post("/api/employee", authenticate, requireRole("owner", "accountant"), async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const { name, taxId, monthlySalary = 0, hiredDate } =
    req.body as { name?: string; taxId?: string; monthlySalary?: number; hiredDate?: string };

  if (!name?.trim()) { res.status(400).json({ error: "กรุณาระบุชื่อพนักงาน" }); return; }
  if (typeof monthlySalary !== "number" || monthlySalary < 0) {
    res.status(400).json({ error: "เงินเดือนต้องเป็นตัวเลขที่ไม่ติดลบ" }); return;
  }

  try {
    const result = await query(
      `INSERT INTO employees (business_id, name, tax_id, monthly_salary, hired_date)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [businessId, name.trim(), taxId ?? null, monthlySalary, hiredDate ?? null]
    );
    res.status(201).json(result.rows[0]);
  } catch {
    res.status(500).json({ error: "ไม่สามารถเพิ่มพนักงานได้" });
  }
});

// PUT /api/employee/:id
app.put("/api/employee/:id", authenticate, requireRole("owner", "accountant"), async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const { id } = req.params;
  const { name, monthlySalary, taxId } =
    req.body as { name?: string; monthlySalary?: number; taxId?: string };

  const fields: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (name !== undefined)          { fields.push(`name = $${i++}`);           params.push(name.trim()); }
  if (monthlySalary !== undefined) { fields.push(`monthly_salary = $${i++}`); params.push(monthlySalary); }
  if (taxId !== undefined)         { fields.push(`tax_id = $${i++}`);         params.push(taxId); }

  if (fields.length === 0) { res.status(400).json({ error: "ไม่มีข้อมูลที่ต้องการอัปเดต" }); return; }
  params.push(id, businessId);

  try {
    const result = await query(
      `UPDATE employees SET ${fields.join(", ")} WHERE id = $${i} AND business_id = $${i + 1} RETURNING *`,
      params
    );
    if (!result.rows[0]) { res.status(404).json({ error: "ไม่พบพนักงาน" }); return; }
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: "ไม่สามารถอัปเดตข้อมูลพนักงานได้" });
  }
});

// DELETE /api/employee/:id — soft delete (is_active = FALSE)
app.delete("/api/employee/:id", authenticate, requireRole("owner"), async (req: Request, res: Response) => {
  const { businessId } = req.user!;
  const { id } = req.params;
  try {
    const result = await query(
      "UPDATE employees SET is_active = FALSE WHERE id = $1 AND business_id = $2 RETURNING id",
      [id, businessId]
    );
    if (!result.rows[0]) { res.status(404).json({ error: "ไม่พบพนักงาน" }); return; }
    res.json({ message: "ปิดการใช้งานพนักงานเรียบร้อยแล้ว" });
  } catch {
    res.status(500).json({ error: "ไม่สามารถลบข้อมูลพนักงานได้" });
  }
});

// ─── 404 ──────────────────────────────────────────────────
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "ไม่พบ endpoint ที่ร้องขอ" });
});

// ─── Global error handler ─────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  const isDev = process.env.NODE_ENV !== "production";
  console.error(err);
  res.status(500).json({
    error: "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์",
    ...(isDev && { detail: err.message }),
  });
});

// ─── Start ────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`SME Tax Server running on port ${PORT} [${process.env.NODE_ENV ?? "development"}]`);
});

export default app;

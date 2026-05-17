// Expense CRUD — รายจ่าย (GET / POST / PUT / DELETE)
// ทุก query ใช้ parameterized เพื่อป้องกัน SQL injection

import { Request, Response } from "express";
import { query } from "./db";

// ─── Types ───────────────────────────────────────────────

type ExpenseCategory =
  | "cost_of_goods" | "salary" | "rent" | "utilities"
  | "marketing" | "professional_fee" | "depreciation"
  | "entertainment" | "other_expense";

interface ExpenseRow {
  id: string;
  business_id: string;
  date: string;
  description: string;
  amount: string;
  vat_amount: string;
  total_amount: string;
  category: ExpenseCategory;
  is_deductible: boolean;
  is_vat_deductible: boolean;
  deductible_percent: number;
  document_no: string | null;
  vendor_name: string | null;
  vendor_tax_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface CreateExpenseBody {
  date: string;
  description: string;
  amount: number;
  vatAmount?: number;
  category?: ExpenseCategory;
  isDeductible?: boolean;
  isVatDeductible?: boolean;
  deductiblePercent?: number;
  documentNo?: string;
  vendorName?: string;
  vendorTaxId?: string;
  notes?: string;
}

// ─── Validation ──────────────────────────────────────────

const VALID_CATEGORIES: ExpenseCategory[] = [
  "cost_of_goods", "salary", "rent", "utilities", "marketing",
  "professional_fee", "depreciation", "entertainment", "other_expense",
];

// ค่าใช้จ่ายบางประเภทมีเพดานหักได้ (เช่น ค่าบันเทิง 50%)
const CATEGORY_MAX_DEDUCTIBLE: Partial<Record<ExpenseCategory, number>> = {
  entertainment: 50,
};

function validateExpenseBody(body: CreateExpenseBody): string | null {
  if (!body.date || isNaN(Date.parse(body.date)))           return "วันที่ไม่ถูกต้อง";
  if (!body.description?.trim())                             return "กรุณาระบุรายละเอียด";
  if (typeof body.amount !== "number" || body.amount < 0)   return "จำนวนเงินต้องเป็นตัวเลขที่ไม่ติดลบ";
  if (body.vatAmount !== undefined && (typeof body.vatAmount !== "number" || body.vatAmount < 0))
    return "VAT ต้องเป็นตัวเลขที่ไม่ติดลบ";
  if (body.category && !VALID_CATEGORIES.includes(body.category))
    return `ประเภทรายจ่ายไม่ถูกต้อง ต้องเป็น: ${VALID_CATEGORIES.join(", ")}`;
  if (body.deductiblePercent !== undefined &&
      (body.deductiblePercent < 0 || body.deductiblePercent > 100))
    return "deductiblePercent ต้องอยู่ระหว่าง 0–100";
  return null;
}

// ─── GET /api/expense ────────────────────────────────────

export async function getExpenses(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { year, month, category, isDeductible, page = "1", limit = "50" } =
    req.query as Record<string, string>;

  const pageNum  = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10)));
  const offset   = (pageNum - 1) * limitNum;

  const conditions: string[] = ["business_id = $1"];
  const params: unknown[] = [businessId];
  let i = 2;

  if (year)         { conditions.push(`EXTRACT(YEAR  FROM date) = $${i++}`); params.push(parseInt(year, 10)); }
  if (month)        { conditions.push(`EXTRACT(MONTH FROM date) = $${i++}`); params.push(parseInt(month, 10)); }
  if (category)     { conditions.push(`category = $${i++}`);                 params.push(category); }
  if (isDeductible) { conditions.push(`is_deductible = $${i++}`);            params.push(isDeductible === "true"); }

  const where = conditions.join(" AND ");

  try {
    const [rows, countResult] = await Promise.all([
      query<ExpenseRow>(
        `SELECT * FROM expenses WHERE ${where} ORDER BY date DESC, created_at DESC LIMIT $${i} OFFSET $${i + 1}`,
        [...params, limitNum, offset]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*) AS count FROM expenses WHERE ${where}`,
        params
      ),
    ]);

    const total = parseInt(countResult.rows[0].count, 10);
    res.json({
      data: rows.rows,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    });
  } catch {
    res.status(500).json({ error: "ไม่สามารถดึงข้อมูลรายจ่ายได้" });
  }
}

// ─── GET /api/expense/:id ────────────────────────────────

export async function getExpenseById(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { id } = req.params;

  try {
    const result = await query<ExpenseRow>(
      "SELECT * FROM expenses WHERE id = $1 AND business_id = $2",
      [id, businessId]
    );
    if (!result.rows[0]) { res.status(404).json({ error: "ไม่พบรายการรายจ่าย" }); return; }
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: "เกิดข้อผิดพลาด" });
  }
}

// ─── POST /api/expense ───────────────────────────────────

export async function createExpense(req: Request, res: Response): Promise<void> {
  const { businessId, userId } = req.user!;
  const body: CreateExpenseBody = req.body;

  const validationError = validateExpenseBody(body);
  if (validationError) { res.status(400).json({ error: validationError }); return; }

  const category         = body.category ?? "other_expense";
  const vatAmount        = body.vatAmount ?? 0;
  const isDeductible     = body.isDeductible ?? true;
  const isVatDeductible  = body.isVatDeductible ?? true;

  // Apply category-specific deductible percent cap
  const categoryMax = CATEGORY_MAX_DEDUCTIBLE[category] ?? 100;
  const deductiblePercent = Math.min(body.deductiblePercent ?? 100, categoryMax);

  try {
    const result = await query<ExpenseRow>(
      `INSERT INTO expenses
         (business_id, date, description, amount, vat_amount, category,
          is_deductible, is_vat_deductible, deductible_percent,
          document_no, vendor_name, vendor_tax_id, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        businessId,
        body.date,
        body.description.trim(),
        body.amount,
        vatAmount,
        category,
        isDeductible,
        isVatDeductible,
        deductiblePercent,
        body.documentNo ?? null,
        body.vendorName ?? null,
        body.vendorTaxId ?? null,
        body.notes ?? null,
        userId,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch {
    res.status(500).json({ error: "ไม่สามารถบันทึกรายจ่ายได้" });
  }
}

// ─── PUT /api/expense/:id ────────────────────────────────

export async function updateExpense(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { id } = req.params;
  const body: Partial<CreateExpenseBody> = req.body;

  const existing = await query("SELECT id FROM expenses WHERE id = $1 AND business_id = $2", [id, businessId]);
  if (!existing.rows[0]) { res.status(404).json({ error: "ไม่พบรายการรายจ่าย" }); return; }

  const fields: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (body.date !== undefined)             { fields.push(`date = $${i++}`);               params.push(body.date); }
  if (body.description !== undefined)      { fields.push(`description = $${i++}`);        params.push(body.description.trim()); }
  if (body.amount !== undefined)           { fields.push(`amount = $${i++}`);             params.push(body.amount); }
  if (body.vatAmount !== undefined)        { fields.push(`vat_amount = $${i++}`);         params.push(body.vatAmount); }
  if (body.category !== undefined)         { fields.push(`category = $${i++}`);           params.push(body.category); }
  if (body.isDeductible !== undefined)     { fields.push(`is_deductible = $${i++}`);      params.push(body.isDeductible); }
  if (body.isVatDeductible !== undefined)  { fields.push(`is_vat_deductible = $${i++}`);  params.push(body.isVatDeductible); }
  if (body.deductiblePercent !== undefined){ fields.push(`deductible_percent = $${i++}`); params.push(body.deductiblePercent); }
  if (body.documentNo !== undefined)       { fields.push(`document_no = $${i++}`);        params.push(body.documentNo); }
  if (body.vendorName !== undefined)       { fields.push(`vendor_name = $${i++}`);        params.push(body.vendorName); }
  if (body.notes !== undefined)            { fields.push(`notes = $${i++}`);              params.push(body.notes); }

  if (fields.length === 0) { res.status(400).json({ error: "ไม่มีข้อมูลที่ต้องการอัปเดต" }); return; }

  params.push(id, businessId);

  try {
    const result = await query<ExpenseRow>(
      `UPDATE expenses SET ${fields.join(", ")} WHERE id = $${i} AND business_id = $${i + 1} RETURNING *`,
      params
    );
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: "ไม่สามารถอัปเดตรายจ่ายได้" });
  }
}

// ─── DELETE /api/expense/:id ─────────────────────────────

export async function deleteExpense(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { id } = req.params;

  try {
    const result = await query(
      "DELETE FROM expenses WHERE id = $1 AND business_id = $2 RETURNING id",
      [id, businessId]
    );
    if (!result.rows[0]) { res.status(404).json({ error: "ไม่พบรายการรายจ่าย" }); return; }
    res.json({ message: "ลบรายการเรียบร้อยแล้ว" });
  } catch {
    res.status(500).json({ error: "ไม่สามารถลบรายจ่ายได้" });
  }
}

// ─── GET /api/expense/summary ────────────────────────────

export async function getExpenseSummary(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { year } = req.query as { year?: string };

  if (!year || isNaN(parseInt(year, 10))) { res.status(400).json({ error: "กรุณาระบุปี" }); return; }

  try {
    const result = await query<{
      month: string; total_base_amount: string; deductible_vat: string;
      deductible_amount: string; transaction_count: string;
    }>(
      `SELECT month, total_base_amount, deductible_vat, deductible_amount, transaction_count
       FROM v_monthly_expense_summary
       WHERE business_id = $1 AND year = $2
       ORDER BY month`,
      [businessId, parseInt(year, 10)]
    );
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: "ไม่สามารถดึงข้อมูลสรุปรายจ่ายได้" });
  }
}

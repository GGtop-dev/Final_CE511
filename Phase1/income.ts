// Income CRUD — รายรับ (GET / POST / PUT / DELETE)
// ทุก query ใช้ parameterized เพื่อป้องกัน SQL injection

import { Request, Response } from "express";
import { query, withTransaction } from "./db";

// ─── Types ───────────────────────────────────────────────

type IncomeCategory = "product_sales" | "service_income" | "other_income";

interface IncomeRow {
  id: string;
  business_id: string;
  date: string;
  description: string;
  amount: string;
  vat_amount: string;
  total_amount: string;
  category: IncomeCategory;
  document_no: string | null;
  customer_name: string | null;
  customer_tax_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface CreateIncomeBody {
  date: string;
  description: string;
  amount: number;
  vatAmount?: number;
  category?: IncomeCategory;
  documentNo?: string;
  customerName?: string;
  customerTaxId?: string;
  notes?: string;
}

// ─── Validation ──────────────────────────────────────────

const VALID_CATEGORIES: IncomeCategory[] = ["product_sales", "service_income", "other_income"];

function validateIncomeBody(body: CreateIncomeBody): string | null {
  if (!body.date || isNaN(Date.parse(body.date)))     return "วันที่ไม่ถูกต้อง";
  if (!body.description?.trim())                       return "กรุณาระบุรายละเอียด";
  if (typeof body.amount !== "number" || body.amount < 0) return "จำนวนเงินต้องเป็นตัวเลขที่ไม่ติดลบ";
  if (body.vatAmount !== undefined && (typeof body.vatAmount !== "number" || body.vatAmount < 0))
    return "VAT ต้องเป็นตัวเลขที่ไม่ติดลบ";
  if (body.category && !VALID_CATEGORIES.includes(body.category))
    return `ประเภทรายได้ไม่ถูกต้อง ต้องเป็น: ${VALID_CATEGORIES.join(", ")}`;
  return null;
}

// ─── GET /api/income ─────────────────────────────────────

export async function getIncomes(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { year, month, category, page = "1", limit = "50" } = req.query as Record<string, string>;

  const pageNum  = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10)));
  const offset   = (pageNum - 1) * limitNum;

  const conditions: string[] = ["business_id = $1"];
  const params: unknown[] = [businessId];
  let i = 2;

  if (year)     { conditions.push(`EXTRACT(YEAR  FROM date) = $${i++}`); params.push(parseInt(year, 10)); }
  if (month)    { conditions.push(`EXTRACT(MONTH FROM date) = $${i++}`); params.push(parseInt(month, 10)); }
  if (category) { conditions.push(`category = $${i++}`); params.push(category); }

  const where = conditions.join(" AND ");

  try {
    const [rows, countResult] = await Promise.all([
      query<IncomeRow>(
        `SELECT * FROM incomes WHERE ${where} ORDER BY date DESC, created_at DESC LIMIT $${i} OFFSET $${i + 1}`,
        [...params, limitNum, offset]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*) AS count FROM incomes WHERE ${where}`,
        params
      ),
    ]);

    const total = parseInt(countResult.rows[0].count, 10);
    res.json({
      data: rows.rows,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    });
  } catch {
    res.status(500).json({ error: "ไม่สามารถดึงข้อมูลรายรับได้" });
  }
}

// ─── GET /api/income/:id ─────────────────────────────────

export async function getIncomeById(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { id } = req.params;

  try {
    const result = await query<IncomeRow>(
      "SELECT * FROM incomes WHERE id = $1 AND business_id = $2",
      [id, businessId]
    );
    if (!result.rows[0]) { res.status(404).json({ error: "ไม่พบรายการรายรับ" }); return; }
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: "เกิดข้อผิดพลาด" });
  }
}

// ─── POST /api/income ────────────────────────────────────

export async function createIncome(req: Request, res: Response): Promise<void> {
  const { businessId, userId } = req.user!;
  const body: CreateIncomeBody = req.body;

  const validationError = validateIncomeBody(body);
  if (validationError) { res.status(400).json({ error: validationError }); return; }

  const vatAmount = body.vatAmount ?? 0;
  const category  = body.category ?? "product_sales";

  try {
    const result = await query<IncomeRow>(
      `INSERT INTO incomes
         (business_id, date, description, amount, vat_amount, category,
          document_no, customer_name, customer_tax_id, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        businessId,
        body.date,
        body.description.trim(),
        body.amount,
        vatAmount,
        category,
        body.documentNo ?? null,
        body.customerName ?? null,
        body.customerTaxId ?? null,
        body.notes ?? null,
        userId,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch {
    res.status(500).json({ error: "ไม่สามารถบันทึกรายรับได้" });
  }
}

// ─── PUT /api/income/:id ─────────────────────────────────

export async function updateIncome(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { id } = req.params;
  const body: Partial<CreateIncomeBody> = req.body;

  // Check ownership
  const existing = await query("SELECT id FROM incomes WHERE id = $1 AND business_id = $2", [id, businessId]);
  if (!existing.rows[0]) { res.status(404).json({ error: "ไม่พบรายการรายรับ" }); return; }

  const fields: string[] = [];
  const params: unknown[] = [];
  let i = 1;

  if (body.date !== undefined)        { fields.push(`date = $${i++}`);         params.push(body.date); }
  if (body.description !== undefined) { fields.push(`description = $${i++}`);  params.push(body.description.trim()); }
  if (body.amount !== undefined)      { fields.push(`amount = $${i++}`);        params.push(body.amount); }
  if (body.vatAmount !== undefined)   { fields.push(`vat_amount = $${i++}`);    params.push(body.vatAmount); }
  if (body.category !== undefined)    { fields.push(`category = $${i++}`);      params.push(body.category); }
  if (body.documentNo !== undefined)  { fields.push(`document_no = $${i++}`);   params.push(body.documentNo); }
  if (body.customerName !== undefined){ fields.push(`customer_name = $${i++}`); params.push(body.customerName); }
  if (body.notes !== undefined)       { fields.push(`notes = $${i++}`);         params.push(body.notes); }

  if (fields.length === 0) { res.status(400).json({ error: "ไม่มีข้อมูลที่ต้องการอัปเดต" }); return; }

  params.push(id, businessId);

  try {
    const result = await query<IncomeRow>(
      `UPDATE incomes SET ${fields.join(", ")} WHERE id = $${i} AND business_id = $${i + 1} RETURNING *`,
      params
    );
    res.json(result.rows[0]);
  } catch {
    res.status(500).json({ error: "ไม่สามารถอัปเดตรายรับได้" });
  }
}

// ─── DELETE /api/income/:id ──────────────────────────────

export async function deleteIncome(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { id } = req.params;

  try {
    const result = await query(
      "DELETE FROM incomes WHERE id = $1 AND business_id = $2 RETURNING id",
      [id, businessId]
    );
    if (!result.rows[0]) { res.status(404).json({ error: "ไม่พบรายการรายรับ" }); return; }
    res.json({ message: "ลบรายการเรียบร้อยแล้ว" });
  } catch {
    res.status(500).json({ error: "ไม่สามารถลบรายรับได้" });
  }
}

// ─── GET /api/income/summary ─────────────────────────────

export async function getIncomeSummary(req: Request, res: Response): Promise<void> {
  const { businessId } = req.user!;
  const { year } = req.query as { year?: string };

  if (!year || isNaN(parseInt(year, 10))) { res.status(400).json({ error: "กรุณาระบุปี" }); return; }

  try {
    const result = await query<{
      month: string; total_base_amount: string; total_vat: string; transaction_count: string;
    }>(
      `SELECT month, total_base_amount, total_vat, transaction_count
       FROM v_monthly_income_summary
       WHERE business_id = $1 AND year = $2
       ORDER BY month`,
      [businessId, parseInt(year, 10)]
    );
    res.json(result.rows);
  } catch {
    res.status(500).json({ error: "ไม่สามารถดึงข้อมูลสรุปรายรับได้" });
  }
}

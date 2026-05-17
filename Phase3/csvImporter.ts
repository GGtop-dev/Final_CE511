// CSV Importer — นำเข้าข้อมูลรายรับ/รายจ่ายจากไฟล์ CSV

export interface CSVIncomeRow {
  date: string;
  description: string;
  amount: number;
  vatAmount: number;
  category: string;
  documentNo: string;
}

export interface CSVExpenseRow {
  date: string;
  description: string;
  amount: number;
  vatAmount: number;
  category: string;
  isDeductible: boolean;
  isVatDeductible: boolean;
}

export interface ImportResult<T> {
  success: T[];
  errors: Array<{ line: number; raw: string; reason: string }>;
}

/** Parse CSV text เป็น array of objects */
function parseCSV(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  const rows: Array<Record<string, string>> = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitCSVLine(lines[i]);
    if (values.length !== headers.length) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx].replace(/^"|"$/g, "").trim();
    });
    rows.push(obj);
  }

  return rows;
}

function splitCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function parseNumber(val: string): number {
  const n = parseFloat(val.replace(/,/g, ""));
  return isNaN(n) ? 0 : n;
}

/**
 * นำเข้าข้อมูลรายรับจาก CSV
 * คอลัมน์ที่ต้องการ: date, description, amount, vat_amount, category, document_no
 */
export function importIncomeCSV(csvText: string): ImportResult<CSVIncomeRow> {
  const rawRows = parseCSV(csvText);
  const success: CSVIncomeRow[] = [];
  const errors: ImportResult<CSVIncomeRow>["errors"] = [];

  rawRows.forEach((row, idx) => {
    const lineNum = idx + 2; // header is line 1
    if (!row["date"] || !row["amount"]) {
      errors.push({ line: lineNum, raw: JSON.stringify(row), reason: "ขาดคอลัมน์ date หรือ amount" });
      return;
    }
    if (isNaN(Date.parse(row["date"]))) {
      errors.push({ line: lineNum, raw: JSON.stringify(row), reason: `รูปแบบวันที่ไม่ถูกต้อง: ${row["date"]}` });
      return;
    }
    success.push({
      date: row["date"],
      description: row["description"] ?? "",
      amount: parseNumber(row["amount"]),
      vatAmount: parseNumber(row["vat_amount"] ?? row["vatAmount"] ?? "0"),
      category: row["category"] ?? "อื่นๆ",
      documentNo: row["document_no"] ?? row["documentNo"] ?? "",
    });
  });

  return { success, errors };
}

/**
 * นำเข้าข้อมูลรายจ่ายจาก CSV
 * คอลัมน์ที่ต้องการ: date, description, amount, vat_amount, category, is_deductible, is_vat_deductible
 */
export function importExpenseCSV(csvText: string): ImportResult<CSVExpenseRow> {
  const rawRows = parseCSV(csvText);
  const success: CSVExpenseRow[] = [];
  const errors: ImportResult<CSVExpenseRow>["errors"] = [];

  rawRows.forEach((row, idx) => {
    const lineNum = idx + 2;
    if (!row["date"] || !row["amount"]) {
      errors.push({ line: lineNum, raw: JSON.stringify(row), reason: "ขาดคอลัมน์ date หรือ amount" });
      return;
    }
    if (isNaN(Date.parse(row["date"]))) {
      errors.push({ line: lineNum, raw: JSON.stringify(row), reason: `รูปแบบวันที่ไม่ถูกต้อง: ${row["date"]}` });
      return;
    }
    const isDeductible = (row["is_deductible"] ?? "true").toLowerCase() !== "false";
    const isVatDeductible = (row["is_vat_deductible"] ?? "true").toLowerCase() !== "false";

    success.push({
      date: row["date"],
      description: row["description"] ?? "",
      amount: parseNumber(row["amount"]),
      vatAmount: parseNumber(row["vat_amount"] ?? row["vatAmount"] ?? "0"),
      category: row["category"] ?? "อื่นๆ",
      isDeductible,
      isVatDeductible,
    });
  });

  return { success, errors };
}

/** ตรวจสอบรูปแบบ CSV ว่ามีคอลัมน์ที่จำเป็นครบ */
export function validateCSVHeaders(
  csvText: string,
  requiredHeaders: string[]
): { valid: boolean; missing: string[] } {
  const firstLine = csvText.split("\n")[0] ?? "";
  const headers = firstLine.split(",").map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase());
  const missing = requiredHeaders.filter((r) => !headers.includes(r.toLowerCase()));
  return { valid: missing.length === 0, missing };
}

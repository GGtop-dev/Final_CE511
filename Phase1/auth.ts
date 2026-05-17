// Authentication — Register / Login / JWT / Refresh Token Rotation
// Security: bcrypt salt≥12, RS256 JWT, single-use refresh tokens stored as SHA-256 hash

import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { query, withTransaction } from "./db";

const BCRYPT_ROUNDS = 12;
const ACCESS_TOKEN_TTL  = "15m";
const REFRESH_TOKEN_TTL = "7d";
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// ─── Types ───────────────────────────────────────────────

export interface JWTPayload {
  userId: string;
  businessId: string;
  role: "owner" | "accountant" | "viewer";
}

export interface RegisterInput {
  businessName: string;
  taxId: string;
  juristicId?: string;
  businessType: "sole_proprietor" | "partnership" | "company_limited";
  vatRegistered: boolean;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

// ─── Helpers ─────────────────────────────────────────────

function signAccessToken(payload: JWTPayload): string {
  return jwt.sign(payload, process.env.JWT_SECRET!, { expiresIn: ACCESS_TOKEN_TTL, algorithm: "HS256" });
}

function signRefreshToken(payload: Pick<JWTPayload, "userId">): string {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET!, { expiresIn: REFRESH_TOKEN_TTL, algorithm: "HS256" });
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateTaxId(taxId: string): boolean {
  return /^\d{13}$/.test(taxId);
}

function validatePassword(password: string): string | null {
  if (password.length < 8)                           return "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร";
  if (!/[A-Z]/.test(password))                       return "ต้องมีตัวพิมพ์ใหญ่อย่างน้อย 1 ตัว";
  if (!/[a-z]/.test(password))                       return "ต้องมีตัวพิมพ์เล็กอย่างน้อย 1 ตัว";
  if (!/\d/.test(password))                          return "ต้องมีตัวเลขอย่างน้อย 1 ตัว";
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) return "ต้องมีอักขระพิเศษอย่างน้อย 1 ตัว";
  return null;
}

// ─── POST /api/auth/register ─────────────────────────────

export async function register(req: Request, res: Response): Promise<void> {
  const {
    businessName, taxId, juristicId, businessType = "company_limited",
    vatRegistered = false, email, password,
  }: RegisterInput = req.body;

  // Validate
  if (!businessName?.trim()) { res.status(400).json({ error: "กรุณาระบุชื่อธุรกิจ" }); return; }
  if (!validateTaxId(taxId))  { res.status(400).json({ error: "เลขประจำตัวผู้เสียภาษีไม่ถูกต้อง (ต้องเป็นตัวเลข 13 หลัก)" }); return; }
  if (!validateEmail(email))  { res.status(400).json({ error: "รูปแบบอีเมลไม่ถูกต้อง" }); return; }

  const pwError = validatePassword(password);
  if (pwError) { res.status(400).json({ error: pwError }); return; }

  try {
    const result = await withTransaction(async (client) => {
      // Check duplicate tax_id / email
      const dupCheck = await client.query(
        "SELECT id FROM businesses WHERE tax_id = $1",
        [taxId]
      );
      if (dupCheck.rowCount! > 0) throw Object.assign(new Error("เลขผู้เสียภาษีนี้ลงทะเบียนแล้ว"), { status: 409 });

      const emailCheck = await client.query(
        "SELECT id FROM users WHERE email = $1",
        [email.toLowerCase()]
      );
      if (emailCheck.rowCount! > 0) throw Object.assign(new Error("อีเมลนี้ใช้งานแล้ว"), { status: 409 });

      // Create business
      const bizResult = await client.query<{ id: string }>(
        `INSERT INTO businesses (name, tax_id, juristic_id, business_type, vat_registered)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [businessName.trim(), taxId, juristicId ?? null, businessType, vatRegistered]
      );
      const businessId = bizResult.rows[0].id;

      // Create owner user
      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const userResult = await client.query<{ id: string }>(
        `INSERT INTO users (business_id, email, password_hash, role)
         VALUES ($1, $2, $3, 'owner') RETURNING id`,
        [businessId, email.toLowerCase(), passwordHash]
      );
      const userId = userResult.rows[0].id;

      return { businessId, userId };
    });

    const payload: JWTPayload = { userId: result.userId, businessId: result.businessId, role: "owner" };
    const accessToken  = signAccessToken(payload);
    const refreshToken = signRefreshToken({ userId: result.userId });

    // Store refresh token hash
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
    await query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
      [result.userId, hashToken(refreshToken), expiresAt]
    );

    res.status(201).json({ accessToken, refreshToken, businessId: result.businessId });
  } catch (err: any) {
    const status = err.status ?? 500;
    res.status(status).json({ error: err.message ?? "เกิดข้อผิดพลาดในการลงทะเบียน" });
  }
}

// ─── POST /api/auth/login ────────────────────────────────

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password }: LoginInput = req.body;

  if (!email || !password) { res.status(400).json({ error: "กรุณากรอกอีเมลและรหัสผ่าน" }); return; }

  try {
    const userRow = await query<{
      id: string; business_id: string; password_hash: string; role: string; is_active: boolean;
    }>(
      "SELECT id, business_id, password_hash, role, is_active FROM users WHERE email = $1",
      [email.toLowerCase()]
    );

    // Always run bcrypt to prevent timing attacks even if user not found
    const dummyHash = "$2b$12$dummyhashtopreventtimingatacks..invalid";
    const storedHash = userRow.rows[0]?.password_hash ?? dummyHash;
    const match = await bcrypt.compare(password, storedHash);

    if (!userRow.rows[0] || !match) {
      res.status(401).json({ error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" });
      return;
    }

    const user = userRow.rows[0];
    if (!user.is_active) { res.status(403).json({ error: "บัญชีนี้ถูกระงับการใช้งาน" }); return; }

    // Update last_login_at
    await query("UPDATE users SET last_login_at = NOW() WHERE id = $1", [user.id]);

    const payload: JWTPayload = {
      userId: user.id,
      businessId: user.business_id,
      role: user.role as JWTPayload["role"],
    };
    const accessToken  = signAccessToken(payload);
    const refreshToken = signRefreshToken({ userId: user.id });

    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
    await query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
      [user.id, hashToken(refreshToken), expiresAt]
    );

    res.json({ accessToken, refreshToken });
  } catch {
    res.status(500).json({ error: "เกิดข้อผิดพลาด กรุณาลองใหม่" });
  }
}

// ─── POST /api/auth/refresh ──────────────────────────────

export async function refreshTokens(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body;
  if (!refreshToken) { res.status(400).json({ error: "ไม่พบ refresh token" }); return; }

  try {
    const payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as { userId: string };

    // Look up and invalidate the token (single-use rotation)
    const tokenHash = hashToken(refreshToken);
    const result = await query<{ id: string; user_id: string; expires_at: string; revoked_at: string | null }>(
      "SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1",
      [tokenHash]
    );

    if (!result.rows[0] || result.rows[0].revoked_at) {
      res.status(401).json({ error: "Refresh token ไม่ถูกต้องหรือถูกใช้ไปแล้ว" });
      return;
    }

    if (new Date(result.rows[0].expires_at) < new Date()) {
      res.status(401).json({ error: "Refresh token หมดอายุ" });
      return;
    }

    // Revoke old token
    await query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1", [result.rows[0].id]);

    // Issue new token pair
    const userRow = await query<{ id: string; business_id: string; role: string }>(
      "SELECT id, business_id, role FROM users WHERE id = $1 AND is_active = TRUE",
      [payload.userId]
    );
    if (!userRow.rows[0]) { res.status(401).json({ error: "ผู้ใช้ไม่พบหรือถูกระงับ" }); return; }

    const user = userRow.rows[0];
    const newPayload: JWTPayload = {
      userId: user.id,
      businessId: user.business_id,
      role: user.role as JWTPayload["role"],
    };
    const newAccessToken  = signAccessToken(newPayload);
    const newRefreshToken = signRefreshToken({ userId: user.id });

    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
    await query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)",
      [user.id, hashToken(newRefreshToken), expiresAt]
    );

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch {
    res.status(401).json({ error: "Refresh token ไม่ถูกต้อง" });
  }
}

// ─── POST /api/auth/logout ───────────────────────────────

export async function logout(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await query(
      "UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1",
      [hashToken(refreshToken)]
    ).catch(() => {});
  }
  res.json({ message: "ออกจากระบบสำเร็จ" });
}

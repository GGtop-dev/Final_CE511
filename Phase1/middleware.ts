// Middleware — JWT Authentication & Role-Based Access Control (RBAC)

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { JWTPayload } from "./auth";

// Extend Express Request to carry decoded JWT
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

/**
 * ตรวจสอบ JWT Access Token ทุก request ที่ต้องการ auth
 * Token ต้องอยู่ใน Authorization: Bearer <token>
 */
export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "กรุณาเข้าสู่ระบบก่อน" });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
    req.user = payload;
    next();
  } catch (err: any) {
    const msg = err.name === "TokenExpiredError"
      ? "Session หมดอายุ กรุณาเข้าสู่ระบบใหม่"
      : "Token ไม่ถูกต้อง";
    res.status(401).json({ error: msg });
  }
}

/**
 * RBAC — กำหนดว่า role ใดบ้างที่เข้าถึง endpoint ได้
 * ลำดับสิทธิ์: owner > accountant > viewer
 */
const ROLE_RANK: Record<string, number> = {
  owner: 3,
  accountant: 2,
  viewer: 1,
};

export function requireRole(...roles: Array<"owner" | "accountant" | "viewer">) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "กรุณาเข้าสู่ระบบก่อน" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "ไม่มีสิทธิ์เข้าถึง endpoint นี้" });
      return;
    }
    next();
  };
}

/**
 * ป้องกัน business_id ปลอม — ตรวจสอบว่า token's businessId ตรงกับ param/:businessId
 */
export function ownBusiness(req: Request, res: Response, next: NextFunction): void {
  const paramId = req.params.businessId ?? req.query.businessId;
  if (paramId && paramId !== req.user?.businessId) {
    res.status(403).json({ error: "ไม่มีสิทธิ์เข้าถึงข้อมูลของธุรกิจอื่น" });
    return;
  }
  next();
}

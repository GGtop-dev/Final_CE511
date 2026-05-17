# Security Review — OWASP Top 10 (SME Tax System)

## A01 — Broken Access Control
- **มาตรการ:** RBAC สามระดับ (Owner / Accountant / Viewer) บังคับทุก endpoint
- **การตรวจสอบ:** middleware `requireRole()` ครอบทุก route ที่ sensitive
- **Test:** ทดสอบว่า Viewer เข้าถึง `/api/tax/corporate` ไม่ได้โดยตรง

## A02 — Cryptographic Failures
- **มาตรการ:**
  - bcrypt salt rounds ≥ 12 สำหรับ password hashing
  - JWT ใช้ RS256 (asymmetric) แทน HS256
  - HTTPS บังคับทุก endpoint (redirect HTTP → HTTPS)
  - ข้อมูลสำคัญ (เลขผู้เสียภาษี, เลขบัตรประชาชน) เข้ารหัสด้วย AES-256-GCM ก่อนเก็บ DB

## A03 — Injection
- **SQL Injection:** ใช้ parameterized queries เท่านั้น (pg library — `$1, $2, ...`)
- **ตัวอย่างที่ถูกต้อง:**
  ```ts
  // GOOD
  db.query("SELECT * FROM businesses WHERE id = $1", [businessId]);
  // BAD — ห้ามใช้
  db.query(`SELECT * FROM businesses WHERE id = ${businessId}`);
  ```
- **XSS:** React escapes output โดยอัตโนมัติ; ห้ามใช้ `dangerouslySetInnerHTML`
- **Input validation:** zod schema ทุก API request body

## A04 — Insecure Design
- **มาตรการ:** Tax calculation logic อยู่ฝั่ง server เท่านั้น — ไม่ไว้ใจค่าที่ client ส่งมา
- **Rate Limiting:** express-rate-limit (100 req/15 min per IP สำหรับ auth endpoints)
- **CORS:** whitelist เฉพาะ domain ที่รู้จัก

## A05 — Security Misconfiguration
- **มาตรการ:**
  - ปิด `X-Powered-By` header (`app.disable("x-powered-by")`)
  - ใช้ Helmet.js ตั้งค่า security headers (CSP, HSTS, X-Frame-Options)
  - Environment variables ไม่ commit ลง Git (`.env` อยู่ใน `.gitignore`)
  - Production build ใช้ `NODE_ENV=production` เสมอ

## A06 — Vulnerable and Outdated Components
- **มาตรการ:** `npm audit` ทุก CI run; Dependabot alerts เปิดใน GitHub
- **Policy:** Critical/High vulnerabilities ต้อง patch ภายใน 48 ชั่วโมง

## A07 — Identification and Authentication Failures
- **มาตรการ:**
  - JWT Access Token หมดอายุใน 15 นาที
  - Refresh Token Rotation (single-use, เก็บใน Redis)
  - บัญชี lock หลัง login ผิด 5 ครั้ง (exponential backoff)
  - Password policy: ≥ 8 ตัว, มีตัวพิมพ์ใหญ่ เล็ก ตัวเลข และอักขระพิเศษ

## A08 — Software and Data Integrity Failures
- **มาตรการ:**
  - `npm ci` (ไม่ใช้ `npm install`) ใน CI เพื่อใช้ lock file เสมอ
  - Subresource Integrity (SRI) สำหรับ CDN assets
  - Signed Docker images ใน production registry

## A09 — Security Logging and Monitoring Failures
- **มาตรการ:**
  - Log ทุก authentication event (success/failure) พร้อม IP, timestamp, user-agent
  - Log การเข้าถึงข้อมูลภาษีที่ sensitive
  - Alert เมื่อมี failed login > 10 ครั้ง/นาที จาก IP เดียวกัน
  - Logs ส่งไปยัง centralized logging (CloudWatch / Loki)

## A10 — Server-Side Request Forgery (SSRF)
- **มาตรการ:**
  - ฟีเจอร์ import URL (ถ้ามี) ต้อง whitelist domain ที่อนุญาตเท่านั้น
  - Block requests ไปยัง private IP ranges (169.254.x.x, 10.x.x.x, 172.16.x.x, 192.168.x.x)

---

## Checklist ก่อน Deploy Production

- [ ] เปลี่ยน default passwords ทั้งหมดใน docker-compose.yml
- [ ] ตั้งค่า JWT_SECRET และ JWT_REFRESH_SECRET แบบสุ่ม (≥ 32 bytes)
- [ ] เปิด HTTPS และ HSTS
- [ ] รัน `npm audit` และแก้ไข vulnerabilities
- [ ] ทดสอบ RBAC ทุก role
- [ ] ตรวจสอบว่า error messages ไม่เผย stack trace ใน production
- [ ] เปิด database connection pooling และ connection limits
- [ ] ตั้งค่า backup DB อัตโนมัติ (ทุกวัน)

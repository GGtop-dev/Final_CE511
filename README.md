# ระบบคำนวณภาษีสำหรับ SME — CE511

ระบบคำนวณภาษีออนไลน์สำหรับธุรกิจขนาดเล็กและขนาดกลาง (SME) ในประเทศไทย รองรับ VAT, ภาษีนิติบุคคล, ภาษีหัก ณ ที่จ่าย และภาษีเงินได้บุคคลธรรมดา พร้อม Dashboard และรายงาน

---

## ข้อกำหนดเบื้องต้น (Prerequisites)

| ซอฟต์แวร์ | เวอร์ชันขั้นต่ำ | ดาวน์โหลด |
|---|---|---|
| Node.js | 20.x LTS | https://nodejs.org |
| Docker Desktop | 24.x | https://www.docker.com/products/docker-desktop |
| Git | 2.x | https://git-scm.com |

> **หมายเหตุ:** วิธีที่ 1 (Docker) ต้องการเฉพาะ Docker Desktop เท่านั้น ไม่ต้องติดตั้ง Node.js แยก

---

## ขั้นตอนที่ 1 — ดึง Source Code จาก GitHub

```bash
git clone https://github.com/GGtop-dev/Final_CE511.git
cd Final_CE511
```

---

## วิธีที่ 1 — รันด้วย Docker (แนะนำ / ง่ายที่สุด)

วิธีนี้จะสร้าง Backend, Frontend, PostgreSQL และ Redis โดยอัตโนมัติ

### 1.1 ตั้งค่า Environment

```bash
# คัดลอกไฟล์ตัวอย่าง
cp .env.example .env
```

เปิดไฟล์ `.env` แล้วแก้ไข JWT Secret ให้เป็นค่าสุ่ม:

```bash
# สร้าง JWT_SECRET (รันคำสั่งนี้แล้วคัดลอกผลลัพธ์)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

ตัวอย่างไฟล์ `.env` ที่พร้อมใช้งาน:

```
DATABASE_URL=postgresql://sme_user:changeme@localhost:5432/sme_tax
DB_PASSWORD=changeme
REDIS_URL=redis://:changeme@localhost:6379
REDIS_PASSWORD=changeme
JWT_SECRET=<ค่าที่ได้จากคำสั่งด้านบน>
JWT_REFRESH_SECRET=<ค่าสุ่มอีกชุดหนึ่ง>
PORT=3000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
```

### 1.2 รันระบบทั้งหมด

```bash
docker-compose up --build
```

รอจนระบบพร้อม (ประมาณ 2–3 นาทีครั้งแรก) จะเห็นข้อความ:
```
sme_tax_backend   | Server running on port 3000
sme_tax_frontend  | ready in ...ms
```

### 1.3 เข้าใช้งาน

| บริการ | URL |
|---|---|
| Frontend (React) | http://localhost |
| Backend API | http://localhost:3000 |
| Health Check | http://localhost:3000/health |

### 1.4 หยุดระบบ

```bash
docker-compose down
```

---

## วิธีที่ 2 — รันแบบ Manual (Node.js โดยตรง)

### 2.1 ติดตั้ง Dependencies

```bash
# Backend
npm install

# Frontend
cd frontend
npm install
cd ..
```

### 2.2 ตั้งค่า Environment

```bash
cp .env.example .env
# แก้ไข .env ตามที่อธิบายในวิธีที่ 1 ข้อ 1.1
```

### 2.3 เริ่ม PostgreSQL และ Redis ด้วย Docker

```bash
docker-compose up db redis -d
```

### 2.4 สร้างตารางฐานข้อมูล

```bash
npm run migrate
```

### 2.5 รัน Backend และ Frontend

เปิด Terminal 2 หน้าต่างแยกกัน:

**Terminal 1 — Backend:**
```bash
npm run dev
# Backend พร้อมที่ http://localhost:3000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
# Frontend พร้อมที่ http://localhost:5173
```

---

## การรัน Unit Tests

Unit Tests ครอบคลุม Tax Engine (Phase 2) และ Dashboard/Reports (Phase 3) ทั้งหมด **ไม่ต้องการ Database** สามารถรันได้ทันที

```bash
# ติดตั้ง dependencies ก่อน (ถ้ายังไม่ได้ทำ)
npm install

# รัน tests ทั้งหมด
npm test
```

**ผลลัพธ์ที่คาดหวัง:**

```
PASS Phase4/taxCalculators.test.ts
  VAT Calculator
    ✓ คำนวณ VAT 7% จากราคาฐาน
    ✓ แยก VAT จากราคารวม (107 → base 100, vat 7)
    ✓ คำนวณ VAT รายเดือน: outputTax > inputTax → vatPayable บวก
    ✓ calculateVAT ต้องโยน error ถ้า baseAmount ติดลบ
    ... (รวม 7 tests)

  Corporate Tax Calculator (SME)
    ✓ กำไร 0 → ภาษี 0
    ✓ กำไร 300,000 → ยกเว้นภาษี (0%)
    ✓ กำไร 600,000 → ภาษี 15% ของส่วนเกิน 300,000
    ... (รวม 11 tests)

  Withholding Tax Calculator    (6 tests)
  Personal Income Tax Calculator (6 tests)
  Tax Calendar                   (5 tests)
  CSV Importer                   (5 tests)
  Dashboard                      (5 tests)

Test Suites: 1 passed, 1 total
Tests:       45 passed, 45 total
```

### รัน Tests พร้อมรายงาน Coverage

```bash
npm run test:coverage
```

---

## ทดสอบ API ด้วย curl

หลังจากระบบรันแล้ว สามารถทดสอบ API ได้ดังนี้:

### Health Check

```bash
curl http://localhost:3000/health
```

### สมัครสมาชิก

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@company.co.th",
    "password": "Test1234!",
    "businessName": "บริษัท ทดสอบ จำกัด",
    "taxId": "1234567890123"
  }'
```

### เข้าสู่ระบบ

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@company.co.th", "password": "Test1234!"}'
```

### คำนวณ VAT (ไม่ต้อง login)

```bash
curl "http://localhost:3000/api/tax/vat/2568/1"
```

---

## โครงสร้างโปรเจกต์

```
Final_CE511/
├── Phase1/                     ← ฐานข้อมูลและ Authentication
│   ├── schema.sql              ← SQL สร้างตาราง PostgreSQL
│   ├── db.ts                   ← Connection Pool
│   ├── auth.ts                 ← Register / Login / JWT
│   ├── middleware.ts           ← ตรวจสอบ JWT token
│   ├── income.ts              ← CRUD รายรับ
│   └── expense.ts             ← CRUD รายจ่าย
│
├── Phase2/                     ← Tax Engine (Logic หลัก)
│   ├── vatCalculator.ts        ← คำนวณ VAT 7%
│   ├── corporateTaxCalculator.ts ← ภาษีนิติบุคคล SME
│   ├── withholdingTaxCalculator.ts ← ภาษีหัก ณ ที่จ่าย
│   └── personalTaxCalculator.ts ← ภาษีเงินได้บุคคลธรรมดา
│
├── Phase3/                     ← Dashboard & Reports
│   ├── dashboard.ts            ← สรุปข้อมูล Dashboard
│   ├── reportGenerator.ts      ← ส่งออก PDF / Excel
│   ├── taxCalendar.ts         ← ปฏิทินกำหนดยื่นภาษี
│   └── csvImporter.ts         ← นำเข้าข้อมูลจาก CSV
│
├── Phase4/                     ← Deploy & Testing
│   ├── taxCalculators.test.ts  ← Unit Tests (Jest) 45 test cases
│   ├── docker-compose.yml      ← Docker สำหรับ production
│   └── security.md            ← รายงาน Security Review
│
├── frontend/                   ← React + TypeScript + Tailwind
│   └── src/pages/
│       ├── Login.tsx / Register.tsx
│       ├── Dashboard.tsx
│       ├── Income.tsx / Expense.tsx
│       ├── VAT.tsx / CorporateTax.tsx
│       ├── WithholdingTax.tsx / PersonalTax.tsx
│       └── Reports.tsx
│
├── server.ts                   ← Entry point ของ Backend
├── docker-compose.yml          ← Docker สำหรับ development
├── Dockerfile                  ← Build Backend container
└── .env.example               ← ตัวอย่าง Environment Variables
```

---

## อัตราภาษีที่ระบบใช้ (ปี 2568)

| ประเภทภาษี | อัตรา | แบบฟอร์ม |
|---|---|---|
| VAT | 7% | ภ.พ.30 (ยื่นทุกเดือน วันที่ 15) |
| ภาษีนิติบุคคล SME — กำไร ≤ 300,000 | 0% | ภ.ง.ด.50 / ภ.ง.ด.51 |
| ภาษีนิติบุคคล SME — กำไร 300,001–3,000,000 | 15% | |
| ภาษีนิติบุคคล SME — กำไร > 3,000,000 | 20% | |
| ภาษีหัก ณ ที่จ่าย (ค่าจ้าง/บริการ) | 3% | ภ.ง.ด.3 / ภ.ง.ด.53 |
| ภาษีเงินได้บุคคลธรรมดา | 0%–35% | ภ.ง.ด.90 / ภ.ง.ด.91 |

---

## Tech Stack

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS |
| Backend | Node.js 20 + Express + TypeScript |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| Authentication | JWT + bcrypt |
| Testing | Jest + ts-jest (45 test cases) |
| Containerization | Docker + Docker Compose |
| PDF/Excel Export | Puppeteer + ExcelJS |

---

## การแก้ปัญหาเบื้องต้น

**Docker port ชน:**
```bash
# ตรวจสอบว่ามี service อื่นใช้ port 5432, 6379, 3000 หรือ 80 อยู่ไหม
# แก้ไขใน docker-compose.yml โดยเปลี่ยน port ด้านซ้าย เช่น "5433:5432"
```

**ไม่พบ .env:**
```bash
cp .env.example .env
```

**npm install ล้มเหลว:**
```bash
# ลบ node_modules แล้วติดตั้งใหม่
rm -rf node_modules
npm install
```

---

## ผู้พัฒนา

โปรเจกต์นี้พัฒนาสำหรับวิชา **CE511** — ระบบช่วยให้ผู้ประกอบการ SME ไทยจัดการภาระภาษีได้อย่างถูกต้องและสะดวก

*อัปเดตล่าสุด: พฤษภาคม 2568*

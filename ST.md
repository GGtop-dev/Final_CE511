# คู่มือการติดตั้งและทดสอบโปรแกรม
## ระบบคำนวณภาษีสำหรับ SME (CE511 Final Project)

---

## ข้อมูลโปรเจกต์

| รายการ | รายละเอียด |
|---|---|
| ชื่อระบบ | SME Tax Calculator System |
| GitHub Repository | https://github.com/ggttyyrr7/Final_CE511 |
| Backend | Express.js + Node.js 20 + TypeScript |
| Frontend | React 18 + TypeScript + Vite |
| Database | PostgreSQL 16 + Redis 7 |
| DevOps | Docker + Docker Compose |

---

## ความต้องการของระบบ (System Requirements)

### ซอฟต์แวร์ที่ต้องติดตั้ง

| ซอฟต์แวร์ | เวอร์ชันขั้นต่ำ | ดาวน์โหลด |
|---|---|---|
| Docker Desktop | 24.0+ | https://www.docker.com/products/docker-desktop |
| Node.js | 20.x LTS | https://nodejs.org |
| npm | 10.x (มาพร้อม Node.js) | — |

> **วิธีที่แนะนำ:** ใช้ Docker (วิธีที่ 1) เพราะติดตั้งครั้งเดียวได้ทุกอย่าง ไม่ต้องตั้งค่า Database แยก

---

## วิธีที่ 1 — รันด้วย Docker Compose (แนะนำ)

วิธีนี้จะติดตั้งและรัน PostgreSQL, Redis, Backend, และ Frontend พร้อมกันทันที

### ขั้นตอนที่ 1 — แตกไฟล์และเข้าโฟลเดอร์โปรเจกต์

```bash
# แตกไฟล์ ZIP ที่ส่งมา แล้วเข้าโฟลเดอร์หลัก
cd Final_CE511-master
```

### ขั้นตอนที่ 2 — สร้างไฟล์ตั้งค่า Environment

```bash
# คัดลอกไฟล์ตัวอย่างมาใช้งาน
copy .env.example .env
```

จากนั้นเปิดไฟล์ `.env` แก้ไขค่า JWT Secret (สำคัญ):

```env
DATABASE_URL=postgresql://sme_user:changeme@localhost:5432/sme_tax
DB_PASSWORD=changeme
REDIS_URL=redis://:changeme@localhost:6379
REDIS_PASSWORD=changeme

# สร้างค่าสุ่มสำหรับ JWT (ต้องเป็น string ยาวอย่างน้อย 32 ตัวอักษร)
JWT_SECRET=replace-with-at-least-32-random-bytes-here-abc123
JWT_REFRESH_SECRET=another-different-32-random-bytes-here-xyz789

PORT=3000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
VITE_API_URL=
```

### ขั้นตอนที่ 3 — Build และรันระบบ

```bash
docker compose up --build
```

> รอประมาณ 2-5 นาทีครั้งแรก (ต้อง download images และ build)

### ขั้นตอนที่ 4 — เปิดใช้งาน

| บริการ | URL | คำอธิบาย |
|---|---|---|
| Frontend (หน้าเว็บ) | http://localhost | หน้าหลักของระบบ |
| Backend API | http://localhost:3000 | REST API |
| Health Check | http://localhost:3000/health | ตรวจสอบสถานะระบบ |

### หยุดระบบ

```bash
docker compose down
```

หยุดและลบข้อมูลฐานข้อมูลทั้งหมด:

```bash
docker compose down -v
```

---

## วิธีที่ 2 — รันแบบ Manual (ไม่ใช้ Docker)

ใช้วิธีนี้ถ้าไม่ต้องการติดตั้ง Docker หรือต้องการดูการทำงานแต่ละส่วนแยกกัน

### ความต้องการเพิ่มเติม

- PostgreSQL 16 ([ดาวน์โหลด](https://www.postgresql.org/download/))
- Redis 7 ([ดาวน์โหลด](https://redis.io/downloads/)) หรือใช้ [Memurai](https://www.memurai.com/) สำหรับ Windows

### ขั้นตอนที่ 1 — ตั้งค่า PostgreSQL

```sql
-- เปิด psql แล้วรันคำสั่งนี้
CREATE USER sme_user WITH PASSWORD 'changeme';
CREATE DATABASE sme_tax OWNER sme_user;
GRANT ALL PRIVILEGES ON DATABASE sme_tax TO sme_user;
```

สร้างตาราง:

```bash
psql -U sme_user -d sme_tax -f Phase1/schema.sql
```

### ขั้นตอนที่ 2 — ติดตั้ง Dependencies ของ Backend

```bash
# อยู่ที่โฟลเดอร์หลัก Final_CE511-master
npm install
```

### ขั้นตอนที่ 3 — รัน Backend

```bash
npm run dev
```

Backend จะรันที่ `http://localhost:3000`

### ขั้นตอนที่ 4 — ติดตั้งและรัน Frontend

เปิด Terminal ใหม่:

```bash
cd frontend
npm install
npm run dev
```

Frontend จะรันที่ `http://localhost:5173`

---

## การสมัครและเข้าสู่ระบบ (สำหรับการทดสอบ)

1. เปิด http://localhost (Docker) หรือ http://localhost:5173 (Manual)
2. คลิก **"สมัครสมาชิก"** หรือไปที่หน้า Register
3. กรอกข้อมูล:

```
ชื่อบริษัท: บริษัท ทดสอบ จำกัด
เลขประจำตัวผู้เสียภาษี: 1234567890123
ประเภทธุรกิจ: company_limited
อีเมล: test@example.com
รหัสผ่าน: Test1234!
```

4. หลังสมัครสำเร็จ ให้เข้าสู่ระบบด้วยอีเมลและรหัสผ่านเดิม

---

## การรัน Unit Tests

ไฟล์ทดสอบอยู่ที่ `Phase4/taxCalculators.test.ts`  
ครอบคลุม: VAT, ภาษีนิติบุคคล, ภาษีหัก ณ ที่จ่าย, ภาษีเงินได้บุคคลธรรมดา, ปฏิทินภาษี, CSV Import, Dashboard

### รัน Tests ทั้งหมด

```bash
# อยู่ที่โฟลเดอร์หลัก Final_CE511-master
npm install
npm test
```

### รันพร้อมดูรายละเอียดแต่ละ Test Case

```bash
npm test -- --verbose
```

### รันพร้อม Coverage Report

```bash
npm run test:coverage
```

### ตัวอย่างผลลัพธ์ที่ควรได้

```
PASS Phase4/taxCalculators.test.ts
  VAT Calculator
    ✓ คำนวณ VAT 7% จากราคาฐาน
    ✓ แยก VAT จากราคารวม (107 → base 100, vat 7)
    ...
  Corporate Tax Calculator (SME)
    ✓ กำไร 300,000 → ยกเว้นภาษี (0%)
    ✓ กำไร 600,000 → ภาษี 15% ของส่วนเกิน 300,000
    ...

Test Suites: 1 passed, 1 total
Tests:       XX passed, XX total
```

---

## API Endpoints สำหรับทดสอบ

สามารถทดสอบ API ด้วย [Postman](https://www.postman.com/) หรือ curl

### 1. Health Check (ไม่ต้อง Login)

```bash
curl http://localhost:3000/health
```

ผลลัพธ์ที่คาดหวัง:
```json
{ "status": "ok", "db": true }
```

### 2. สมัครสมาชิก

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "businessName": "บริษัท ทดสอบ จำกัด",
    "taxId": "1234567890123",
    "businessType": "company_limited",
    "email": "test@example.com",
    "password": "Test1234!"
  }'
```

### 3. เข้าสู่ระบบ (รับ Token)

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "Test1234!"}'
```

เก็บค่า `accessToken` จาก response ไว้ใช้กับ endpoints อื่น

### 4. เพิ่มรายได้

```bash
curl -X POST http://localhost:3000/api/income \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_TOKEN>" \
  -d '{
    "date": "2026-01-15",
    "description": "ขายสินค้า",
    "amount": 100000,
    "vatAmount": 7000,
    "category": "product_sales"
  }'
```

### 5. คำนวณ VAT รายเดือน

```bash
curl http://localhost:3000/api/tax/vat/2026/1 \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```

### 6. คำนวณภาษีนิติบุคคล

```bash
curl http://localhost:3000/api/tax/corporate/2026 \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```

### 7. ดูรายงานสรุปประจำปี

```bash
curl http://localhost:3000/api/reports/summary/2026 \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```

### 8. Export รายงานเป็น CSV


```bash
curl "http://localhost:3000/api/reports/summary/2026?format=csv" \
  -H "Authorization: Bearer <YOUR_TOKEN>" \
  -o tax-report-2026.csv
```

---

## โครงสร้างโฟลเดอร์

```
Final_CE511-master/
├── server.ts              # Entry point ของ Backend (Express)
├── package.json           # Dependencies ของ Backend
├── Dockerfile             # Docker image สำหรับ Backend
├── docker-compose.yml     # รัน Backend + Frontend + DB + Redis พร้อมกัน
├── .env.example           # Template ไฟล์ตั้งค่า
│
├── Phase1/                # ฐานข้อมูล + Auth + CRUD
│   ├── schema.sql         # SQL สร้างตาราง PostgreSQL
│   ├── db.ts              # การเชื่อมต่อ PostgreSQL
│   ├── auth.ts            # Register / Login / JWT
│   ├── middleware.ts      # Authentication Middleware
│   ├── income.ts          # API รายได้
│   └── expense.ts         # API รายจ่าย
│
├── Phase2/                # Logic คำนวณภาษี
│   ├── vatCalculator.ts          # VAT 7%
│   ├── corporateTaxCalculator.ts # ภาษีนิติบุคคล (SME อัตราก้าวหน้า)
│   ├── withholdingTaxCalculator.ts # ภาษีหัก ณ ที่จ่าย (PND1/3/53)
│   └── personalTaxCalculator.ts  # ภาษีเงินได้บุคคลธรรมดา
│
├── Phase3/                # รายงาน + Dashboard + Import
│   ├── reportGenerator.ts # สร้างรายงานสรุปและ CSV
│   ├── dashboard.ts       # Dashboard สรุปรายปี
│   ├── taxCalendar.ts     # ปฏิทินกำหนดชำระภาษี
│   └── csvImporter.ts     # นำเข้าข้อมูลจาก CSV
│
├── Phase4/                # Testing + Security
│   ├── taxCalculators.test.ts # Unit Tests (Jest)
│   ├── docker-compose.yml     # Docker สำหรับ Phase 4
│   └── security.md            # เอกสาร Security
│
└── frontend/              # React 18 + TypeScript + Vite
    ├── src/
    │   ├── pages/         # หน้าต่างๆ (Login, Dashboard, Tax, Reports)
    │   └── utils/api.ts   # HTTP Client
    ├── vite.config.ts     # Proxy /api → localhost:3000
    └── Dockerfile         # Docker image สำหรับ Frontend (nginx)
```

---

## การแก้ไขปัญหาที่พบบ่อย

### Docker: Port ถูกใช้งานแล้ว

```bash
# ตรวจสอบว่ามีอะไรใช้ port 3000, 5432, 6379, 80 อยู่
netstat -ano | findstr :3000
```

แก้โดยหยุด service ที่ใช้ port นั้น หรือเปลี่ยน port ใน `docker-compose.yml`

### npm install ล้มเหลว

```bash
# ลบ cache และลองใหม่
npm cache clean --force
npm install
```

### ฐานข้อมูลเชื่อมต่อไม่ได้ (Manual mode)

ตรวจสอบว่า PostgreSQL รันอยู่:

```bash
# Windows
Get-Service postgresql*

# ตรวจสอบการเชื่อมต่อ
psql -U sme_user -d sme_tax -c "SELECT 1"
```

### TypeScript Compile Error

```bash
npm run typecheck
```

---

## ลิงก์ที่เกี่ยวข้อง

| รายการ | ลิงก์ |
|---|---|
| GitHub Repository | https://github.com/ggttyyrr7/Final_CE511 |
| Docker Desktop Download | https://www.docker.com/products/docker-desktop |
| Node.js 20 LTS | https://nodejs.org/en/download |
| PostgreSQL 16 | https://www.postgresql.org/download |

---

*เอกสารนี้จัดทำสำหรับการทดสอบโปรแกรม CE511 Final Project*

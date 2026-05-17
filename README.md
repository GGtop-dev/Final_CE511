# ระบบคำนวณภาษีสำหรับธุรกิจ SME (SME Tax Calculator System)

## ภาพรวมโปรเจกต์

ระบบคำนวณภาษีออนไลน์สำหรับธุรกิจขนาดเล็กและขนาดกลาง (SME) ในประเทศไทย รองรับการคำนวณภาษีประเภทหลักที่ SME ต้องเผชิญ ได้แก่ ภาษีมูลค่าเพิ่ม (VAT) ภาษีเงินได้นิติบุคคล ภาษีหัก ณ ที่จ่าย และภาษีเงินได้บุคคลธรรมดา พร้อมระบบรายงานและการเตรียมแบบภาษีสำหรับยื่นต่อกรมสรรพากร

---

## ขอบเขตระบบ (Scope)

### ประเภทภาษีที่รองรับ

| ประเภทภาษี | แบบฟอร์ม | กำหนดยื่น |
|---|---|---|
| ภาษีมูลค่าเพิ่ม (VAT 7%) | ภ.พ.30 | ทุกเดือน (ภายในวันที่ 15) |
| ภาษีเงินได้นิติบุคคล | ภ.ง.ด.50 / ภ.ง.ด.51 | ปีละ 2 ครั้ง |
| ภาษีหัก ณ ที่จ่าย | ภ.ง.ด.1 / ภ.ง.ด.3 / ภ.ง.ด.53 | ทุกเดือน |
| ภาษีเงินได้บุคคลธรรมดา | ภ.ง.ด.90 / ภ.ง.ด.91 | ปีละครั้ง (มี.ค.) |
| ประกันสังคม | สปส.1-10 | ทุกเดือน |

---

## ฟีเจอร์หลัก (Core Features)

### 1. จัดการข้อมูลธุรกิจ
- ลงทะเบียนข้อมูลบริษัท (ชื่อ, เลขทะเบียนนิติบุคคล, เลขผู้เสียภาษี, ประเภทธุรกิจ)
- กำหนดรอบบัญชี และวิธีการเสียภาษี (นิติบุคคล / บุคคลธรรมดา)
- จัดการข้อมูลพนักงานสำหรับคำนวณภาษีหัก ณ ที่จ่าย

### 2. บันทึกรายรับ-รายจ่าย
- บันทึกรายการรายได้ (ใบกำกับภาษี, ใบเสร็จรับเงิน)
- บันทึกค่าใช้จ่าย พร้อมจัดหมวดหมู่ตามที่กรมสรรพากรกำหนด
- นำเข้าข้อมูลจากไฟล์ CSV / Excel
- เชื่อมต่อกับระบบบัญชี (ออปชัน)

### 3. คำนวณ VAT (ภาษีมูลค่าเพิ่ม)
- คำนวณภาษีขาย (Output Tax) จากยอดขายสินค้า/บริการ
- คำนวณภาษีซื้อ (Input Tax) จากค่าใช้จ่ายที่มีภาษีซื้อ
- คำนวณ VAT ที่ต้องชำระ = ภาษีขาย − ภาษีซื้อ
- สรุปรายงานประจำเดือนสำหรับยื่น ภ.พ.30

### 4. คำนวณภาษีเงินได้นิติบุคคล
- คำนวณกำไรสุทธิหลังหักค่าใช้จ่ายที่ยอมรับได้
- ใช้อัตราภาษีแบบขั้นบันไดสำหรับ SME
  - กำไรสุทธิ 0 − 300,000 บาท: ยกเว้นภาษี
  - กำไรสุทธิ 300,001 − 3,000,000 บาท: 15%
  - กำไรสุทธิมากกว่า 3,000,000 บาท: 20%
- คำนวณภาษีครึ่งปี (ภ.ง.ด.51) และภาษีสิ้นปี (ภ.ง.ด.50)

### 5. คำนวณภาษีหัก ณ ที่จ่าย
- หัก ณ ที่จ่ายเงินเดือนพนักงาน (ภ.ง.ด.1)
- หัก ณ ที่จ่ายจากบุคคลธรรมดา เช่น ค่าจ้างทั่วไป 3% (ภ.ง.ด.3)
- หัก ณ ที่จ่ายจากนิติบุคคล เช่น ค่าบริการ 3% (ภ.ง.ด.53)
- สรุปรายงานประจำเดือน

### 6. คำนวณภาษีเงินได้บุคคลธรรมดา (กรณีเจ้าของกิจการ)
- คำนวณรายได้สุทธิหลังหักค่าใช้จ่ายและค่าลดหย่อน
- รองรับค่าลดหย่อนมาตรฐานทุกประเภท (บุตร, คู่สมรส, ประกันชีวิต, LTF/RMF, ฯลฯ)
- คำนวณภาษีตามอัตราก้าวหน้า 0%−35%

### 7. แดชบอร์ดและรายงาน
- ภาพรวมภาระภาษีรายเดือน/รายปี
- กราฟแสดงรายรับ-รายจ่ายและภาษีที่ต้องชำระ
- ปฏิทินภาษี (Tax Calendar) แจ้งเตือนกำหนดยื่นแบบ
- ส่งออกรายงานเป็น PDF / Excel

---

## สถาปัตยกรรมระบบ (System Architecture)

```
┌──────────────────────────────────────────────────┐
│                   Frontend (React)               │
│  Dashboard │ Tax Forms │ Reports │ Settings      │
└─────────────────────┬────────────────────────────┘
                      │ REST API / HTTPS
┌─────────────────────▼────────────────────────────┐
│               Backend (Node.js / Express)        │
│  Auth │ Tax Engine │ Report Generator │ Notifier │
└──────┬──────────────────────────┬────────────────┘
       │                          │
┌──────▼──────┐          ┌────────▼────────┐
│  PostgreSQL │          │  Redis (Cache)  │
│  (ข้อมูลหลัก) │          │  (Session/Queue)│
└─────────────┘          └─────────────────┘
```

---

## โครงสร้างฐานข้อมูล (Database Schema)

```sql
-- ข้อมูลธุรกิจ
businesses (id, name, tax_id, juristic_id, business_type, accounting_period, vat_registered)

-- ผู้ใช้งาน
users (id, business_id, email, password_hash, role)

-- รายรับ
incomes (id, business_id, date, description, amount, vat_amount, category, document_no)

-- รายจ่าย
expenses (id, business_id, date, description, amount, vat_amount, category, is_deductible)

-- พนักงาน
employees (id, business_id, name, tax_id, salary, deductions_json)

-- บันทึกภาษีรายเดือน
monthly_tax_records (id, business_id, year, month, tax_type, amount_due, filed_date, status)

-- ค่าลดหย่อน (บุคคลธรรมดา)
personal_deductions (id, business_id, year, deduction_type, amount)
```

---

## Tech Stack

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | React + TypeScript + Tailwind CSS |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL |
| Cache / Queue | Redis |
| Auth | JWT + bcrypt |
| PDF Export | Puppeteer / PDFKit |
| Excel Export | ExcelJS |
| Email Alerts | Nodemailer / SendGrid |
| Deployment | Docker + Docker Compose |

---

## โครงสร้างโปรเจกต์ (Project Structure)

```
sme-tax-system/
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Income.tsx
│   │   │   ├── Expense.tsx
│   │   │   ├── VAT.tsx
│   │   │   ├── CorporateTax.tsx
│   │   │   ├── WithholdingTax.tsx
│   │   │   ├── PersonalTax.tsx
│   │   │   └── Reports.tsx
│   │   ├── components/
│   │   └── utils/
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── income.ts
│   │   │   ├── expense.ts
│   │   │   └── tax.ts
│   │   ├── services/
│   │   │   ├── vatCalculator.ts
│   │   │   ├── corporateTaxCalculator.ts
│   │   │   ├── withholdingTaxCalculator.ts
│   │   │   └── personalTaxCalculator.ts
│   │   ├── models/
│   │   └── middleware/
│   └── package.json
│
├── docker-compose.yml
└── README.md
```

---

## API Endpoints หลัก

```
POST   /api/auth/register          ลงทะเบียนธุรกิจใหม่
POST   /api/auth/login             เข้าสู่ระบบ

GET    /api/income                 รายการรายรับ
POST   /api/income                 เพิ่มรายรับ

GET    /api/expense                รายการรายจ่าย
POST   /api/expense                เพิ่มรายจ่าย

GET    /api/tax/vat/:year/:month   คำนวณ VAT รายเดือน
GET    /api/tax/corporate/:year    คำนวณภาษีนิติบุคคลรายปี
GET    /api/tax/withholding/:year/:month  คำนวณภาษีหัก ณ ที่จ่าย
GET    /api/tax/personal/:year     คำนวณภาษีเงินได้บุคคลธรรมดา

GET    /api/reports/summary/:year  รายงานสรุปภาษีรายปี
GET    /api/reports/export/pdf     ส่งออกรายงาน PDF
GET    /api/reports/export/excel   ส่งออกรายงาน Excel

GET    /api/calendar               ปฏิทินกำหนดยื่นภาษี
```

---

## แผนการพัฒนา (Development Roadmap)

### Phase 1 — Foundation (สัปดาห์ 1−3)
- [ ] ออกแบบ Database Schema และ ERD
- [ ] ตั้งค่า Project Structure (React + Node.js + PostgreSQL + Docker)
- [ ] ระบบ Authentication (Register / Login / JWT)
- [ ] CRUD รายรับและรายจ่ายพื้นฐาน

### Phase 2 — Tax Engine (สัปดาห์ 4−6)
- [ ] คำนวณ VAT รายเดือน (ภาษีขาย − ภาษีซื้อ)
- [ ] คำนวณภาษีเงินได้นิติบุคคล (อัตราขั้นบันได SME)
- [ ] คำนวณภาษีหัก ณ ที่จ่าย (ภ.ง.ด.1 / 3 / 53)
- [ ] คำนวณภาษีเงินได้บุคคลธรรมดา + ค่าลดหย่อน

### Phase 3 — Dashboard & Reports (สัปดาห์ 7−9)
- [ ] แดชบอร์ดภาพรวมภาษีและกราฟ
- [ ] ปฏิทินภาษีและระบบแจ้งเตือนทางอีเมล
- [ ] ส่งออกรายงาน PDF และ Excel
- [ ] นำเข้าข้อมูลจาก CSV / Excel

### Phase 4 — Polish & Deploy (สัปดาห์ 10−12)
- [ ] UI/UX ปรับปรุงและ Responsive Design
- [ ] Unit Tests และ Integration Tests
- [ ] Security Review (OWASP Top 10)
- [ ] Deploy บน Cloud (AWS / GCP / Azure)
- [ ] เอกสารคู่มือผู้ใช้

---

## ข้อกำหนดกฎหมายและอัตราภาษีปี 2568

- VAT: **7%** (ลดชั่วคราวจาก 10%)
- ภาษีนิติบุคคล SME: **0% / 15% / 20%** (ขึ้นอยู่กับกำไรสุทธิ)
- ภาษีเงินได้บุคคลธรรมดา: **0%−35%** (อัตราก้าวหน้า 8 ขั้น)
- ภาษีหัก ณ ที่จ่าย: **1%−15%** (ขึ้นอยู่กับประเภทรายการ)
- เงื่อนไข SME: ทุนจดทะเบียนชำระแล้วไม่เกิน 5 ล้านบาท และรายได้ไม่เกิน 30 ล้านบาทต่อปี

---

## ความปลอดภัย (Security)

- เข้ารหัสรหัสผ่านด้วย bcrypt (salt rounds ≥ 12)
- HTTPS บังคับทุก endpoint
- JWT expiration + Refresh Token Rotation
- Rate Limiting เพื่อป้องกัน brute force
- Input validation และ SQL parameterized queries
- RBAC (Role-Based Access Control): Owner / Accountant / Viewer

---

## การติดตั้ง (Getting Started)

```bash
# Clone repository
git clone https://github.com/your-org/sme-tax-system.git
cd sme-tax-system

# รัน Docker Compose
docker-compose up -d

# ติดตั้ง dependencies
cd backend && npm install
cd ../frontend && npm install

# รัน migrations
cd backend && npm run migrate

# รันระบบ
npm run dev        # backend: http://localhost:3000
cd ../frontend && npm run dev  # frontend: http://localhost:5173
```

---

## ผู้พัฒนา

โปรเจกต์นี้พัฒนาสำหรับวิชา CE511 — เพื่อช่วยให้ผู้ประกอบการ SME ไทยจัดการภาระภาษีได้อย่างถูกต้อง สะดวก และประหยัดเวลา

---

*อัปเดตล่าสุด: พฤษภาคม 2568*

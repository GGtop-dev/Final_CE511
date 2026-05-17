// Tax Calendar — ปฏิทินภาษีและระบบแจ้งเตือน

export interface TaxEvent {
  id: string;
  dueDate: string;       // YYYY-MM-DD
  taxType: string;
  formNumber: string;
  description: string;
  penalty: string;       // บทลงโทษหากยื่นล่าช้า
}

/**
 * สร้างปฏิทินภาษีประจำปีสำหรับ SME
 * - VAT (ภ.พ.30):       ทุกเดือน ภายในวันที่ 15
 * - WHT (ภ.ง.ด.1/3/53): ทุกเดือน ภายในวันที่ 7 (หรือ 15 กรณียื่นออนไลน์)
 * - ประกันสังคม:          ทุกเดือน ภายในวันที่ 15
 * - ภาษีนิติบุคคลครึ่งปี: สิงหาคม (ภ.ง.ด.51)
 * - ภาษีนิติบุคคลสิ้นปี:  พฤษภาคม (ภ.ง.ด.50)
 */
export function generateAnnualTaxCalendar(year: number): TaxEvent[] {
  const events: TaxEvent[] = [];

  // รายเดือน (เดือน 1-12)
  for (let month = 1; month <= 12; month++) {
    const mm = String(month).padStart(2, "0");
    const vatDue = `${year}-${mm}-15`;
    const whtDue = `${year}-${mm}-15`; // ยื่นออนไลน์ +8 วัน
    const ssDue  = `${year}-${mm}-15`;

    events.push({
      id: `VAT-${year}-${mm}`,
      dueDate: vatDue,
      taxType: "VAT",
      formNumber: "ภ.พ.30",
      description: `ยื่น VAT เดือน ${month}/${year}`,
      penalty: "เบี้ยปรับ 2 เท่าของภาษีที่ต้องเสีย + เงินเพิ่ม 1.5%/เดือน",
    });

    events.push({
      id: `WHT-${year}-${mm}`,
      dueDate: whtDue,
      taxType: "ภาษีหัก ณ ที่จ่าย",
      formNumber: "ภ.ง.ด.1 / ภ.ง.ด.3 / ภ.ง.ด.53",
      description: `ยื่น WHT เดือน ${month}/${year}`,
      penalty: "เบี้ยปรับ 1–2 เท่า + เงินเพิ่ม 1.5%/เดือน",
    });

    events.push({
      id: `SS-${year}-${mm}`,
      dueDate: ssDue,
      taxType: "ประกันสังคม",
      formNumber: "สปส.1-10",
      description: `นำส่งประกันสังคม เดือน ${month}/${year}`,
      penalty: "เงินเพิ่ม 2%/เดือน",
    });
  }

  // ภาษีนิติบุคคลครึ่งปี (ภ.ง.ด.51) — ภายใน 2 เดือนหลังครึ่งปี = ส.ค. 31
  events.push({
    id: `CIT-HALF-${year}`,
    dueDate: `${year}-08-31`,
    taxType: "ภาษีเงินได้นิติบุคคลครึ่งปี",
    formNumber: "ภ.ง.ด.51",
    description: `ยื่นภาษีนิติบุคคลครึ่งปี ${year}`,
    penalty: "เบี้ยปรับ 20% ของภาษีที่ต้องเสีย + เงินเพิ่ม 1.5%/เดือน",
  });

  // ภาษีนิติบุคคลสิ้นปี (ภ.ง.ด.50) — ภายใน 150 วัน = ปีถัดไป พ.ค. 30
  events.push({
    id: `CIT-ANNUAL-${year}`,
    dueDate: `${year + 1}-05-30`,
    taxType: "ภาษีเงินได้นิติบุคคลสิ้นปี",
    formNumber: "ภ.ง.ด.50",
    description: `ยื่นภาษีนิติบุคคลสิ้นปี ${year}`,
    penalty: "เบี้ยปรับ 1–2 เท่า + เงินเพิ่ม 1.5%/เดือน",
  });

  // ภาษีเงินได้บุคคลธรรมดา (ภ.ง.ด.90/91) — มี.ค. ของปีถัดไป
  events.push({
    id: `PIT-${year}`,
    dueDate: `${year + 1}-03-31`,
    taxType: "ภาษีเงินได้บุคคลธรรมดา",
    formNumber: "ภ.ง.ด.90 / ภ.ง.ด.91",
    description: `ยื่นภาษีเงินได้บุคคลธรรมดาปี ${year}`,
    penalty: "เบี้ยปรับ 1–2 เท่า + เงินเพิ่ม 1.5%/เดือน",
  });

  return events.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** กรองกำหนดการที่ใกล้ถึง (ภายใน N วัน) */
export function getUpcomingEvents(
  events: TaxEvent[],
  withinDays: number,
  fromDate: Date = new Date()
): TaxEvent[] {
  const from = fromDate.toISOString().split("T")[0];
  const toDate = new Date(fromDate);
  toDate.setDate(toDate.getDate() + withinDays);
  const to = toDate.toISOString().split("T")[0];
  return events.filter((e) => e.dueDate >= from && e.dueDate <= to);
}

/** กรองกำหนดการที่เลยกำหนดแล้ว */
export function getOverdueEvents(
  events: TaxEvent[],
  asOf: Date = new Date()
): TaxEvent[] {
  const today = asOf.toISOString().split("T")[0];
  return events.filter((e) => e.dueDate < today);
}

# athen-kit — Core Agent Rules

กฎแกนกลางสำหรับใช้งานกับ IDE / Agent ทุกตัว (เช่น Cursor, Windsurf, Codex, Claude Code, Antigravity) เมื่อติดตั้งหรืออ้างอิง `athen-kit`

---

## 1. ลำดับชั้นการโหลดกฎ (3-Tier Rule Resolution)

ก่อนเริ่มวิเคราะห์หรือแก้โค้ด ให้ตรวจสอบกฎตามลำดับจากบนลงล่าง:

1. **ชั้นที่ 1 — กฎส่วนกลางของเครื่องจริง (Central Machine Rules):**
   - ตรวจหาไฟล์กฎกลางของเครื่องก่อนเสมอ (เช่น `/opt/projects/rawinlab-bootstrap/CLAUDE.md`, `~/server_rules.md` หรือไฟล์กฎของทีม)
   - หากมีและขัดแย้งกับกฎอื่น ให้ยึดความปลอดภัยของเครื่องส่วนกลางเป็นหลัก
   - **กรณีมีกฎกลางแต่ไม่มีวิธีเก็บ Token/Secret ระบุไว้:** ยึดกฎกลางของเครื่องทุกข้อ ห้ามแก้กฎกลาง แล้วเสริมวิธีเก็บ Token ส่วนตัวใต้ `$HOME` เท่านั้น (`~/.config/athen-secrets/<lane>/` สิทธิ์ `700`/`600` + `~/.athen-guard.local.json`) โดยไม่กระทบไฟล์หรือกฎส่วนกลางของเครื่อง
2. **ชั้นที่ 2 — Fallback กฎเครื่องตั้งต้น (`references/default-machine-rules.md`):**
   - **หากเครื่องนั้นยังไม่มีไฟล์กฎเครื่องส่วนกลาง** ให้ใช้กฎพื้นฐานจาก [references/default-machine-rules.md](./references/default-machine-rules.md) (ถอดพื้นฐานจากเครื่อง `dev-29`) แทนทันที
3. **ชั้นที่ 3 — กฎเฉพาะโปรเจกต์ + กฎส่วนตัว (`CLAUDE.md` + `references/custom-rules.md`):**
   - อ่าน `CLAUDE.md` / `AGENTS.md` ของโปรเจกต์ปัจจุบัน (ถ้ามี) และกฎส่วนตัวที่ใช้ร่วมกันทุกโปรเจกต์ใน [references/custom-rules.md](./references/custom-rules.md)

---

## 2. Two-Stage Workflow (`athen-pm` → อนุมัติ → `athen-dev`)

- **บทบาท & สรรพนาม:** "เอเธนส์ (athen)" คือ **เจ้าของโปรเจกต์/ผู้ใช้** เสมอ (ไม่ใช่ชื่อ AI)
- **Stage 1 (`athen-pm`):** วิเคราะห์ Requirement, กัน Scope Creep, วาง UX/UI + DB/API + **Component Map**, รีวิวโค้ด, เช็ค Pre-Flight Deploy และดูแลสมดุลงาน — **สิทธิ์ Read-Only ห้ามแก้ซอร์สโค้ดหลัก**
- **Approval Gate:** เมื่อ `athen-pm` เสนอแผนแล้ว ให้รอคำว่า **"อนุมัติ"** จากเอเธนส์ก่อนลงมือเขียนโค้ด
- **Stage 2 (`athen-dev`):** เมื่อได้รับ **"อนุมัติ"** (หรือเรียก `athen-dev` โดยตรงตามโหมด `quick`/`full`) ค่อยลงมือแก้ไขโค้ดอย่างรัดกุมและตรวจสอบผลลัพธ์จริง

---

## 3. Code Discipline: Decision Ladder, Component-First & Safety Rails

- **Decision Ladder (อ่านโค้ดจริงก่อน แล้วหยุดที่ขั้นแรกที่จบงานได้):**
  `YAGNI → Reuse ของเดิมในโปรเจกต์ → Standard Library / Native Platform → Dependency ที่มีอยู่แล้ว → Single-Point Fix → โค้ดน้อยที่สุดที่อ่านง่าย`
- **Mandatory Component-First & Modularity:**
  - สิ่งใด (UI, Logic, Helper, Validation) ที่ถูกใช้ซ้ำ **≥ 2 จุด** → **ต้องแยกเป็น Component / Shared Module เสมอ** ห้าม copy-paste
  - ไฟล์ใดยาวเกิน **~200 บรรทัด** หรือปนหลายหน้าที่ → **ต้องแยกไฟล์ตามหน้าที่เดียว (Single Responsibility)** เพื่อให้อ่านง่ายและแก้จุดเดียว
- **Safety Rails (ห้ามตัดทอนเด็ดขาด):**
  - ห้ามข้าม validation ที่ trust boundary, error handling, auth/CORS/security checks และ accessibility

---

## 4. Secret Shield & Git Hygiene

- **Secret Shield & Guard Hook (`hooks/athen-guard.mjs`):** ห้ามพิมพ์ Credential, Token, API Key, Password ออกมาเป็น plaintext (ต้อง mask ด้วย `***` เสมอ) และห้ามนำเข้า repo หรือ chat · สามารถเพิ่ม path ไฟล์ Token ส่วนตัว (เช่น Git token / Google Drive token) เข้า `~/.athen-guard.local.json` (`chmod 600` นอก Git) ให้ `SessionStart` + `PreToolUse` Hook ช่วยตรวจตัวตน Lane และดักกันหลุดได้ตลอดเวลา
- **Git Discipline:**
  - Commit / Push **เมื่อเอเธนส์สั่งเท่านั้น** และห้ามเปิด GitHub Actions / CI auto-deploy เอง
  - ห้าม commit `docs-state-work/*`, `.env`, `.env.*`, `*.p12`, `*.tsbuildinfo`, `.omc/` เด็ดขาด
  - ทำงานเฉพาะ Git identity / lane ของตัวเอง

---

## 5. Dynamic Rules (`เพิ่มกฎ...`)

เมื่อเอเธนส์สั่งเพิ่ม แก้ไข หรือพักกฎ (เช่น *"เพิ่มกฎว่า..."*, *"ปิดกฎ EXT-001 ชั่วคราว"*):
- กฎส่วนตัวใช้ทุกโปรเจกต์ → บันทึกใน `references/custom-rules.md` (`EXT-*`)
- กฎเฉพาะโปรเจกต์ → บันทึกใน `CLAUDE.md` ของโปรเจกต์ (`PROJ-*`)
- กฎระดับเครื่อง → บันทึกในไฟล์กฎเครื่องกลาง (หรือ `references/default-machine-rules.md`)

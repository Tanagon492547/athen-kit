<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/logo-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="./assets/logo.png">
    <img alt="athen-kit logo" src="./assets/logo.png" width="220">
  </picture>
</p>

<h1 align="center">athen-kit</h1>

<p align="center">
  ชุด Skills, กฎเครื่องตั้งต้น และเทมเพลตการทำงานส่วนตัวของ <strong>เอเธนส์ (athen)</strong> สำหรับ AI Coding Agents<br>
  วางแผนรอบคอบด้วย <code>athen-pm</code> → รอ <strong>"อนุมัติ"</strong> → ลงมือเขียนโค้ดน้อยที่สุดและแยก Component อย่างมีวินัยด้วย <code>athen-dev</code>
</p>

---

## ภาพรวม Workflow (`athen-pm` → อนุมัติ → `athen-dev`)

```text
  [1] /athen-pm (Read-Only)
      ├── โหลดกฎ 3 ชั้น (กฎเครื่อง → fallback dev-29 → CLAUDE.md + custom-rules)
      ├── เก็บ Requirement, กัน Scope Creep, ประเมิน Timeline/DB Impact
      ├── ออกแบบ UX/UI, DB/API และวาง Component Map (ใช้ซ้ำ >= 2 -> แยก Component)
      └── สรุป Next Steps <= 3 ข้อ + จุดรออนุมัติ
                 │
                 ▼  เอเธนส์ตอบ "อนุมัติ"
  [2] /athen-dev (Minimal Execution)
      ├── ไล่ Decision Ladder (YAGNI -> Reuse -> Stdlib -> Native -> 1-Point Fix)
      ├── บังคับ Extract on Reuse (>= 2 จุด -> Component) & Split ไฟล์เกิน ~200 บรรทัด
      ├── คง Safety Rails & Secret Shield (mask *** ห้ามหลุดเข้า Git/แชท)
      └── เช็ก CPU/RAM/Disk ในงานหนัก + อัปเดต PROJECT-STATE.md
```

---

## จุดเด่นหลัก

1. **Two-Stage Human-in-the-Loop (`athen-pm` → `athen-dev`):** แยกบทบาทฝั่งคิด/วางแผนแบบ Read-Only ออกจากฝั่งแก้โค้ด และแก้ปัญหา Double-Gating (ถ้า `athen-pm` ผ่าน `"อนุมัติ"` แล้ว `athen-dev` ลงมือต่อทันที ส่วนถ้าเรียก `athen-dev` ตรงเลือกได้ทั้งโหมด `full` 5 มิติ และโหมด `quick` สำหรับงานเล็ก 1 ไฟล์)
2. **บังคับทำ Component & Modularity ทั้ง 2 ฝั่ง:**
   - ใช้ซ้ำตั้งแต่ **2 จุดขึ้นไป** → บังคับออกแบบและแยกเป็น Shared Component / Module เสมอ
   - ไฟล์ใดยาวเกิน **~200 บรรทัด** → แยกตามหน้าที่เดียว (Single Responsibility) อ่านง่าย แก้ง่าย
3. **กฎเครื่องตั้งต้น Fallback (พื้นฐาน `dev-29`):**
   - ถ้าเครื่องใหม่ยังไม่มีไฟล์กฎส่วนกลาง (เช่น `/opt/projects/rawinlab-bootstrap/CLAUDE.md` หรือ `~/server_rules.md`) ระบบจะโหลด [references/default-machine-rules.md](./references/default-machine-rules.md) มาบังคับใช้ให้อัตโนมัติ (RAM 16GB budget, No prod DB, Secret owner-only, Git/Lane safety, Cross-platform resource check)
4. **เพิ่มกฎตามสถานการณ์ได้เรื่อยๆ (3-Scope Dynamic Rules):**
   - สั่งในแชทได้เลย เช่น *"เพิ่มกฎว่า..."* หรือ *"ปิดกฎ EXT-001 ชั่วคราว"*
   - กฎส่วนตัวใช้ทุกโปรเจกต์ (`EXT-*`) เก็บไว้ที่ [references/custom-rules.md](./references/custom-rules.md) อ่านร่วมกันทั้ง `athen-pm` และ `athen-dev`
   - กฎเฉพาะโปรเจกต์ (`PROJ-*`) เก็บใน `CLAUDE.md` ของโปรเจกต์นั้นๆ ไม่ตีกันข้ามโปรเจกต์

---

## การติดตั้ง (Installation)

### 1. Clone แล้วรันสคริปต์ติดตั้ง (แนะนำ — รองรับ `git pull` อัปเดตอัตโนมัติ)

#### Linux / macOS / Shared VM (`dev-29`)
```bash
git clone https://github.com/Tanagon492547/athen-kit.git ~/athen-kit
cd ~/athen-kit

# ติดตั้งลง ~/.claude/skills (และ ~/.gemini/config/skills อัตโนมัติถ้ามี)
./scripts/install.sh

# กรณีใช้ path เฉพาะ (เช่น ~/.claude-acct/glm/skills) + ตั้งกฎเครื่อง ~/server_rules.md หากยังไม่มี
./scripts/install.sh --claude-dir ~/.claude-acct/glm/skills --with-agy --init-machine-rules
```

#### Windows (PowerShell)
```powershell
git clone https://github.com/Tanagon492547/athen-kit.git "$HOME\athen-kit"
cd "$HOME\athen-kit"

# ติดตั้งด้วย Directory Junction (อัปเดตตาม git pull อัตโนมัติ)
.\scripts\install.ps1

# หรือระบุรวม Antigravity + ตั้งไฟล์กฎเครื่องเริ่มต้นด้วย
.\scripts\install.ps1 -WithAgy -InitMachineRules
```

### 2. ติดตั้งผ่าน Claude Code Plugin Marketplace
```text
/plugin marketplace add Tanagon492547/athen-kit
/plugin install athen-kit@athen-kit
```

### 3. ใช้งานกับ Antigravity (`agy`)
- **ผ่าน `skills.json`:** คัดลอก [templates/agy-skills.json.template](./templates/agy-skills.json.template) ไปวางที่ `~/.gemini/config/skills.json` (หรือ `.agents/skills.json` ในโปรเจกต์) แล้วชี้ `"path"` ไปยังโฟลเดอร์ `skills/` ของ `athen-kit`
- **ผ่านไฟล์ใน Repo:** Repo นี้มี [plugin.json](./plugin.json) (Antigravity native) และ [.claude-plugin/plugin.json](./.claude-plugin/plugin.json) พร้อมใช้งาน

### 4. ติดตั้งเฉพาะ Skill ผ่าน `npx skills`
```bash
npx skills add Tanagon492547/athen-kit
```

### 5. เริ่มโปรเจกต์ใหม่จาก Templates
คัดลอกไฟล์ใน [templates/](./templates/) เข้าโปรเจกต์ใหม่ได้ทันที:
- `templates/CLAUDE.md.template` → `CLAUDE.md` (ปรับค่า `<PROJECT_NAME>`, branch, runtime ops)
- `templates/AGENTS.md` → `AGENTS.md` (`@[CLAUDE.md](CLAUDE.md)`)
- `templates/PROJECT-STATE.md.template` → `docs-state-work/PROJECT-STATE.md` (อย่าลืมใส่ `docs-state-work/` ใน `.gitignore` ของโปรเจกต์)

---

## ตัวอย่างการใช้งานประจำวัน

- **เริ่มวิเคราะห์ / ออกแบบ / วาง Component Map / รีวิว:**
  `/athen-pm ช่วยวิเคราะห์ฟีเจอร์ ... และวาง Component Map ให้หน่อย`
- **อนุมัติให้ลงมือแก้โค้ดต่อจากแผน:**
  `อนุมัติ` *(ระบบจะส่งต่อให้ `athen-dev` ทำงานตามแผนทันทีโดยไม่ถามซ้ำ)*
- **เรียกฝั่ง Dev ตรง (งานใหญ่/เสี่ยง — รายงาน 5 มิติก่อนแก้):**
  `/athen-dev เพิ่ม endpoint ...`
- **เรียกฝั่ง Dev ตรง (งานเล็กจุดเดียว):**
  `/athen-dev quick แก้ typo และ validation ในไฟล์ ...`
- **เพิ่ม/ปรับกฎระหว่างทำงาน:**
  `เพิ่มกฎส่วนตัว: ก่อนแก้ migration ต้องสรุปแผน rollback ทุกครั้ง` หรือ `ปิดกฎ EXT-001 ชั่วคราว`

---

## Credits & Inspiration (ให้เครดิตต้นแบบและเปรียบเทียบ)

`athen-kit` ได้รับแรงบันดาลใจและต่อยอดแนวคิดหลักด้าน **Code Minimalism** และ **Multi-Agent Repo Packaging** มาจากโปรเจกต์โอเพ่นซอร์ส:

- **[DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail)** — *"Makes your AI agent think like the laziest senior dev in the room. The best code is the code you never wrote."*

### สิ่งที่เรานำมาต่อยอดจาก `ponytail`
1. **Decision Ladder + Safety Rails:** นำแนวคิดการบังคับอ่านโค้ดจริงก่อน แล้วไล่ลำดับจาก `YAGNI → Reuse → Stdlib/Native → Installed Dependency → Minimum Code` มาผสานกับหลักการเดิมของเอเธนส์ โดยไม่ยอมให้ลดรูปจนกระทบ validation, error handling และ security
2. **โหมดความเข้มตามขนาดงาน:** ปรับแนวคิดโหมด `lite / full` ของ `ponytail` มาเป็นโหมด `quick / full / handoff` ของ `athen-dev` เพื่อไม่ให้งานเล็กต้องแบกรายงานยาวเกินจำเป็น
3. **โครงสร้าง Repo มาตรฐาน Cross-Agent:** จัดโฟลเดอร์ `skills/<name>/SKILL.md` + `AGENTS.md` + `.claude-plugin/` + `plugin.json` + โลโก้ลายเส้นมินิมอลสองธีม (`assets/logo.png`, `assets/logo-dark.png`) เพื่อโคลนไปใช้งานข้ามเครื่องและข้าม Agent ได้ง่าย

### ข้อดี–ข้อเสีย / สิ่งที่ `athen-kit` เลือกออกแบบต่างออกไป (Trade-offs)

| มิติ | `DietrichGebert/ponytail` | `athen-kit` (สิ่งที่เราเลือกทำ) |
| :--- | :--- | :--- |
| **Runtime Hooks & Telemetry** | มี runtime hooks inject กฎทุก turn, npm package และ local telemetry daemon (`~/.config/ponytail/band/`) เก็บสถิติ token/LOC | **ตัดออกทั้งหมด** เหลือเป็น Pure Markdown + สคริปต์ติดตั้งเบาๆ |
| **ข้อดีของทางเลือกเรา** | — | ไม่มี dependency, ไม่มี Node runtime hook คอยรบกวนหรือพังข้าม OS, โคลนและแก้ไขอ่านเข้าใจได้ในไม่กี่นาที |
| **ข้อเสียที่ยอมรับได้** | มี scoreboard/audit log อัตโนมัติและบังคับฉีดกฎทุก turn ด้วย hook | ไม่มีตัวนับสถิติ token/LOC อัตโนมัติ และอาศัยการเรียก skill + `CLAUDE.md`/`AGENTS.md` แทน runtime hook |
| **ขอบเขตที่เพิ่มเข้ามาเฉพาะตัว** | โฟกัสเฉพาะการลดโค้ด/over-engineering ระหว่างเขียนโค้ด | เพิ่ม **2-Stage Workflow (`athen-pm` → อนุมัติ → `athen-dev`)**, **บังคับทำ Component (ใช้ซ้ำ ≥ 2, แยกไฟล์ > ~200 บรรทัด)**, **กฎเครื่อง Fallback (`dev-29`)**, **Secret Shield**, **Project State + Drive Sync**, **Anti-Burnout (`EXT-001`)** และ **Dynamic Rule Registry** |

---

## โครงสร้างไฟล์ใน Repository

```text
athen-kit/
├── assets/
│   ├── logo.png                       # โลโก้ลายเส้นมินิมอลจาก athen.png (Light mode)
│   └── logo-dark.png                  # โลโก้ลายเส้นมินิมอลจาก athen.png (Dark mode)
├── .claude-plugin/
│   ├── plugin.json                    # Claude Code / Codex plugin manifest
│   └── marketplace.json               # Self-hosted marketplace registry
├── skills/
│   ├── athen-pm/SKILL.md              # PM & Solution Architect (Read-Only + Component Map)
│   └── athen-dev/SKILL.md             # Dev Companion (Decision Ladder + Component-First + Quick/Full)
├── references/
│   ├── default-machine-rules.md       # กฎเครื่องตั้งต้น Fallback (พื้นฐานจาก dev-29)
│   └── custom-rules.md                # ทะเบียนกฎเพิ่มเติมส่วนตัว (EXT-001, EXT-002, ...)
├── templates/
│   ├── CLAUDE.md.template             # ต้นแบบกฎระดับโปรเจกต์
│   ├── AGENTS.md                      # @[CLAUDE.md](CLAUDE.md)
│   ├── PROJECT-STATE.md.template      # ต้นแบบเอกสารสถานะงาน
│   └── agy-skills.json.template       # ตัวอย่าง config สำหรับ Antigravity
├── scripts/
│   ├── install.sh                     # สคริปต์ติดตั้ง Linux / macOS / Shared VM
│   └── install.ps1                    # สคริปต์ติดตั้ง Windows PowerShell
├── AGENTS.md                          # กฎแกนกลางสำหรับ IDE / Agent ทั่วไป
├── plugin.json                        # Antigravity native plugin manifest
├── LICENSE                            # MIT License
├── .gitignore
└── README.md
```

---

## License

เผยแพร่ภายใต้ **[MIT License](./LICENSE)** — Copyright (c) 2026 **Tanagon492547 (athen)**

> หมายเหตุ: สัญญาอนุญาต MIT ครอบคลุม Skills, Rules, Templates และ Scripts ในโปรเจกต์นี้ ส่วนภาพตัวละครโลโก้ใน `assets/` สงวนไว้เป็นตัวตนของโปรเจกต์ `athen-kit`


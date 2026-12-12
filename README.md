<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/logo-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="./assets/logo.png">
    <img alt="athen-kit logo" src="./assets/logo.png" width="220">
  </picture>
</p>

<h1 align="center">athen-kit</h1>

<p align="center">
  ชุด Skills, Safety Hook, กฎเครื่องตั้งต้น และเทมเพลตการทำงานส่วนตัวของ <strong>เอเธนส์ (athen)</strong> สำหรับ AI Coding Agents<br>
  วางแผนรอบคอบด้วย <code>athen-pm</code> → รอ <strong>"อนุมัติ"</strong> → ลงมือเขียนโค้ดน้อยที่สุดและแยก Component อย่างมีวินัยด้วย <code>athen-dev</code>
</p>

---

## เหมาะกับงานแบบไหน? (Target Use Case)

> **`athen-kit` ถูกออกแบบมาโดยเน้นการทำงานร่วมกับคนอื่นในโปรเจกต์เดียวกัน และ/หรือ การใช้คอมพิวเตอร์/เซิร์ฟเวอร์พัฒนาร่วมกัน (Shared Machine & Multi-Lane Collaboration)**

โดยเฉพาะสภาพแวดล้อมที่มีหลาย Lane / หลายคนทำงานบนเครื่องหรือโปรเจกต์เดียวกัน (เช่น Shared Dev VM, ทีมฝึกงาน/ทีมพัฒนาที่ใช้เครื่องร่วมกัน):
- **ระบุตัวคนเขียนชัดเจนตั้งแต่ต้น Session:** รู้ทันทีว่าใคร (`Lane` / `Author`) กำลังทำงาน เพื่อตามรอยได้ถูกคนและป้องกันการ commit/push ผิดตัวตนข้าม lane
- **แยกและปกป้อง Token ส่วนตัวของแต่ละ Lane:** ป้องกัน Git token / Google Drive token / `.env` ส่วนตัวไม่ให้ lane อื่นเข้าถึงผ่าน AI, ไม่ให้หลุดขึ้น Git และเก็บในพื้นที่ส่วนตัว `$HOME` โดยไม่รบกวนกฎกลางของทีม
- **ประหยัดทรัพยากรบนเครื่องร่วม:** คุมงบ CPU/RAM/Disk (baseline Shared VM 16 GB), จำกัด concurrency และเตือนเมื่อเครื่องโหลดหนักเกิน 85%
- **โค้ดอ่านและส่งต่อง่าย:** บังคับแยก Component เมื่อใช้ซ้ำ ≥ 2 จุด และแยกไฟล์เมื่อเกิน ~200 บรรทัด เพื่อให้คนอื่นในทีมเข้ามาอ่านและแก้ต่อได้ทันที

*(สามารถนำไปใช้บนเครื่องส่วนตัวคนเดียวได้เช่นกัน เพียงตั้ง `"ownerLane": "personal"` ใน `~/.athen-guard.local.json`)*

---

## ภาพรวม Workflow (`athen-pm` → อนุมัติ → `athen-dev`)

```text
  [0] SessionStart Hook (hooks/athen-guard.mjs)
      ├── ตรวจกฎกลางของเครื่อง vs Fallback (dev-29) + นโยบายเก็บ Token แบบ Additive
      └── ถาม/ยืนยันตัวตนผู้เขียน (Lane / Author / Git Identity) + แนะนำการตั้ง Token ใน Lane

  [1] /athen-pm (Read-Only)
      ├── เก็บ Requirement, กัน Scope Creep, ประเมิน Timeline/DB Impact
      ├── ออกแบบ UX/UI, DB/API และวาง Component Map (ใช้ซ้ำ >= 2 -> แยก Component)
      └── สรุป Next Steps <= 3 ข้อ + จุดรออนุมัติ
                 │
                 ▼  เอเธนส์ตอบ "อนุมัติ"
  [2] /athen-dev (Minimal Execution + PreToolUse Guard Hook)
      ├── ไล่ Decision Ladder (YAGNI -> Reuse -> Stdlib -> Native -> 1-Point Fix)
      ├── บังคับ Extract on Reuse (>= 2 จุด -> Component) & Split ไฟล์เกิน ~200 บรรทัด
      ├── PreToolUse Hook ดักจริง: Token/Secret Scanner, Protected Paths, ไฟล์ต้องห้าม, Lane/CI Guard
      └── เช็ก CPU/RAM/Disk ในงานหนัก + อัปเดต PROJECT-STATE.md
```

---

## จุดเด่นหลัก

1. **Two-Stage Human-in-the-Loop (`athen-pm` → `athen-dev`):** แยกบทบาทฝั่งคิด/วางแผนแบบ Read-Only ออกจากฝั่งแก้โค้ด และแก้ปัญหา Double-Gating (ถ้า `athen-pm` ผ่าน `"อนุมัติ"` แล้ว `athen-dev` ลงมือต่อทันที ส่วนถ้าเรียก `athen-dev` ตรงเลือกได้ทั้งโหมด `full` 5 มิติ และโหมด `quick` สำหรับงานเล็ก 1 ไฟล์)
2. **บังคับทำ Component & Modularity ทั้ง 2 ฝั่ง:**
   - ใช้ซ้ำตั้งแต่ **2 จุดขึ้นไป** → บังคับออกแบบและแยกเป็น Shared Component / Module เสมอ
   - ไฟล์ใดยาวเกิน **~200 บรรทัด** → แยกตามหน้าที่เดียว (Single Responsibility) อ่านง่าย แก้ง่าย
3. **กฎเครื่องตั้งต้น Fallback (`dev-29`) + เสริมวิธีเก็บ Token โดยไม่ทับกฎกลาง:**
   - ทำงานแบบ **เสริมเฉพาะส่วนที่ขาด (Additive / Non-Intrusive)** ตามตารางด้านล่าง
4. **เพิ่มกฎและไฟล์ Token ตามสถานการณ์ได้เรื่อยๆ:**
   - กฎการทำงานส่วนตัว (`EXT-*`) → [references/custom-rules.md](./references/custom-rules.md) อ่านร่วมกันทั้ง `athen-pm` และ `athen-dev`
   - กฎเฉพาะโปรเจกต์ (`PROJ-*`) → `CLAUDE.md` ของโปรเจกต์นั้นๆ
   - รายการ Token/ไฟล์ส่วนตัวที่ให้ Hook คุ้มครอง → `~/.athen-guard.local.json` (`chmod 600` นอก Git)

---

## ระบบ Guard Hook (`SessionStart` + `PreToolUse`) และนโยบายเก็บ Token

`athen-kit` มาพร้อมสคริปต์ Hook ไฟล์เดียวข้าม OS ([hooks/athen-guard.mjs](./hooks/athen-guard.mjs) + [hooks/lib/guard-core.mjs](./hooks/lib/guard-core.mjs) ใช้ Node.js ล้วน ไม่มี dependency) รองรับทั้ง **Antigravity** ([hooks.json](./hooks.json)) และ **Claude Code** ([hooks/hooks.json](./hooks/hooks.json))

### 1. การทำงาน 3 กรณี (Machine Rules vs Token Storage — ไม่กระทบกฎกลาง)

| สภาพแวดล้อมของเครื่อง | กฎเครื่องที่ใช้ | วิธีเก็บ Token & Secret ที่ใช้ | ผลกระทบต่อกฎกลาง |
| :--- | :--- | :--- | :--- |
| **มีกฎกลาง + มีวิธีเก็บ Token อยู่แล้ว** *(เช่น `dev-29`)* | กฎกลางของเครื่อง 100% | **ตามกฎกลางของเครื่อง 100%** (เพิ่ม path ลง `~/.athen-guard.local.json` ให้ Hook ช่วยเฝ้าฝั่ง AI เสริมได้) | ไม่กระทบ ไม่ทับ Hook กลาง |
| **มีกฎกลาง แต่ "ไม่มี" วิธีเก็บ Token ระบุไว้** | กฎกลางของเครื่อง 100% | **เสริมเฉพาะส่วนเก็บ Token ในพื้นที่ `$HOME` เท่านั้น:** `~/.config/athen-secrets/<lane>/` (`700`/`600`) + `~/.athen-guard.local.json` (`600`) | **ไม่แตะโฟลเดอร์กลาง/ไม่แก้กฎกลาง** (ถ้ากฎกลางเพิ่มวิธีเก็บในอนาคต กฎกลางชนะเสมอ) |
| **ยังไม่มีกฎกลางเลย** *(เครื่องใหม่/ส่วนตัว)* | Fallback [references/default-machine-rules.md](./references/default-machine-rules.md) (พื้นฐาน `dev-29`) | ใช้ `~/.config/athen-secrets/<lane>/` + `~/.athen-guard.local.json` + ถามยืนยัน Lane/ผู้เขียนตั้งแต่เปิด Session | ใช้เป็นกฎเริ่มต้นของเครื่อง |

### 2. สิ่งที่ Hook ตรวจและดักให้จริง

- **`SessionStart` (ระบุตัวตนผู้เขียน & Lane ตั้งแต่เปิดแชท):**
  - หากยังไม่ได้ตั้ง `ATHEN_LANE` / `~/.athen-guard.local.json` → ให้ AI ถามสั้นๆ 3 ข้อก่อนเริ่มงาน (Lane/ชื่อผู้เขียน, ยืนยัน Git identity, และตำแหน่งไฟล์ Token ของ Lane นี้)
  - หากตั้งค่าไว้แล้ว → ทักยืนยันตัวตนสั้นๆ 1 บรรทัดต้น session (`🪪 Lane: ... — ใช่คุณไหมครับ?`) เพื่อกันเพื่อนร่วมเครื่องเผลอเขียนทับตัวตนกัน
- **`PreToolUse` (เกราะดักจริงก่อนรันคำสั่งหรืออ่าน/เขียนไฟล์):**
  - **Cross-Lane Protected Paths (`deny`):** ล็อกไฟล์ส่วนตัวใน `protectedPaths` ของ `~/.athen-guard.local.json` ไม่ให้ AI ของ lane อื่นอ่าน/แก้/คัดลอก และบล็อก `cat`/`echo $TOKEN`/`chmod` เปิดสิทธิ์กว้างกว่า `600`/`400`/`700`
  - **Secret Scanner (`deny`):** สแกนหา GitHub PAT (`ghp_`, `github_pat_`), Google/Drive OAuth (`ya29.`, `AIza`, `refresh_token`), Private Key และ `extraSecretPatterns` ทั้งตอนเขียนไฟล์และตอน `git commit` (ไม่พิมพ์ค่า secret ซ้ำในข้อความ error)
  - **Blocked Commit Files (`deny`):** ดักทั้ง `git add` และ `git diff --cached` ก่อน `git commit` (กัน `git add .` พลาด!) ไม่ให้หลุด `docs-state-work/`, `.env` *(ยกเว้น `.env.example`)*, `*.p12`, `tsconfig.build.tsbuildinfo`, `.omc/`
  - **Lane, Force Push & CI Guard (`ask`/`deny`):** บล็อกถ้า `sessionLane != repoLane`, ถามยืนยันก่อน commit/push หากยังไม่ตั้ง lane, และบังคับถามยืนยันก่อน `git push --force` หรือแก้ `.github/workflows/*`

### 3. เพิ่ม Token ใหม่ตามสถานการณ์ (`~/.athen-guard.local.json`)

คัดลอกจาก [templates/athen-guard.local.json.template](./templates/athen-guard.local.json.template) ไปวางที่ `~/.athen-guard.local.json` (นอก Git, สิทธิ์ `chmod 600` บน Linux):

```json
{
  "ownerLane": "intern-athen",
  "author": "Tanagon492547",
  "gitUser": "Tanagon492547",
  "protectedPaths": [
    "~/.config/athen-secrets/intern-athen",
    "~/.config/gdrive/token.json",
    "~/.git-credentials",
    "/opt/projects/.env"
  ],
  "blockedCommitPatterns": ["docs-state-work/"],
  "extraSecretPatterns": []
}
```

- **เพิ่มได้ตลอด:** เมื่อเพิ่ม token ใหม่ (เช่น Git token หรือ Google Drive token) แค่เติม path ลง `protectedPaths` (หรือสั่งในแชท *"เพิ่มไฟล์นี้เข้า guard"*) Hook จะคุ้มครองทันที
- **หมายเหตุด้านความปลอดภัย:** Hook คุ้มครองฝั่ง **AI Agent** ส่วนการป้องกันคนอื่นเปิด Terminal เองโดยตรงบนเครื่องร่วมต้องใช้สิทธิ์ **OS (`chmod 600` / owner-only)** คู่กันเสมอ
- **ปิด Hook ชั่วคราว:** ตั้งตัวแปร `ATHEN_HOOK_DISABLED=1`
- **รันชุดทดสอบ Hook:** `node tests/test-guard.mjs`

---

## การติดตั้ง (Installation)

### 1. Clone แล้วรันสคริปต์ติดตั้ง (แนะนำ — รองรับ `git pull` อัปเดตอัตโนมัติ)

#### Linux / macOS / Shared VM (`dev-29`)
```bash
git clone https://github.com/Tanagon492547/athen-kit.git ~/athen-kit
cd ~/athen-kit

# ติดตั้งลง ~/.claude/skills (และ ~/.gemini/config/skills อัตโนมัติถ้ามี)
./scripts/install.sh

# กรณีใช้ path เฉพาะ + สร้างไฟล์กฎเครื่องเริ่มต้น + สร้าง ~/.athen-guard.local.json (chmod 600)
./scripts/install.sh \
  --claude-dir ~/.claude-acct/glm/skills \
  --with-agy \
  --init-machine-rules \
  --init-guard-config
```

#### Windows (PowerShell)
```powershell
git clone https://github.com/Tanagon492547/athen-kit.git "$HOME\athen-kit"
cd "$HOME\athen-kit"

# ติดตั้งด้วย Directory Junction (อัปเดตตาม git pull อัตโนมัติ)
.\scripts\install.ps1

# หรือระบุรวม Antigravity + กฎเครื่องเริ่มต้น + guard config ส่วนตัว
.\scripts\install.ps1 -WithAgy -InitMachineRules -InitGuardConfig
```

### 2. ติดตั้งผ่าน Claude Code Plugin Marketplace (ได้ทั้ง Skills + Hooks อัตโนมัติ)
```text
/plugin marketplace add Tanagon492547/athen-kit
/plugin install athen-kit@athen-kit
```

### 3. ใช้งานกับ Antigravity (`agy`)
- **ติดตั้งเป็น Plugin (ได้ทั้ง Skills + Hooks):** Repo นี้มี [plugin.json](./plugin.json) + [hooks.json](./hooks.json) พร้อมใช้งานแบบ native plugin และมี [.claude-plugin/plugin.json](./.claude-plugin/plugin.json) + [hooks/hooks.json](./hooks/hooks.json) ด้วย
- **โหลดเฉพาะ Skills ผ่าน `skills.json`:** คัดลอก [templates/agy-skills.json.template](./templates/agy-skills.json.template) ไปวางที่ `~/.gemini/config/skills.json` (หรือ `.agents/skills.json` ในโปรเจกต์) แล้วชี้ `"path"` ไปยังโฟลเดอร์ `skills/`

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
- **เพิ่มกฎหรือไฟล์ Token ระหว่างทำงาน:**
  `เพิ่มกฎส่วนตัว: ก่อนแก้ migration ต้องสรุปแผน rollback ทุกครั้ง` หรือ `เพิ่มไฟล์ ~/.config/gdrive/token.json เข้า guard ของ lane นี้`

---

## Credits & Inspiration (ให้เครดิตต้นแบบและเปรียบเทียบ)

`athen-kit` ได้รับแรงบันดาลใจและต่อยอดแนวคิดหลักด้าน **Code Minimalism** และ **Multi-Agent Repo Packaging** มาจากโปรเจกต์โอเพ่นซอร์ส:

- **[DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail)** — *"Makes your AI agent think like the laziest senior dev in the room. The best code is the code you never wrote."*

### สิ่งที่เรานำมาต่อยอดจาก `ponytail`
1. **Decision Ladder + Safety Rails:** นำแนวคิดการบังคับอ่านโค้ดจริงก่อน แล้วไล่ลำดับจาก `YAGNI → Reuse → Stdlib/Native → Installed Dependency → Minimum Code` มาผสานกับหลักการเดิมของเอเธนส์ โดยไม่ยอมให้ลดรูปจนกระทบ validation, error handling และ security
2. **โหมดความเข้มตามขนาดงาน:** ปรับแนวคิดโหมด `lite / full` ของ `ponytail` มาเป็นโหมด `quick / full / handoff` ของ `athen-dev` เพื่อไม่ให้งานเล็กต้องแบกรายงานยาวเกินจำเป็น
3. **โครงสร้าง Repo มาตรฐาน Cross-Agent:** จัดโฟลเดอร์ `skills/<name>/SKILL.md` + `AGENTS.md` + `.claude-plugin/` + `plugin.json` + `hooks/` + โลโก้ลายเส้นมินิมอลสองธีม (`assets/logo.png`, `assets/logo-dark.png`) เพื่อโคลนไปใช้งานข้ามเครื่องและข้าม Agent ได้ง่าย

### ข้อดี–ข้อเสีย / สิ่งที่ `athen-kit` เลือกออกแบบต่างออกไป (Trade-offs)

| มิติ | `DietrichGebert/ponytail` | `athen-kit` (สิ่งที่เราเลือกทำ) |
| :--- | :--- | :--- |
| **เป้าหมายหลัก** | เน้นลดโค้ดและกัน over-engineering สำหรับงานเขียนโค้ดทั่วไป | เน้น **การทำงานร่วมกับคนอื่นในโปรเจกต์เดียวกัน & ใช้คอมร่วมกัน (Shared VM / Multi-Lane)** ครบทั้ง PM → Approval → Dev |
| **Hooks & Telemetry** | มี runtime hooks ฉีดกฎ coding minimalism + npm package + local telemetry daemon (`~/.config/ponytail/band/`) + benchmarks | ตัด telemetry daemon, npm package และ benchmarks ออก — **คงไว้เฉพาะ Safety Hook เบาๆ (`hooks/athen-guard.mjs` zero-dependency)** สำหรับระบุตัวตน Lane, กันหลุด Token/Secret และกัน commit ไฟล์ต้องห้าม |
| **ข้อดีของทางเลือกเรา** | — | ไม่มี `npm install`, รันได้ทันทีด้วย Node.js ล้วนข้าม Linux/macOS/Windows, เพิ่มไฟล์ Token ที่ต้องคุ้มครองได้เองใน `~/.athen-guard.local.json` และไม่ชนกฎกลางของทีม |
| **ข้อเสียที่ยอมรับได้** | มี scoreboard/audit log สถิติ token & LOC อัตโนมัติ | ไม่มีตัวนับสถิติ token/LOC อัตโนมัติ, ต้องมี `node` บนเครื่องเพื่อรัน Hook และหากติดตั้งเฉพาะไฟล์ skill เดี่ยว (`npx skills add`) จะไม่ได้ติด Hook ไปด้วย |
| **สิ่งที่เพิ่มเป็นเอกลักษณ์** | — | **2-Stage Workflow (`athen-pm` → อนุมัติ → `athen-dev`)**, **บังคับทำ Component (ใช้ซ้ำ ≥ 2, แยกไฟล์ > ~200 บรรทัด)**, **กฎเครื่อง Fallback (`dev-29`) + เสริมวิธีเก็บ Token แบบไม่ทับกฎกลาง**, **Project State + Drive Sync**, **Anti-Burnout (`EXT-001`)** และ **Dynamic Rule Registry** |

---

## โครงสร้างไฟล์ใน Repository

```text
athen-kit/
├── assets/
│   ├── logo.png                               # โลโก้ลายเส้นมินิมอลจาก athen.png (Light mode)
│   └── logo-dark.png                          # โลโก้ลายเส้นมินิมอลจาก athen.png (Dark mode)
├── .claude-plugin/
│   ├── plugin.json                            # Claude Code / Codex plugin manifest
│   └── marketplace.json                       # Self-hosted marketplace registry
├── hooks/
│   ├── hooks.json                             # Claude Code SessionStart + PreToolUse hook config
│   ├── athen-guard.mjs                        # สคริปต์ Hook กลาง (Node.js ล้วน ข้าม OS)
│   └── lib/
│       ├── guard-core.mjs                     # Core helpers (machine detector, secret scanner, path matcher)
│       └── guard-shell.mjs                    # Shell & Git guard rules (protected paths, staged scan, lane check)
├── skills/
│   ├── athen-pm/SKILL.md                      # PM & Solution Architect (Read-Only + Component Map)
│   └── athen-dev/SKILL.md                     # Dev Companion (Decision Ladder + Component-First + Quick/Full)
├── references/
│   ├── default-machine-rules.md               # กฎเครื่องตั้งต้น Fallback (พื้นฐานจาก dev-29 + Additive $HOME Vault)
│   └── custom-rules.md                        # ทะเบียนกฎเพิ่มเติมส่วนตัว (EXT-001, EXT-002, ...)
├── templates/
│   ├── CLAUDE.md.template                     # ต้นแบบกฎระดับโปรเจกต์
│   ├── AGENTS.md                              # @[CLAUDE.md](CLAUDE.md)
│   ├── PROJECT-STATE.md.template              # ต้นแบบเอกสารสถานะงาน
│   ├── agy-skills.json.template               # ตัวอย่าง config สำหรับ Antigravity
│   └── athen-guard.local.json.template        # ต้นแบบไฟล์ตัวตน Lane + รายการ Token ส่วนตัว (นอก Git)
├── scripts/
│   ├── install.sh                             # สคริปต์ติดตั้ง Linux / macOS / Shared VM
│   └── install.ps1                            # สคริปต์ติดตั้ง Windows PowerShell
├── tests/
│   └── test-guard.mjs                         # ชุดทดสอบอัตโนมัติของ Hook (13 เคส ครอบคลุม Antigravity + Claude Code)
├── AGENTS.md                                  # กฎแกนกลางสำหรับ IDE / Agent ทั่วไป
├── hooks.json                                 # Antigravity native plugin hook config
├── plugin.json                                # Antigravity native plugin manifest
├── LICENSE                                    # MIT License
├── .gitignore
└── README.md
```

---

## License

เผยแพร่ภายใต้ **[MIT License](./LICENSE)** — Copyright (c) 2026 **Tanagon492547 (athen)**

> หมายเหตุ: สัญญาอนุญาต MIT ครอบคลุม Skills, Hooks, Rules, Templates และ Scripts ในโปรเจกต์นี้ ส่วนภาพตัวละครโลโก้ใน `assets/` สงวนไว้เป็นตัวตนของโปรเจกต์ `athen-kit`

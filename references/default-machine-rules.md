# Default Machine Rules (Fallback — dev-29 Baseline)

> กฎเครื่องส่วนกลางตั้งต้นของ `athen-kit` ถอดพื้นฐานจากเครื่อง **`dev-29`** (รวมบทเรียนจาก `dev-22` และหน้างานจริง)
> **เงื่อนไขการทำงาน:** ใช้กฎชุดนี้เป็น **Fallback อัตโนมัติ** เมื่อเครื่องที่ทำงานอยู่ **ยังไม่มีไฟล์กฎเครื่องส่วนกลาง** (เช่น `/opt/projects/rawinlab-bootstrap/CLAUDE.md`, `~/server_rules.md` หรือไฟล์กฎกลางของทีม) และสามารถคัดลอกไฟล์นี้ไปตั้งเป็นกฎเครื่องถาวรบนเครื่องใหม่ได้ผ่านสคริปต์ติดตั้ง (`--init-machine-rules` / `-InitMachineRules`)

---

## กฎพื้นฐาน 8 ข้อ (Core Machine Baseline)

1. **Decisions First (ห้ามเดาแทนเจ้าของ):**
   - อย่าออกแบบหรือเขียนโค้ดโดยตั้งสมมติฐานแทนการตัดสินใจที่เอเธนส์ยังไม่ได้เคาะ — ให้ถามหรือสรุปตัวเลือกให้ชัดเจนก่อนเสมอ
2. **Code is the Source of Truth:**
   - ตรวจสอบจากซอร์สโค้ดและไฟล์คอนฟิกจริงเป็นหลัก เอกสารแผน/PRD ใช้ดูเจตนาเท่านั้น ห้ามทึกทักว่าโค้ดตรงกับแผนโดยไม่อ่านไฟล์จริง
3. **No Production Data on Dev Machines:**
   - ห้ามชี้ `.env` ไปยัง Production Database เด็ดขาด — ให้ใช้ Local DB หรือ Seed/Mock Data สำหรับพัฒนาและทดสอบเท่านั้น
4. **Shared Resource & Memory Budget (Baseline: 16 GB Shared VM):**
   - จำกัดการทำงานพร้อมกันไม่ให้กิน RAM เกินงบ (หลีกเลี่ยงการเปิดหลาย heavy sessions ชนกัน และห้ามรัน build monorepo เต็มพร้อม E2E ในคราวเดียว)
   - ใช้ตัวจำกัด concurrency เสมอเมื่อมี (เช่น `pnpm --filter`, `turbo --concurrency=2`, `jest --maxWorkers=50%`) เพื่อกัน `earlyoom` ฆ่า process สำคัญ
   - หลีกเลี่ยงการทิ้ง background process ค้างโดยไม่ตั้งใจ และแจ้งเตือนทันทีเมื่อ CPU / RAM / Disk ของระบบเกิน **85%**
5. **Secret & Permission Hygiene (Strict Owner-Only & Additive `$HOME` Vault):**
   - เก็บ secrets นอก git repo ด้วยสิทธิ์ owner-only (โฟลเดอร์ `chmod 700`, ไฟล์ `chmod 600` และรัน lock script ของเครื่องหากมี) — **ห้าม** `chmod` หรือ `setfacl` เปิดกว้างให้กลุ่ม/คนอื่นอ่านได้
   - **กรณีเครื่องมีกฎกลางอยู่แล้วแต่ "ไม่ได้ระบุวิธีเก็บ Token/Secret":** ให้ยึดกฎกลางของเครื่องทุกข้อ ห้ามแก้กฎกลางหรือแตะโฟลเดอร์กลางของทีม แล้วเสริมวิธีเก็บ Token ส่วนตัวเฉพาะใต้ `$HOME` ของตัวเองที่ **`~/.config/athen-secrets/<lane>/`** (`700`/`600`) พร้อมลงทะเบียน path ใน **`~/.athen-guard.local.json`** (`chmod 600` นอก Git) เพื่อให้ Hook ช่วยเฝ้าฝั่ง AI — และหากกฎกลางเพิ่มวิธีเก็บ Token ในอนาคต ให้ยึดกฎกลางเป็นหลักทันที
   - **ห้าม** แสดง Credential, Token, API Key หรือ Password เป็น plaintext ในคำตอบ (mask ด้วย `***` เสมอ) และห้ามบันทึกลงโค้ดหรือ commit
6. **Git & Lane Safety:**
   - **Commit / Push เมื่อเอเธนส์ขอเท่านั้น** และ **ห้ามเปิดใช้งาน GitHub Actions / CI / Auto-deploy** เองโดยไม่ได้รับคำสั่ง — ให้ตรวจสอบด้วยคำสั่งเช็กในเครื่อง (เช่น lint, typecheck, test) แทน
   - รักษา **Lane / Git Identity Isolation** อย่างเคร่งครัด ห้ามสลับ identity ทำแทน lane อื่น
   - Stage เฉพาะไฟล์โค้ด/migration ที่ตั้งใจ — **ห้าม** commit `docs-state-work/*`, `.env`, `.env.*`, `*.p12`, `tsconfig.build.tsbuildinfo`, `.omc/`
7. **Services on Demand & Clean Runtime Ops:**
   - ติดตั้ง service หนักๆ (เช่น Postgres, Redis, Playwright, Android SDK) เฉพาะตอนจำเป็นผ่านสคริปต์มาตรฐานของเครื่อง (ถ้ามี)
   - ก่อน build/start service ใหม่ ให้ล้าง cache build ที่ค้าง (เช่น `tsconfig.build.tsbuildinfo` หากโปรเจกต์กำหนด) และหยุด process เก่าให้สะอาดก่อนเสมอ
   - ทุกครั้งที่ติดตั้ง tool หรือแก้ config ระดับเครื่อง/infra ให้บันทึกว่า *ทำอะไร ที่ไหน และ revert อย่างไร* (ใน `CHANGELOG.md` ของ infra ถ้ามี)
8. **Working Docs & Cloud Sync Boundary:**
   - เอกสารติดตามสถานะงาน (เช่น `docs-state-work/PROJECT-STATE.md`) ให้เก็บแบบ Local นอก Git แล้ว sync ขึ้น Google Drive ผ่านเครื่องมือของเครื่อง (เช่น `lane-drive.sh`) หากเครื่องนั้นมีติดตั้งไว้

---

## คำสั่งตรวจสอบทรัพยากรเครื่องอ้างอิง (Cross-Platform Resource Check)

ใช้ตรวจสอบก่อน/หลัง **Task หนัก** (Build ใหญ่, Test suite, Migration, Docker, E2E) หรือเมื่อรู้สึกว่าเครื่องเริ่มหน่วง:

### Linux / Shared VM (Bash)
```bash
echo "CPU: $(top -bn1 | awk -F',' '/Cpu\(s\)/ {print $1}' | awk '{print $2}')% | RAM: $(free -m | awk '/Mem:/ {printf "%.1f%% (%d/%dMB)", $3/$2*100, $3, $2}') | Disk: $(df -h . | awk 'NR==2 {print $5}')"
```

### Windows (PowerShell)
```powershell
$os = Get-CimInstance Win32_OperatingSystem
$cpu = (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
$ramUsed = [math]::Round(($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1MB, 1)
$ramTot = [math]::Round($os.TotalVisibleMemorySize / 1MB, 1)
$ramPct = [math]::Round((($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / $os.TotalVisibleMemorySize) * 100, 1)
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
$diskPct = [math]::Round((($disk.Size - $disk.FreeSpace) / $disk.Size) * 100, 1)
"CPU: $cpu% | RAM: $ramPct% ($ramUsed/${ramTot}GB) | Disk(C:): $diskPct%"
```

# 模板契约与一致性硬门 Implementation Plan

**Goal:** 让「用户模板 + 模板字号规范」在现有任务流里真正生效：生成前物化模板契约，生成后按层级机检，未通过则 ppts_task done 拒绝完成并返回结构化 blockers。

**Architecture:** Host 侧新增 contracts 模块负责 template_spec 物化/归一化/缓存；新增 Python conformance 脚本按 shape 标签与契约逐层级判定；ppts_task done 对模板任务串行执行 validate → typography → conformance，任一 FAIL/UNVERIFIED 即拒绝完成。技能层改为「读契约 → 打标签 → 过门」。

**Tech Stack:** Node 18+ ESM、TypeScript host（src → lib，tsc）、手写 React client（本计划不改）、Python 3.10+ / python-pptx、现有 node:test 与 smoke。

**Spec:** plans/2026-11-07-production-pipeline-qc-dispatch-design.md

**Status:** Slice 1 已完成（2026-11-07）。实现与验收证据见文末。

## Global Constraints

- 零 npm 依赖：host 只用 Node 内置模块；不新增 runtime 依赖。
- Host 真源是 src/*.ts；改完必须 npm run build 产出 lib/*.js。client 是手写 lib/client.js，本计划不碰。
- 外部进程一律 execFile 参数数组 + timeout + maxBuffer；禁止 shell 字符串拼接。
- DSH / QiLin 双通道：不得使用 QiLin 专有服务；新增能力只经 tools/webServer。
- 严格阻断：task 使用 user 模板且契约 parsed 时，done 不得在门未过时完成；没有 override 字段。
- Python 解释器必须能 import pptx 与 pptx_designer；解析器探测顺序 python3 → python → py -3，失败给可执行指引。测试命令里的 python3 指「本机可 import pptx 的解释器」（本机为 /usr/bin/python3）；先跑 python3 -c "import pptx" 自检。
- 新文案如涉及 UI 必须 zh/en；本计划不新增 UI 文案。
- 测试命令必须真实可跑；报告与测试不得写入用户真实存储（用临时 HOME / 临时目录）。

## Review Focus

- 选择了 user 模板但契约 missing/ambiguous：必须可见阻断或明确错误，不得静默回落默认排版。
- shape 没打 sp: 标签：必须 UNVERIFIED 并指出页/形状，不能默认 PASS。
- 继承字号（title 占位符无 sz）：必须解析 layout/master；解析不到 UNVERIFIED。
- 字体别名（雅黑 vs 微软雅黑）与中文色名（深红/黑色）：归一化失败要报错，不能误判 PASS。
- 图表/装饰文本：sp:decoration 跳过；非 decoration 但字号不在 observed/declared 集合 → 不能 PASS。
- 非模板任务与 builtin 模板：行为必须与现在一致（门跳过），不能误伤既有流程。
- artifact 路径不在任务工作区（workspace.path 非空时）或任务目录内：门不得执行外部路径，必须拒绝（invalid-artifact）；workspace.path 为空时只接受已存在 .pptx。

---

## File Structure

Create:
- skills/ppts-pptx/scripts/check_template_conformance.py
- tests/python/test_template_conformance.py
- tests/contracts.test.mjs
- tests/tools-gate.test.mjs
- tests/fixtures/contract-spec.json
- src/python.ts
- src/contracts.ts

Modify:
- tsconfig.json（include src/python.ts, src/contracts.ts）
- src/tools.ts（python 复用、ppts_templates 契约摘要、ppts_contract、done 门）
- src/templates.ts（仅在需要时导出类型/字段；优先不改存储格式）
- src/routes.ts（上传成功后异步 ensureContract）
- src/index.ts（注册 ppts_contract + 系统通告）
- skills/ppts-pptx/SKILL.md
- skills/ppts-pptx/references/review-and-delivery.md
- scripts/smoke-plugin.mjs
- package.json（新增 test:unit 脚本，可选但本计划使用）

---

### Task 1: Python 模板一致性检查器

**Files:**
- Create: skills/ppts-pptx/scripts/check_template_conformance.py
- Test: tests/python/test_template_conformance.py

**Interfaces:**
- CLI: python3 check_template_conformance.py <deck.pptx> --contract <contract.json> [--json]
- Contract JSON 至少包含 levels[{role,font,sizePt,lineSpacing,color,enforced}], observed{fonts,sizesPt}, tolerances{sizePt,colorDeltaE,lineSpacing}
- Output JSON: {"ok": boolean, "items":[{"page":number,"shape":string,"role":string,"check":string,"expected":unknown,"actual":unknown,"status":"PASS|FAIL|UNVERIFIED|EXEMPT"}], "summary":{"pass":number,"fail":number,"unverified":number,"exempt":number}}
- Exit 0 iff no FAIL and no UNVERIFIED.

- [ ] **Step 1: Write the failing tests**

Create tests/python/test_template_conformance.py with helpers:

~~~python
import json, os, subprocess, sys, tempfile, unittest
from pptx import Presentation
from pptx.util import Pt
from pptx.dml.color import RGBColor

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, '..', '..', 'skills', 'ppts-pptx', 'scripts', 'check_template_conformance.py')

CONTRACT = {
  'schemaVersion': 1,
  'templateId': 'tpl-test',
  'sourceHash': 'sha256:test',
  'status': 'parsed',
  'levels': [
    {'level': '顶部标题', 'role': 'title', 'font': '微软雅黑', 'sizePt': 18, 'color': '#8B0000', 'enforced': True, 'source': 'file'},
    {'level': '综述内容', 'role': 'body', 'font': '微软雅黑', 'sizePt': 12, 'enforced': True, 'source': 'file'},
  ],
  'observed': {'fonts': ['微软雅黑'], 'sizesPt': [9, 10, 12, 18, 21]},
  'tolerances': {'sizePt': 0.5, 'colorDeltaE': 3, 'lineSpacing': 0.05},
}

def make_deck(path, title_pt, body_pt, title_name='sp:title', body_name='sp:body', title_font='微软雅黑', body_font='微软雅黑', title_inherit=False):
    prs = Presentation()
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    t = slide.shapes.add_textbox(0, 0, 8000000, 800000)
    t.name = title_name
    r = t.text_frame.paragraphs[0].add_run(); r.text = '标题'
    if not title_inherit:
        r.font.size = Pt(title_pt)
    r.font.name = title_font
    r.font.color.rgb = RGBColor(0x8B, 0x00, 0x00)
    b = slide.shapes.add_textbox(0, 1000000, 8000000, 2000000)
    b.name = body_name
    r2 = b.text_frame.paragraphs[0].add_run(); r2.text = '正文'
    r2.font.size = Pt(body_pt); r2.font.name = body_font
    prs.save(path)

class ConformanceTest(unittest.TestCase):
    def run_check(self, deck):
        with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
            json.dump(CONTRACT, f)
            contract_path = f.name
        try:
            return subprocess.run([sys.executable, SCRIPT, deck, '--contract', contract_path, '--json'],
                                  capture_output=True, text=True)
        finally:
            os.unlink(contract_path)

    def test_correct_sizes_pass(self):
        deck = os.path.join(self.tmp, 'ok.pptx'); make_deck(deck, 18, 12)
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertTrue(json.loads(p.stdout)['ok'])

    def test_wrong_sizes_fail(self):
        deck = os.path.join(self.tmp, 'bad.pptx'); make_deck(deck, 28, 20)
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 1)
        data = json.loads(p.stdout)
        self.assertFalse(data['ok'])
        self.assertTrue(any(i['role'] == 'title' and i['status'] == 'FAIL' for i in data['items']))

    def test_hierarchy_swap_fails(self):
        deck = os.path.join(self.tmp, 'swap.pptx'); make_deck(deck, 12, 18)
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 1)

    def test_untagged_is_unverified(self):
        deck = os.path.join(self.tmp, 'untagged.pptx'); make_deck(deck, 18, 12, title_name='TextBox 1', body_name='TextBox 2')
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 1)
        self.assertGreater(json.loads(p.stdout)['summary']['unverified'], 0)

    def test_decoration_skipped(self):
        deck = os.path.join(self.tmp, 'deco.pptx'); make_deck(deck, 18, 12, title_name='sp:decoration', body_name='sp:body')
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 0)

    def test_font_alias_passes(self):
        deck = os.path.join(self.tmp, 'alias.pptx'); make_deck(deck, 18, 12, title_font='雅黑', body_font='雅黑')
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 0)

    def test_inherited_title_fails(self):
        deck = os.path.join(self.tmp, 'inherit.pptx'); make_deck(deck, 18, 12, title_inherit=True)
        p = self.run_check(deck)
        self.assertEqual(p.returncode, 1)

    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.tmp = self.tmpdir.name
    def tearDown(self):
        self.tmpdir.cleanup()

if __name__ == '__main__':
    unittest.main()
~~~

- [ ] **Step 2: Run tests to verify they fail**

Run: python3 -m unittest tests/python/test_template_conformance.py -v
Expected: FAIL — 找不到 check_template_conformance.py（或脚本不存在）。

- [ ] **Step 3: Implement the script**

Implement:
1. argparse: deck, --contract, --json.
2. load contract; validate status; exit 2 on bad input.
3. iterate slides/shapes/text frames:
   - role: shape.name prefix 'sp:', else placeholder type map, else ''.
   - 'decoration' → EXEMPT.
   - resolve effective size: run.font.size → paragraph.font.size → placeholder → layout placeholder → master; theme font via +mj/+mn.
   - font alias map (雅黑→微软雅黑, Microsoft YaHei→微软雅黑, SimSun→宋体).
   - color: read run.font.color.rgb if present; compare hex when contract color set.
   - enforced role: strict checks; missing role → FAIL/UNVERIFIED.
   - color: compare only when the run has an explicit color; inherited/absent color is advisory (not FAIL) in this slice. Tests set title color to #8B0000.
   - unknown tagged role: if size/font in observed → PASS(advisory), else UNVERIFIED.
   - untagged: UNVERIFIED.
4. emit JSON; human text unless --json.
5. exit 0/1.

- [ ] **Step 4: Run tests to verify they pass**

Run: python3 -m unittest tests/python/test_template_conformance.py -v
Expected: 8 tests PASS.

- [ ] **Step 5: Commit**

~~~bash
git add skills/ppts-pptx/scripts/check_template_conformance.py tests/python/test_template_conformance.py
git commit -m "feat(pptx): add template conformance checker with per-role size/font gate"
~~~

---

### Task 2: Python runner 与契约归一化

**Files:**
- Create: src/python.ts
- Create: src/contracts.ts
- Modify: tsconfig.json
- Modify: src/tools.ts（改为从 python.ts 取 findPython/runOne）
- Test: tests/contracts.test.mjs

**Interfaces:**
- src/python.ts
  - export interface PythonCommand { cmd: string; args: string[] }
  - export async function findPython(): Promise<PythonCommand | null>
  - export async function runPython(python: PythonCommand, args: string[], timeoutMs: number, cwd?: string): Promise<{ ok: boolean; stdout: string; stderr: string }>
- src/contracts.ts
  - export type ContractStatus = 'pending' | 'parsed' | 'missing' | 'ambiguous' | 'stale'
  - export interface ContractLevel { level: string; role: string; font?: string; sizePt?: number; lineSpacing?: number; color?: string; enforced: boolean; source: 'file' | 'observed' | 'user' }
  - export interface TemplateContract { schemaVersion: 1; templateId: string; sourceHash: string; parsedAt: string; status: ContractStatus; levels: ContractLevel[]; constraints: Array<{ text: string; source: 'description' | 'style-notes' }>; observed: { fonts: string[]; sizesPt: number[] }; tolerances: { sizePt: number; colorDeltaE: number; lineSpacing: number }; enforcement: { declared: 'strict'; observed: 'advisory'; exemptRatioWarn: number }; error?: string }
  - export function contractFile(templateId: string): string
  - export function readContract(templateId: string): TemplateContract | null
  - export function normalizeSpec(input: { templateId: string; sourceHash: string; spec: TemplateSpec; description?: string; styleNotes?: string }): TemplateContract
  - export interface TemplateSpec { ok: boolean; levelRules: Array<{ level?: string; font?: string; sizePt?: number; lineSpacing?: number; color?: string; source?: string }>; observed?: { fonts?: Record<string, number>; sizesPt?: Record<string, number>; minSizePt?: number }; error?: string }
  - export async function ensureContract(record: TemplateRecord, deps?: { runSpec?: (file: string) => Promise<TemplateSpec> }): Promise<TemplateContract>

- [ ] **Step 1: Write failing tests**

Create tests/contracts.test.mjs with node:test; import from ../lib/contracts.js and ../lib/templates.js. Fixture tests/fixtures/contract-spec.json mirrors the real template's levelRules (雅黑 24px/18pt 深红; 雅黑 16px/12pt 行距1.5 黑色) plus observed sizes.

Assertions:
- normalizeSpec returns status 'parsed'; levels[0].role === 'title', sizePt 18, color '#8B0000', enforced true.
- font '雅黑' normalized to '微软雅黑'.
- levels[1].role === 'body', sizePt 12, lineSpacing 1.5.
- constraints contains the description sentence with source 'description'.
- observed.sizesPt contains 9 and 21.
- empty levelRules → status 'missing'.
- conflicting same role sizes → status 'ambiguous'.
- contractFile('tpl-x') endsWith 'template-contracts/tpl-x.json'.
- ensureContract with stub runSpec writes the file and returns parsed (temporary HOME).

Run: npm run build && node --test tests/contracts.test.mjs
Expected: FAIL — lib/contracts.js not found.

- [ ] **Step 2: Implement src/python.ts and src/contracts.ts**

python.ts: move PYTHON_CANDIDATES/findPython/runOne out of tools.ts; export. Keep timeout/maxBuffer.

contracts.ts:
- contractFile: join(STORE_ROOT, 'template-contracts', id + '.json'); validate id /^[a-z0-9]+$/.
- readContract: tolerant read; corrupt → null.
- normalizeSpec:
  - role map: 顶部标题/标题/一级标题→title; 副标题→subtitle; 正文/内容/综述内容→body; 注释/页脚/来源→footnote; 页码→page-number; 图表标签→chart-label.
  - font alias; color lexicon (深红 #8B0000, 黑色 #000000, 白色 #FFFFFF, 红色 #FF0000, 蓝色 #0000FF, 灰色 #808080…); unknown color → omit color + record error.
  - declared levels enforced true; observed fonts/sizes from spec.observed.
  - same role conflicting size → status ambiguous + error.
  - no levelRules → status missing + error.
- ensureContract: hash file (sha256 via node:crypto), if cache parsed and sourceHash matches return; else run spec (default: findPython + runPython template_spec.py --json), normalize, atomic write, return.
- Keep TemplateRecord import type from templates.js.

Modify tsconfig include.

- [ ] **Step 3: Run tests**

Run: npm run build && node --test tests/contracts.test.mjs
Expected: PASS.

- [ ] **Step 4: Commit**

~~~bash
git add src/python.ts src/contracts.ts tsconfig.json tests/contracts.test.mjs tests/fixtures/contract-spec.json lib
git commit -m "feat(host): template contract normalization and cached extraction"
~~~

---

### Task 3: 模板条目契约摘要与 ppts_contract

**Files:**
- Modify: src/tools.ts（toToolEntry 增加 contract 摘要；新增 pptsContractTool）
- Modify: src/routes.ts（上传成功后异步 ensureContract）
- Modify: src/index.ts（注册 ppts_contract）
- Test: tests/contracts.test.mjs（追加）或 tests/contract-tool.test.mjs

**Interfaces:**
- ppts_templates list/detail 每条增加: contract: { status: ContractStatus | 'none'; path: string; hash: string | null }
- ppts_contract 工具:
  - name: 'ppts_contract'
  - parameters: { action: 'get' | 'ensure' | 'status'; id: string }
  - actions: get (templateId|name), ensure (missing 时物化), status
  - get 返回 { ok, contract, contractPath, levels, constraints }
- 上传路由: addTemplate 成功后 fire-and-forget ensureContract(record)，失败写 console.warn，不影响上传响应。

- [ ] **Step 1: Write failing tests**

Append tests:
- toToolEntry-like contract summary: use a temp HOME, write a fake contract JSON, call runTemplates({action:'detail', id}) → result.template.contract.status === 'parsed', path exists.
- pptsContractTool.execute({action:'get', id}) returns contract.levels[0].role === 'title'.
- unknown template → ok false, message contains 模板不存在.

Run: npm run build && node --test tests/contracts.test.mjs
Expected: FAIL — ppts_contract not exported / contract field undefined.

- [ ] **Step 2: Implement**

- tools.ts: export const pptsContractTool; register in index.ts.
- toToolEntry reads readContract(record.id) and adds summary.
- ppts_templates detail: ensureContract only if cache missing? Keep it non-blocking: call ensureContract and await, but catch → status missing; this could slow detail if python unavailable. Use cached; lazy ensure is explicit via ppts_contract ensure.
- routes upload: import ensureContract; after addTemplate resolve, ensureContract(record).catch(...).
- index.ts: tools.register(pptsContractTool); SUPER_PPTS_GUIDANCE add sentence: 模板任务先 ppts_contract ensure/get，按契约生成。

- [ ] **Step 3: Run tests**

Run: npm run build && node --test tests/contracts.test.mjs
Expected: PASS.

- [ ] **Step 4: Commit**

~~~bash
git add src/tools.ts src/routes.ts src/index.ts lib
git commit -m "feat: expose template contract to agent via ppts_templates and ppts_contract"
~~~

---

### Task 4: ppts_task done 硬门

**Files:**
- Modify: src/tools.ts
- Test: tests/tools-gate.test.mjs

**Interfaces:**
- export async function runTemplateGate(task: TaskRecord, deps?: {
    findTemplate?: (id: string) => TemplateRecord | null;
    ensureContract?: (record: TemplateRecord) => Promise<TemplateContract>;
    runCheck?: (python: PythonCommand, script: string, args: string[], timeoutMs: number) => Promise<{ok:boolean; stdout:string; stderr:string}>;
  }): Promise<
    | { ok: true; skipped: boolean; reports: string[] }
    | { ok: false; code: 'no-artifact' | 'contract-missing' | 'qc-blocked'; message: string; blockers: Array<Record<string, unknown>>; reports: string[] }
  >
- done 返回增加: ok:false 时 code/message/blockers/reports；ok:true 时 qc:{reports}

**Behavior:**
- if task.brief.templateId null/undefined → skipped true.
- if template source builtin（id 命中 BUILTIN_TEMPLATES）→ skipped true.
- 非 builtin 且 user registry 无此 id → contract-missing。
- ensureContract status !== parsed → contract-missing with message.
- latest pptx artifact missing or path not inside taskDir → no-artifact.
- run in order: validate_pptx.py --json, check_typography.py --spec <contract> --json, check_template_conformance.py --contract <contract> --json.
- 每个脚本的 stdout 先按 JSON 解析；解析失败把 stderr 前 2000 字符写进 blocker detail，仍按 exit code 判定。
- collect reports under <taskDir>/qc/; contract path from contractFile(record.id); add event 'qc' with summary.
- any exit != 0 → qc-blocked; blockers = conformance items where status FAIL/UNVERIFIED, plus typography/validate summary items.
- all pass → setStatus completed; return ok true.

- [ ] **Step 1: Write failing tests**

tests/tools-gate.test.mjs:
- create temp HOME, create task via createTask with brief {topic, format:'pptx', templateId:'tpl-test'}; add artifact path under taskDir.
- stub ensureContract returns parsed contract; stub runCheck returns exit 1 with conformance JSON → expect {ok:false, code:'qc-blocked'} and blockers length > 0; task status unchanged.
- stub runCheck returns all ok → expect ok true and status completed.
- non-template task → skipped true.
- artifact path outside taskDir → code no-artifact.

Run: npm run build && node --test tests/tools-gate.test.mjs
Expected: FAIL — runTemplateGate not exported.

- [ ] **Step 2: Implement gate and wire done**

- add runTemplateGate; action done awaits; on failure return {ok:false, code, message, taskId, status, blockers, reports}.
- append event via appendEvent.
- ensure output.schema permits fields.

- [ ] **Step 3: Run tests**

Run: npm run build && node --test tests/tools-gate.test.mjs
Expected: PASS.

- [ ] **Step 4: Manual Python integration**

Run (on the local machine with python-pptx):
python3 -m unittest tests/python/test_template_conformance.py -v
Then run the real template flow: generate a wrong deck, call runTemplateGate via a small node script with real checks; expect qc-blocked.

- [ ] **Step 5: Commit**

~~~bash
git add src/tools.ts tests/tools-gate.test.mjs lib
git commit -m "feat: block ppts_task done on template conformance failure"
~~~

---

### Task 5: 技能、系统通告与 smoke 收口

**Files:**
- Modify: skills/ppts-pptx/SKILL.md
- Modify: skills/ppts-pptx/references/review-and-delivery.md
- Modify: src/index.ts（SUPER_PPTS_GUIDANCE）
- Modify: scripts/smoke-plugin.mjs
- Modify: package.json（"test:unit": "node --test tests/*.test.mjs"）

**Interfaces:**
- SKILL.md 必含命令: ppts_contract、check_template_conformance.py、sp:<role> 标签、done 前过门。
- smoke 断言: ppts_contract 已注册；SKILL.md 含 check_template_conformance.py；tools.ts 含 runTemplateGate；契约缓存路径 token。

- [ ] **Step 1: Write failing smoke assertions**

Add checks to smoke-plugin.mjs before commit:
- client/host tool list contains ppts_contract.
- SKILL.md includes 'check_template_conformance.py' and 'ppts_contract'.
- src/tools.ts contains 'runTemplateGate' and 'qc-blocked'.

Run: npm run smoke
Expected: FAIL on the new assertions.

- [ ] **Step 2: Update skill and guidance**

SKILL.md:
- §5 用户模板库: after ppts_templates detail, call ppts_contract action=ensure/get; read levels; if status missing/ambiguous, stop and ask user (needs-input).
- §6 构建与检视循环: every text shape tagged sp:<role> (title/subtitle/body/footnote/page-number/chart-label/decoration/custom); run check_template_conformance before done; FAIL/UNVERIFIED → fix and rerun.
- Add a short "模板一致性硬门" block with command and blockers format.

references/review-and-delivery.md: add conformance gate to the three-layer acceptance.

SUPER_PPTS_GUIDANCE: add template contract + done gate sentence.

- [ ] **Step 3: Run build, smoke, unit tests**

Run: npm run build && npm run smoke && npm run test:unit
Expected: smoke PASS except pre-existing environment failure (cordis import path); new assertions PASS. Unit tests PASS.

- [ ] **Step 4: Commit**

~~~bash
git add skills/ppts-pptx/SKILL.md skills/ppts-pptx/references/review-and-delivery.md src/index.ts scripts/smoke-plugin.mjs package.json lib
git commit -m "docs(skill): consume template contract, tag shapes, and gate done on conformance"
~~~

---

## Self-Review

**Spec coverage:** Spec sections 7 (contract), 8 (consume), 9.1-9.3 (QC), 9.4 (strict), 12.2 (tool), 13 (done) are covered by Tasks 1-5. Job/gates/workorders/UI are explicitly out of this plan (Slice 2-4).

**Step scan:** each step has one action + checkable result; no TBD.

**Type consistency:** ContractStatus/ContractLevel/TemplateContract defined once in Task 2 and used in Tasks 3-4. runTemplateGate signature in Task 4 matches tests. ppts_contract fields referenced in Task 5 match Task 3.

**Review Focus:** each input class has a test: untagged (Task 1 test_untagged), inherited (Task 1 test_inherited), alias/color (Task 1/2), missing contract (Task 4 test), non-template skip (Task 4 test), path validation (Task 4 test).

**Proportion:** plan is longer than the spec delta but stays at decisions/tests, not implementation bodies.

## Execution Handoff

Two routes:
- **Inline**（本会话逐任务实现，最后一次 fresh review）— 推荐：任务 1→5 强依赖，串行实现上下文成本低。
- **Subagent-driven**（每任务 fresh subagent + reviewer）— 更彻底，但 5 个任务都要读同一套契约/引脚，上下文成本高。

推荐 Inline，完成 Task 5 后跑一次 fresh-context 全分支 review。


## 实施状态（2026-11-07）

Slice 1 已落地，提交：a5cacbd / 5afbc40 / 23141ad / 1d125c2 / 87c126e。

已验证：

- Python：tests/python/test_template_conformance.py 7/7 PASS（28/20 与 12/18 层级颠倒均 FAIL；未打标签 UNVERIFIED；继承字号 UNVERIFIED；字体别名 PASS）。
- Node：tests/contracts.test.mjs、tests/contract-tool.test.mjs、tests/tools-gate.test.mjs 共 15/15 PASS。
- 真实模板：`公司分析模板` 契约解析为 title 18pt #8B0000 / body 12pt 1.5 #000000，constraints 两条；observed 9–48pt。
- 真实门集成：28/20 的 deck → `qc-blocked`，blockers 精确到 page/shape/role/expected/actual；18/12 的 deck → `completed`，报告落在 task 目录 qc/。
- smoke：新增 3 条断言 PASS；唯一失败仍是既有环境问题（@deepseek-ai/cordis 路径不存在），与本次改动无关。

下一步：Slice 2（Job 阶段轨 / 闸门 / 工单 / 自动修复）→ Slice 3（人工纠正上传 + 模板规范面板）→ Slice 4（派单 UI / 指标 / 全链路验收）。

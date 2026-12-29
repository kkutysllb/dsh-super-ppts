# 演讲备注与讲稿（speaker notes）

> 用途：每页备注写什么、写多长、怎么写入 PPTX、写入后怎么验证、讲稿 md 怎么出。
> 配套：[../SKILL.md](../SKILL.md) §1/§3、[review-and-delivery.md](review-and-delivery.md)（交付包）、[storyline-and-outline.md](storyline-and-outline.md)（页序与时长）、[scripts-reference.md](scripts-reference.md)。

## 1. 何时需要（先问，再默认）

- Brief 阶段捕获：「是否需要演讲备注/讲稿」。用户明确要 → 必做；用户明确不要 → 不写。
- **交付级默认**：任务未表态时建议默认写（成本低、感知高）；快速草稿可不写，但要在交付说明里注明。
- 备注跟文件走（PowerPoint 放映者视图可见），不占 slide 版面；**不要把口播全文塞进 slide body**。
- 需要备注的任务，在页面规划阶段就为每页起草（一句话起步即可），不要等生成后补写。

## 2. 每页备注四段式（缺一不可，可合并成 1–2 句）

| 段 | 写什么 | 示例（第 3 页·华东增量图） |
|---|---|---|
| 主旨 | 这页只让听众记住的一句 | 「结论：华东贡献 62% 的增量。」 |
| 证据 | 指哪张图/哪个数、怎么读 | 「看右侧这根深色柱——华东 18.2 亿，同比 +18%。」 |
| 停顿/强调 | 哪里停、哪里加重、哪里给数字 | 「报完 62% 停 2 秒，再翻页。」 |
| 过渡 | 承接下一页的问题 | 「那华东为什么能赢？下一页看门店模型。」 |

- 备注写「怎么讲」，不是页面文字的复述；不要整段念标题/要点。
- 数字与口径与页面一致（页面写 18%，备注不能写 20%）。
- 备注里可用 `[停顿]`、`[强调]`、`[指向右侧图]` 等方括号提示；放映者视图直接可读。

## 3. 长度与语速预算

- 中文语速按 **180–240 字/分钟**估时；每页口播 90–180 字（约 30–60 秒，含过渡），或每页 30–60 字只写要点提示。
- 公式：**讲稿总字数 ≈ 可用分钟 × 200（±20%）**；全片讲稿超预算 → 删页/进附录，而不是加快语速。
- 备注不是逐字稿时有 30–80 字/页即可；用户要「讲稿全文」时按全文写（每页 90–180 字）并另附 markdown。
- 封面/章节页 15–30 字；数据密集页可 150–200 字但下一张呼吸页备注从简。
- 自动翻页（`--advance-after N`）必须与备注时长对齐：页内容多时 N 秒读不完；宁可不自动翻页。

## 4. notes JSON schema 与 CLI

写入脚本：[../scripts/add_speaker_notes.py](../scripts/add_speaker_notes.py)（需引擎解释器，依赖 python-pptx）。

**notes.json**（键 = 1 起页码字符串，值 = 该页备注文本；未提及的页保留原备注）：

~~~json
{
  "1": "开场 30 秒：只讲结论——Q3 华东是增量主引擎，请批准 Q4 预算调整。",
  "2": "三张卡从左到右：华东 +18%、毛利 +1.2pt、续约 84%。[停顿] 续约是唯一未达标项。",
  "3": "看右侧那根深色柱：华东贡献 62% 增量。[停顿 2 秒] 下一页回答为什么是华东。"
}
~~~

命令：

~~~bash
# ① JSON 批量写入（默认输出 deck.notes.pptx，不动原文件）
<引擎解释器> <包根>/skills/ppts-pptx/scripts/add_speaker_notes.py deck.pptx --notes notes.json
# ② 原地改写
<引擎解释器> <包根>/skills/ppts-pptx/scripts/add_speaker_notes.py deck.pptx --notes notes.json --in-place
# ③ 单页覆盖（可重复；与 --notes 同时给时覆盖同页）
<引擎解释器> <包根>/skills/ppts-pptx/scripts/add_speaker_notes.py deck.pptx --note 3 "这里放慢语速，强调同比口径" --in-place
~~~

- 参数：`--notes <json>` / `--note <页码> <文本>`（至少一种）；`--in-place` 原地；`--no-validate` 跳过写入后的 validate_pptx 复核（排查用，交付不要加）。
- 输出：默认 `<deck 同目录>/<stem>.notes.pptx`；成功打印写入页数与总页数；退出码 0 成功 / 1 失败（文件不存在、JSON 非对象、页码非数字/越界、备注为空、结构校验失败）。
- 写入后脚本自动跑 `validate_pptx.py`（结构校验未过会失败退出，产物不要交付）；视觉 PNG 不含备注，不能靠渲染门验证备注。

## 5. 新工具 `ppts_speaker_notes`（任务流首选，无需自己拼 CLI）

参数（真源 `src/speaker-notes.ts`）：

| 参数 | 必填 | 说明 |
|---|---|---|
| `pptxPath` | 是 | 目标 PPTX 路径（通常为构建产物） |
| `notes` | 与 `notesPath` 二选一 | `[{page: int≥1, text: string}]` 数组，页码 1 起 |
| `notesPath` | 与 `notes` 二选一 | notes JSON 文件路径（与 §4 的 schema 相同） |
| `inPlace` | 否（默认 false） | `true` 原地改写；`false` 输出 `<deck>.notes.pptx` |

返回：`{ok, code?, message, outputPath, pagesWritten, totalPages?, validated?}`。`inPlace=false` 时交付/登记的是 `outputPath`（`<deck>.notes.pptx`），不要误交原 deck；写入后脚本自带结构校验，`ok:false` 时按 `message` 修复后重试，不得交付。

~~~json
{"pptxPath": "out/deck.pptx", "notes": [{"page": 1, "text": "开场 30 秒：只讲结论……"}, {"page": 2, "text": "三张卡从左到右……"}], "inPlace": true}
~~~

流程建议：生成 deck → 渲染验收 PASS → 写备注（`ppts_speaker_notes` 或 CLI）→ 登记最终产物（若输出为 `.notes.pptx` 就登记它并导出对应 PDF）。

## 6. 讲稿 markdown 模板（用户要「讲稿全文」时另附）

~~~markdown
# Q3 经营复盘 · 讲稿

标题：Q3 经营复盘（15 分钟，14 页主线 + 3 页附录）
受众：经营会成员 ｜ 目标：批准 Q4 预算调整

## 第 1 页 · Q3 经营复盘（封面）
开场 30 秒：只讲结论——Q3 华东是增量主引擎，请批准 Q4 预算调整。 [停顿]

## 第 2 页 · 三条结论：华东领跑、毛利企稳、续约承压
三张卡从左到右…… [指向右侧 KPI 卡]

## 第 3 页 · 华东贡献 62% 增量
看右侧那根深色柱…… [停顿 2 秒] 下一页回答为什么是华东。
~~~

规则：`## 第 N 页 · <该页标题>` 一页一段（与 notes 逐页一一对应）；`[停顿]`/`[强调]` 等提示保留；文首写时长、页数、受众、目标；附录页也标出但注明「不主讲」。

## 7. 写入后验证（不可只看「写成功」）

1. 用 python-pptx 重开输出文件，逐页断言非空：

~~~python
from pptx import Presentation
prs = Presentation("out/deck.notes.pptx")
assert len(prs.slides) == expected_pages
for i, slide in enumerate(prs.slides, start=1):
    text = slide.notes_slide.notes_text_frame.text.strip()
    assert text, f"第 {i} 页备注为空"
    print(i, text[:40])
~~~

2. `ppts_speaker_notes` 返回 `ok:true && validated!==false`；CLI 路径看「写入后结构校验：PASS」。
3. 交付包写清「备注已逐页写入（N 页）」；回归集 B3（3 页教学课件要备注）要求 notes 页逐页有文字、validate PASS。
4. 视觉门（PNG）**看不到 notes**；备注的语言/口径人工复核（可由讲稿 md 对照）。

## 8. 与模板包 / vi_build 的关系

- 模板包 outline 的 slots 目前**没有** speaker_note/notes 字段（`vi_build.py` 不读备注）；模板包任务需要备注时，在 G1 后由宿主/后处理在产物上跑 `add_speaker_notes.py` 或 `ppts_speaker_notes`，并在交付说明留痕（步骤、页码、参数）。
- 模板包任务不要为了让 vi_build 带备注而往 slots 里硬塞备注文本（会被当成页面文字上屏，破坏版式与预算）。
- 若先写备注再渲染：PDF/PNG 不受影响；若改版式重生成，需重跑备注写入并重验证。

## 9. 常见错误

- 把整段口播写进 slide body → 页面拥挤、字号被迫缩小；口播进备注。
- notes JSON 用 0 起页码/数字键以外的键（如 `"p1"`）→ 脚本报错或未命中；键必须是 1 起页码字符串。
- 页数与页码错位（加/删页后没更新 notes JSON）→ 越界失败或写到错误页；改页序后重新对齐。
- 默认输出 `.notes.pptx` 却交付了原 deck（备注丢了）；或 `inPlace=true` 覆盖了未备份产物。
- 备注复述页面文字、或与页面数字不一致。
- 视觉门通过就认为备注已验收（PNG 看不到 notes）。
- 自动翻页秒数小于备注口播时长。

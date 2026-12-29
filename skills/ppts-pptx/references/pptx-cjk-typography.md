# PPTX 语境下的 CJK 排版（pptx-cjk-typography）

> 用途：把 [shared/design-tokens.md](../../shared/design-tokens.md) 的中文红线落到 PPTX/OOXML：字体三套、字号折算、行距段距、避头尾替代、回退矩阵与验收。
> 配套：机检项见 [scripts-reference.md](scripts-reference.md)、[accessibility-and-legibility.md](accessibility-and-legibility.md)；模板契约字段见 [../SKILL.md](../SKILL.md) §5。

## 1. 红线（双线通用，PPTX 侧的关键差异）

- 中文**禁用 italic/伪斜体**：强调用字重、颜色或下划线；PPTX 的 `run.font.italic=True` 对中文就是伪斜体。
- **字重可达性**：微软雅黑只有 300/400/700（无 500/600）；PPTX 正文 400、强调 700。思源黑体/Noto Sans SC 体系才可用 400/500/700。标题与正文字重至少差 2 档。
- 行距单位统一：**PPTX 用「多倍行距」**（正文 1.15–1.35、标题 0.95–1.1、图注 1.05–1.2），不要用固定值（Exactly）；HTML 的 line-height 不是同一单位（HTML 长文 1.6–1.8）。
- 字级口径：1920×1080 舞台 **1pt = 2px**（13.333in=960pt 宽）。**16px ≈ 8pt，不是 PPTX 正文**；投影正文 16–18pt（28–36px），14pt 只用于密集/附录，图注下限 11pt。别再照旧「HTML 16px / PPTX 14pt」对等。
- 避头尾：PPTX 无引擎级 kinsoku 保证，靠「文案改写 + 逐页渲染复核」。
- 数字/标点按 GB/T 15835-2011 / GB/T 15834-2011：范围写 15%～30%（不写 15～30%）、年份四位、纯小数写 0.46、省略号 ……、破折号 ——、千分撇/千分空二选一全篇统一。
- 标签（标题/轴标签/图例/卡片标题）不加句末标点；完整句子才用句号。

## 2. python-pptx / OOXML 落地：latin / ea / cs 三套字体

`run.font.name` 只写 `<a:latin>`；中文/CJK 字形由 `<a:ea>` 决定，两者都不写时 PowerPoint 才回落到主题字体。LibreOffice/macOS 上只设 latin 偶发宋体回退（模板 2.0 实机问题），因此**每个 run 显式写 latin + ea**（代码/数据列可选写 cs）：

~~~python
from pptx.util import Pt
from pptx.oxml.ns import qn

EA_SUCCESSORS = ("a:cs", "a:sym", "a:hlinkClick", "a:hlinkMouseOver", "a:rtl", "a:extLst")
CS_SUCCESSORS = ("a:sym", "a:hlinkClick", "a:hlinkMouseOver", "a:rtl", "a:extLst")

def set_font(run, *, latin: str, ea: str, cs: str | None = None,
             size_pt: float | None = None, bold: bool | None = None) -> None:
    """一个 run 同时写 a:latin / a:ea / a:cs；size_pt 来自契约 levels[]，不得手写。"""
    run.font.name = latin                       # <a:latin typeface="...">
    if size_pt is not None:
        run.font.size = Pt(size_pt)             # <a:rPr sz="...">
    if bold is not None:
        run.font.bold = bold
    rPr = run._r.get_or_add_rPr()
    for tag, face, successors in (("a:ea", ea, EA_SUCCESSORS),
                                  ("a:cs", cs or latin, CS_SUCCESSORS)):
        el = rPr.find(qn(tag))
        if el is None:
            el = rPr.makeelement(qn(tag), {})
            rPr.insert_element_before(el, *successors)   # 必须按 schema 顺序插入
        el.set("typeface", face)
~~~

- 调用示例：`set_font(run, latin="Aptos", ea="微软雅黑", size_pt=18, bold=True)`（正文 18pt=36px；西文/数字走 Aptos，中文走微软雅黑）。
- **主题字体**：`ppt/theme/theme1.xml` 的 `a:majorFont` / `a:minorFont` 也应写 `a:latin/a:ea/a:cs`；内置模板包由 `ppts_vi/theme.py` 的 `theme_xml/apply_theme_xml` 写穿，用户未转换模板按契约路径处理。主题 ea 只是兜底，run 级显式 latin+ea 仍要做。
- **占位符继承**：继承来的字体/字号无法按 role 判定（conformance 会 UNVERIFIED）；模板任务每个文本 shape 要打 `sp:<role>` 标签并显式设字体/字号/行距/颜色。
- 表格单元格的每个 run 同样处理；图表标签/轴标题若引擎无法逐 run 控制，用契约字号/主题字体兜底并在 PNG 上复核。

## 3. 字号：sizePt 是唯一权威

- 模板任务：从 `ppts_contract` 返回的 `levels[].sizePt` 取值（已按 1px=0.75pt 折算；**禁止手写字号**）；每个文本 shape 打 `sp:<role>`。无契约/Build Mode 的设计层字号见下表（[accessibility-and-legibility.md](accessibility-and-legibility.md) 有投影场景矩阵）：

| 角色 | 1920 舞台 px | PPTX pt | 说明 |
|---|---:|---:|---|
| 封面主标题 | 88–112 | 44–56 | ≤2 行 |
| 页面主标题 H1 | 56–72 | 28–36 | 行动标题 ≤24 字当量、≤2 行 |
| 小节标题 H2 | 40–48 | 20–24 | 分栏/卡片组标题 |
| 卡片标题 H3 | 32–36 | 16–18 | 与正文差 2 档字重 |
| 正文（基准） | 32–36 | 16–18 | 投影推荐 |
| 正文（密集/附录下限） | 28 | 14 | 仅表格/附录 |
| 辅助说明/图注 | 22–26 | 11–13 | 图注下限 11pt |
| 来源/脚注/法务 | 20–22 | 10–11 | 不承载主信息 |
| 大数字/hero | 96–160 | 48–80 | 单个数字，不与正文同行 |

- **8pt 口径**：宿主机检通用门 `GENERIC_MIN_SIZE_PT = 8` 只是兜底（防 4pt 之类事故），**不是设计目标**；交付级按正文 14pt（投影 16–18pt）/图注 11pt 自查，并用 `--min-size-pt` 显式设门。
- 标题:正文 ≥1.8:1；全套层级 3–4 级封顶。

## 4. 行距、段距、换行与溢出

- 段落：`paragraph.line_spacing = 1.25`（多倍）；`paragraph.space_before/space_after = Pt(6–10)`；不设首行缩进（deck 例外）。
- 文本框：`tf.word_wrap = True`；**`tf.auto_size = MSO_AUTO_SIZE.NONE`**（不要 `TEXT_TO_FIT_SHAPE` 自动缩字——会突破字号下限）；内边距 0.05–0.1in。
- 禁止「固定值」行距：CJK 字体回落或放大时会被裁切；用多倍行距并在目标字体实测。
- **溢出靠预算，不靠缩字**：先按版式 `max_chars` 与几何估算（`ppts_vi/budget.py`：CJK=1em、大写/数字 0.6em、小写 0.5em、行距 1.25）写文案；超了改写/删减/换版式/拆页，绝不降字号。
- 渲染 PNG 复核溢出、重叠、孤字成行（末行 1 字 + 标点）、文本压图；文本框高度不足比「装下但挤」更常见。
- 中文不用 break-all（会把英文/数字拆碎）；长英文/URL 在文案层换行或缩短。

## 5. 标点与避头尾的文案替代

- 行首禁则：`，。、；：？！）》」』】〕…—～·` 等收尾/中点类；行尾禁则：`（《「『【〔$￥` 等开头类。PPTX 不能保证，验收改为在渲染 PNG 上找出行首标点/行尾开引号 → **改写断句点**（调整语序、拆短句、把括号内容改为破折号补语）。
- 连续全角标点（`」。`、`）、`）在窄栏里显松）→ 改写句子或拆成两条要点；不要依赖「压缩标点」开关。
- 省略号用 ……（两个 U+2026），不用 。。。 或 …（单个）；破折号用 ——；间隔号 ·；书名号 《》。
- 引号大陆简体用 “ ” / ‘ ’，品牌沿用「 」时全篇统一，不混用。
- 中西文之间：PPTX 打开「自动调整中文和西文之间的间距」是选项而非保证；关键处可在文案层避免中文紧贴英文/数字，或接受默认间距并在渲染上复核；表格数字列用西文字体（防基线跳动）。
- 数字不跨行断开；表格数字右对齐/小数点对齐；百分比与百分点区分（下降 5% vs 下降 5 个百分点）。

## 6. 字体可用性回退矩阵

| 字体 | Windows | macOS | WPS | LibreOffice | 判定与用途 |
|---|---|---|---|---|---|
| 微软雅黑（Microsoft YaHei） | 系统自带 | 通常无 → 回落苹方/黑体 | 自带/可装 | 无则回落（Linux 常见 Noto/文泉驿） | **Windows 会议机默认安全**；Mac 上版式会变，关键页目标机预检 |
| 苹方（PingFang SC） | 通常无 | 系统自带 | 视版本 | Linux 无（.ttc 偶发回退） | Mac 默认；跨端交付不要单押苹方 |
| 思源黑体 CN / Noto Sans SC | 需安装/嵌入 | 需安装 | 部分 | Linux 常见 Noto | 品质选择；确认目标机已装，不把嵌入当跨端保证 |
| 思源宋体 CN / 宋体（SimSun） | 宋体自带 | 宋体一般无 → 回落 Songti SC | 自带 | 视发行版 | 正式/政务/学术标题；Win→Mac 版式会变 |
| Aptos / Segoe UI | Office 2016+ 自带 | 通常无 | 视版本 | 无 | 西文默认；Mac 用 Inter/Source Sans 回退 |
| Consolas | 系统自带 | 通常无 → Menlo | 自带 | 视版本 | 代码/版本号；备选 JetBrains Mono（需装） |
| 商业字体（方正/汉仪/造字工房等） | 需购买授权 | 同左 | 同左 | 同左 | 未购授权不得作为默认字体 |

- 免费商用优先：思源黑体/思源宋体、Noto Sans/Serif SC、得意黑 Smiley Sans（只用于封面大字）、霞鹜文楷、更纱黑体、Inter/IBM Plex/Source Sans 3（SIL OFL）。
- 字体嵌入（PowerPoint「将字体嵌入文件」）受 fsType 许可与查看器限制，LibreOffice/WPS/在线预览可能不识别——**不能当跨端保证**；交付说明写清「目标机无此字体时的回落」。
- 展示字体（得意黑等）只用于封面/大标题，不用于正文与数据标签。

## 7. PowerPoint / WPS / LibreOffice 渲染差异

- **行高/字距**：同一 1.25 倍行距在三者中的行高略有差异；LibreOffice 对 .ttc（苹方）偶发回退；同文件两次渲染偶有不一致（渲染器特性，PowerPoint/Keynote 不受影响）。
- **标点**：LibreOffice 默认不做中文标点挤压；PowerPoint 的「允许标点溢出边界/压缩标点」是段落选项，三端不完全一致 → 以「最保守渲染器（LibreOffice）」的 PNG 复核为准。
- **字体**：Windows 上做的 deck 在 Mac/WPS 上字体替换会改变换行 → 用 `--font` 白名单 + 渲染 PNG 查 tofu/回退；跨端交付优先系统自带或随包附字体说明。
- **PDF 导出**：PDF 是静态快照，不携带备注、切换与 GIF 动效；字体是否嵌入取决于导出器；交付成对时 PDF 用于阅读/归档，PowerPoint 原件用于编辑。

## 8. 验收与机检（可执行）

1. `template_spec.py <模板.pptx> --json`：`observed` 看模板实际字体/字号分布（非主题字体列表、最小字号），`levelRules` 看模板页文字写明的分层规范；字体是否分 latin/ea 见 `observed.fonts` 与 `observed.eaFonts`（2.3.3 起脚本输出 ea 观测）。
2. `check_typography.py deck.pptx --min-size-pt 14 --font 微软雅黑 --font-ea 微软雅黑 --max-colors 4`：全局最小字号需**显式**传（`--spec` 只取字体白名单与规范外字号，不推导全局最小字号）；`--font-ea 微软雅黑` 校验东亚字体白名单；缺 `a:ea` 的 run 会单独告警（WARN，不依赖是否传 `--font-ea`）。
3. 模板任务：`check_template_conformance.py deck.pptx --contract <契约.json>` 按 `sp:<role>` 核对字号/字体/行距/颜色（2.3.3 起对契约中带 ea 字段的 role 同时核对东亚字体）。
4. 视觉门：对 `pptx_render` / `render_pptx.py` 产出的逐页 PNG 逐页看——tofu（方框）、字体回退、行首标点、行尾开引号、标签斜排、溢出/裁切、孤字成行；图注/来源 11pt 以下逐页确认。
5. 无法机检的部分（避头尾、回退观感）不得用 PASS 代替人工/视觉复核；交付说明列出「已用 LibreOffice 渲染复核，目标机字体缺失将回落」。

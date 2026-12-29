# 常见返工案例库（rework casebook）

> 用途：交付前/返工时的症状 → 根因 → 最小修法 → 预防门；配合 [review-and-delivery.md](review-and-delivery.md) 的 issue 记录格式使用。
> 回归自检：发版前按 [regression-briefs.md](../../../docs/benchmarks/regression-briefs.md) 的 B1–B10 在干净会话跑，任一条任一维下降 1 分 = 回归。

## 怎么用

1. 先在视觉门/缺陷门记录 issue（`PASS / NEEDS_REVISION / BLOCKED` + 页码/元素/原因/动作）。
2. 在下表按症状定位根因；**先修生成脚本/大纲/契约**，不要只手改导出的 pptx（后处理留痕除外）。
3. 修完重跑对应预防门（脚本或检查项），再进入下一轮渲染。
4. 同一根因重复出现 → 把预防门补进 Brief 验收表（R-n MUST）或模板约束。

## 案例表（20 例）

| # | 症状 | 根因 | 最小修法 | 预防门 |
|---|---|---|---|---|
| 1 | 8pt 小字、宋体与 Arial 混排仍「全绿」交付 | 只跑 validate 结构门；没显式传字号/字体门；把宿主机检 8pt 兜底当设计目标 | 用生成脚本统一字体/字号；跑 `check_typography.py --min-size-pt 14 --font 微软雅黑`；正文图注分层达标 | 机检三道必跑；Brief 验收表加「正文 ≥14pt、字体白名单」；模板任务跑 conformance |
| 2 | 标题 28pt 反而比正文小/层级颠倒 | 字号手写；未按 role 设字号；旧门只查全局下限不查上界 | 从契约 `levels[].sizePt` 取值；shape 打 `sp:<role>`；跑 `check_template_conformance.py --contract` | 模板任务必须打 `sp:<role>` + conformance 门；无模板时标题:正文 ≥1.8:1 视觉门 |
| 3 | 字号/字体与模板不符，模板规范明明写着 | 只跑了 `template_thumbnails.py` 看缩略图，没读模板页文字；`template_spec.py` 读了却未落进脚本 | 先跑 `template_spec.py <模板.pptx> --json`，从 `levelRules[]` 取字段；再出缩略图看版式 | SKILL §5 模板三件事：读规范 → 看版式 → VI Build；契约任务 `ppts_contract` 必须 parsed |
| 4 | 模板的封面/目录/结尾页被重设计，品牌味没了 | VI Build 把框架页当普通页重画；或换成空白 Presentation 起步 | 保留框架页原样；仅新增内容页；用 `template_thumbnails.py --grid` 逐页认角色，新页复用同版式 | VI 验收标准：框架页完整、logo 位不丢；重设计需用户明确要求 |
| 5 | logo/母版元素丢失或每页重复错位 | 用空白演示替换模板；母版行为公共 API 保不住却没报告 | 以模板 .pptx 为基底；母版行为无法保留时报告局限并征得近似方案同意 | 生成脚本以模板为输入；交付说明写明局限；PNG 逐页查 logo 位 |
| 6 | 文字溢出/文本重叠/文本框裁切 | 文案超版式槽位上限；坐标靠猜；自动缩字被关/没关；字号估算没算行距 | 按 `max_chars` 改写文案或换容量更大的版式/拆页；Build Mode 按几何预算（`ppts_vi/budget.py` 口径） | 模板包 strict 预检（NEEDS_REVISION 不落盘）；Build Mode 渲染 PNG 查溢出/重叠；文本框 auto_size=NONE、word_wrap=True |
| 7 | 图表 6+ 类目、标签挤成斜排、读者看不懂 | 把原始明细直接上图；未合并/Top N；没选横向条形 | 合并/Top N/改横向条形；类目 ≤6；标签不斜排；换 `table` 或拆页 | 数据页决策树 + 图表验收清单（[data-and-charts.md](data-and-charts.md)）；`chart-takeaway` 槽位上限 |
| 8 | 图表是一张截图/整页图片，用户改不了数据 | 为省事贴图；或引擎图型不支持时直接截图 | 用原生 chart 或 `svg_chart()`（查 warnings）；不支持的图型退到自绘示意并标非精确数据；改 CSV/Excel 读取 | 「能原生不落图」三级；可编辑性验收（editable_ratio）；审计截图冒充 |
| 9 | 双轴/组合图硬造，相关关系误导 | 引擎不支持双轴却硬拼两个系列；或两个量纲硬同图 | 拆两张并列小图，或指数化到 100 再同图；图注写明处理；相关不写因果 | 防坑清单 #4/#13；大纲阶段就定图型 |
| 10 | 模板包反复 NEEDS_REVISION，越改越超限 | 没读报告里的 `fix`/`budget_issues`，只删字或换 layout 碰运气；超 3 轮仍绕过 | 按 `budget_issues[].fix` 和 `pages[].issues[].fix` 改文案/换 goal/layout；严禁缩字号；≤3 轮后停下让用户处理 | strict 退出码 2=NEEDS_REVISION；`vi_build.py --check-only` 先预检；不绕过 |
| 11 | 大纲未确认就生成，或确认后改版丢页/串页 | 忽略 outline 闸门；重交大纲随手改页 id | 提交 `ppts_task action=outline` 后立即停；确认后核对 `confirmedOutlineVersion`；改内容保留页 id | 任务流 outline 闸门；回归 B5「只改第 2 页」；页 id 唯一性校验 |
| 12 | 渲染链缺失时静默跳过视觉门并宣告交付 | 没有 soffice/pdftoppm 就把「机检 PASS」当交付；或只重开文件不看 PNG | 按降级协议：先引导安装；装不了则机检+重开校验，并在交付说明写 `BLOCKED: 视觉验收不可用` | 交付前必跑 `ppts_render`/`render_pptx.py`；缺失时禁止静默跳过；回归 B6 也要渲染 |
| 13 | 用户没提动效，交付里却多了切换/动画 | 把「内容适合动画」当触发条件；或默认加 fade | 默认纯静态；只有 Brief 明确「要切换/要动效/GIF/自动翻页」才启用 Phase 0/1，并在验收表加 R-n | 混合交付触发硬规则；`add_transitions.py` 后处理需留痕 |
| 14 | 备注没写/只写了部分页/写完没验证 | Brief 没捕获备注需求；视觉门看不到 notes 就以为验证了；加删页后 notes 错位 | 用 `ppts_speaker_notes`（或 `add_speaker_notes.py --notes notes.json`）逐页写入；重开 PPTX 断言每页 notes 非空；核对页数 | 交付级默认写备注；B3 回归；notes 写入后结构校验 + 重开读 notes |
| 15 | 图片来源不明、无许可、或生成图冒充事实照片 | 跳过了图片三级通道；检索图没记来源；把生成图当产品/人物实拍 | 首选用户素材；检索图记录「文件→来源 URL→许可→作者」；生成只用于插画，事实类不生成；不明来源不用 | 交付包「图片来源清单」；验收表 R-n「图片来源合规」；material 通道 ready 回报 |
| 16 | 重建线整页贴图 / 三轮后仍有差异却称「已复刻」 | 用截图当可编辑内容；对账表缺项；差异未如实列出 | 按重建线做元素盘点→原生重建→逐元素对账；残留差异逐项列出（字体/图形/渐变差异） | 重建线红线（无整页贴图）；B7 回归；交付附对账表 |
| 17 | HTML 中间态穿帮/结尾无定格/动画元素闪烁 | 动效元素无入场/退场设计；截图时刻落在中间态；循环无停顿 | 元素有入有出或定格收尾；截指定时刻帧自查；结尾留定格；重要信息静帧可读 | HTML 各形态交付 checklist；`shot.js` 指定毫秒截图自查 |
| 18 | 换主题/套模板后内容丢失或中途换风格 | 先定皮肤再改内容；同一 deck 混用两套模板；改色只改了部分页 | 先定内容大纲再选模板；同一 deck 一套主题贯穿；用户模板包改色只影响新内容页（框架原型不变） | 视觉方向锁定；模板包 outline 同一 pack；改色后 conformance + 渲染验收 |
| 19 | 内置/自定义模板包任务调 `ppts_contract` 卡在 missing/ambiguous | 把模板 2.0 包当「未转换上传模板」走契约路径 | 内置/自定义包：`ppts_templates action=detail` 拿 `pack`（frameworkSlots/headerSlots/layouts）→ 写带 slots 的 outline → 宿主 `vi_build`；只有**未转换上传模板**才走 `ppts_contract` | SKILL §5 三路分流；模板包工单 `ppts_job action=plan` 重提带 slots 大纲 |
| 20 | 每页都是「标题 + 项目符号」，同级并列无重点 | 大纲没写行动标题/结论；版式不换；要点不分组 | 用 storyline 的行动标题 + assertion-evidence；>6 条拆栏/卡片/表格/图示；相邻同 family 换 variant；高密度后接呼吸页 | 大纲阶段行动标题自检；模板路由 variant 轮换；视觉门查重复版式 |

## 与验收/回归的衔接

- **issue 记录格式**（沿用 [review-and-delivery.md](review-and-delivery.md)）：`状态 / 需求 R-n / 页码与元素 / 原因 / 动作`；每条 MUST 要配 PNG 可观察证据。
- **方向性失败**（参考迁移、图片策略、构图、层级、页面架构）回到对应决策层修，不用局部修补糊弄；表中 1/2/3/7/8/9/10/20 多属方向性或规则性失败。
- **回归集 B1–B10** 对号入座：#1↔B1、#3/#4↔B2、#14↔B3、#15↔B4、#11↔B5、#12↔B6、#16↔B7、#13↔B8、#17↔B9、#8↔B1、#9↔B1；发版前固定跑一遍并对比基线（见 [regression-briefs.md](../../../docs/benchmarks/regression-briefs.md)）。
- 案例持续补充：每遇一个「机检没抓到但视觉门抓到」的问题，补一行到此表，并判断能否上升为脚本检查项（脚本真源见 [scripts-reference.md](scripts-reference.md)）。

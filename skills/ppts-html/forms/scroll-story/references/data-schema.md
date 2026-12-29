# scroll-story 数据 schema（ppts-data）

> 所属形态：[../SKILL.md](../SKILL.md)｜模板：[../assets/template.html](../assets/template.html)
> 数据写入模板末尾的 `<script type="application/json" id="ppts-data">`；渲染器只读这块 JSON，不读其它数据源。

## 字段表

### 顶层

| 字段 | 类型 | 必填 | 默认 | 约束 / 判定口径 |
|---|---|---|---|---|
| `meta` | object | 是 | — | 见下 |
| `scenes` | array | 是 | — | 4–8 项；少于 3 项改用 slide-deck，多于 8 项合并章节 |
| `ending` | object | 是 | — | `{kicker, title, points[], note}`；`points` 固定 3 条结论句 |

### meta

| 字段 | 类型 | 必填 | 约束 / 说明 |
|---|---|---|---|
| `title` | string | 是 | ≤24 字；含「：」时冒号后内容在首屏渲染为第二行主色标题；同时用作 `<title>` |
| `subtitle` | string | 否 | ≤60 字；首屏副标题 |
| `kicker` | string | 否 | 首屏眉题，如 `"年度复盘 · 2026"` |
| `lang` | string | 否 | 约定 `"zh-CN"`（文档 `<html lang>` 需同步） |
| `readMinutes` | number | 否 | 阅读时长（分钟），首屏 meta 行显示「阅读约 N 分钟」 |
| `asOf` | string | 否 | 数据截至，如 `"2026-12"` |
| `takeaway` | string | 是 | 全文主结论，一句 ≤50 字，首屏强调框 |
| `theme` | string | 否 | `"paper"`（模板内置）；换色改模板 `:root` 的 `--bg/--ink/--primary/--accent` |
| `sources` | array | 是 | `[{label, note, asOf}]`；与图注口径一致，渲染在收束页脚注区 |

### scenes[]

| 字段 | 类型 | 必填 | 约束 / 说明 |
|---|---|---|---|
| `id` | string | 是 | 唯一，`a-z0-9-`；用作 DOM `id` 与 `#<scene-id>` 深链；禁用 `hero`/`ending`/`story-flow` |
| `chapter` | string | 是 | 两位序号 `"01"`…，连续；缺失时模板按序号补 |
| `nav` | string | 否 | 章节点短标签（2–4 字）；缺省取 `title` |
| `title` | string | 是 | 章题，用结论句（≤24 字），不用「本章介绍」式主题词 |
| `lead` | string | 否 | 导语 ≤80 字 |
| `layout` | string | 否 | 枚举 `sticky-side`（默认，需 `visual`）｜`card-stack`（无图，2–3 张卡最合适） |
| `visualSide` | string | 否 | `left`（默认）｜`right`；与文字列对调 |
| `visual` | object | sticky-side 必填 | `{type, data, caption}`，见下 |
| `steps` | array | 是 | 2–5 项，见下 |
| `takeaway` | string | 是 | 本屏结论 ≤40 字；静态终帧必须可读（始终在 DOM） |

### visual

| 字段 | 类型 | 必填 | 约束 / 说明 |
|---|---|---|---|
| `type` | string | 是 | 枚举 `svg-chart`（手写柱状图）｜`svg-diagram`（纵向流程图）；未知类型按 `svg-chart` 降级 |
| `caption` | string | 是 | 图注，必须含样本量/口径/来源，如「图 1 · 每周 40 小时去向；样本 n=36」 |
| `data`（svg-chart） | object | 是 | `{kind:"bar", labels[], values[], unit, aria}`；labels/values 等长，建议 4–5 组；`unit` 例 `"小时/周/人"` 或 `"%"`；`aria` 是一句话读屏摘要 |
| `data`（svg-diagram） | object | 是 | `{nodes:[{label, note?}], aria}`；建议 3–5 个节点；`label` 2–6 字，`note` ≤20 字 |

柱状图刻度由渲染器按 `values` 最大值自动取 nice 步长（4 档）；最高的柱默认强调色；高亮哪根柱由步骤的 `focus` 决定。

### steps[]

| 字段 | 类型 | 必填 | 约束 / 说明 |
|---|---|---|---|
| `state` | string | 否 | 状态名（`step-1`…）；缺省按序号；用于 `scene[data-state]` 与 `__ppts.setState({state})` |
| `focus` | number | 否 | 0 基图形元素下标：柱状图=第几根柱，流程图=第几个节点；`-1` 表示不高亮；缺省按步骤序号 |
| `text` | string | sticky-side 是 | ≤90 字；允许 `<b>` 高亮关键词（不开放其它标签）；不建议整句加粗 |
| `title` | string | card-stack 是 | 卡片标题 ≤14 字；card-stack 里 `text` 为正文 ≤70 字 |

## 完整示例（与模板默认数据一致）

```json
{
  "meta": {
    "title": "从工具到习惯：AI 落地的 180 天",
    "subtitle": "一家 40 人产品团队的 6 个月复盘：我们怎么把重复劳动交给流程，又把省下来的时间还给客户。",
    "kicker": "年度复盘 · 2026",
    "lang": "zh-CN",
    "readMinutes": 6,
    "asOf": "2026-12",
    "takeaway": "真正的提效来自流程重写，而不是多装一个工具。",
    "theme": "paper",
    "sources": [
      { "label": "内部工时日志", "note": "2026-03 / 2026-09 · n=36", "asOf": "2026-12" },
      { "label": "周报系统导出", "note": "2026-04–2026-10", "asOf": "2026-12" },
      { "label": "客户访谈记录", "note": "2026-05–2026-11 · 41 场", "asOf": "2026-12" }
    ]
  },
  "scenes": [
    {
      "id": "gap", "chapter": "01", "nav": "缺口",
      "title": "先看见问题：忙，不等于产出",
      "lead": "我们用两周时间记录了 36 位同事的工时日志。结果不意外：真正用于客户与方案的时间，不到三成。",
      "layout": "sticky-side", "visualSide": "left",
      "visual": {
        "type": "svg-chart",
        "data": {
          "kind": "bar",
          "labels": ["会议", "重复劳动", "等待确认", "有效产出"],
          "values": [11.5, 12.4, 4.2, 11.9],
          "unit": "小时/周/人",
          "aria": "每周 40 小时的构成：会议 11.5 小时、重复劳动 12.4 小时、等待确认 4.2 小时、有效产出 11.9 小时"
        },
        "caption": "图 1 · 每周 40 小时的去向；样本：40 人产品团队 2026-03 工时日志（n=36）"
      },
      "steps": [
        { "state": "step-1", "focus": 0, "text": "一次需求评审要排 3 次会：<b>对齐、过稿、再确认</b>。" },
        { "state": "step-2", "focus": 1, "text": "周报、纪要、数据汇总——<b>重复劳动每周吃掉 12.4 小时</b>，占 31%。" },
        { "state": "step-3", "focus": 3, "text": "真正用于客户访谈与方案打磨的时间，<b>不到 30%</b>。" }
      ],
      "takeaway": "重复劳动占去 31% 的工时，是第一个缺口。"
    },
    {
      "id": "flow", "chapter": "02", "nav": "流程",
      "title": "把重复交给流程，而不是交给加班",
      "lead": "我们没有换工具，而是把「写周报」这件事重写成四步流程：每个节点只做一件能被检查的事。",
      "layout": "sticky-side", "visualSide": "right",
      "visual": {
        "type": "svg-diagram",
        "data": {
          "nodes": [
            { "label": "数据源", "note": "工单、CRM、日历三个接口" },
            { "label": "抽取与汇总", "note": "按模板字段自动汇总" },
            { "label": "AI 起草", "note": "标注未核对项与缺口" },
            { "label": "人工复核", "note": "有一票否决权，数据不新鲜不出稿" }
          ],
          "aria": "周报生成流程：数据源 → 抽取与汇总 → AI 起草 → 人工复核"
        },
        "caption": "图 2 · 周报生成流程：机器做起草，人做判断"
      },
      "steps": [
        { "state": "step-1", "focus": 0, "text": "先改输入：<b>只保留三个数据源</b>，别让工具读整座仓库。" },
        { "state": "step-2", "focus": 1, "text": "再改分工：<b>机器起草、人做判断</b>，初稿必须标注未核对项。" },
        { "state": "step-3", "focus": 3, "text": "最后定门槛：<b>数据不新鲜不出稿</b>，复核人可以直接退回。" }
      ],
      "takeaway": "把「写周报」重写成 4 步流程，平均 26 分钟降到 6 分钟。"
    },
    {
      "id": "habit", "chapter": "03", "nav": "习惯",
      "title": "习惯比工具更难，也更值钱",
      "lead": "前两周，使用率只有 18%。我们没有加培训，而是改了三个小规则。",
      "layout": "card-stack",
      "steps": [
        { "state": "step-1", "title": "先让 AI 过一遍", "text": "前 30 天只考核一个动作：任何交付物提交前，先让 AI 过一遍，并留下核对记录。" },
        { "state": "step-2", "title": "允许它被退回", "text": "给复核人「打回权」：草稿不合格就退回，并写清原因；退回不是失败，是训练材料。" },
        { "state": "step-3", "title": "每周晒一次省时账", "text": "把省下的分钟数写进周会开场，让收益可见；第 6 周使用率升到 79%。" }
      ],
      "takeaway": "习惯不是培训出来的，是被流程和反馈养出来的。"
    },
    {
      "id": "where", "chapter": "04", "nav": "去向",
      "title": "省下来的时间，去了哪里",
      "lead": "每月省出 320 小时。我们没有把它变成裁员名单，而是还给了客户。",
      "layout": "sticky-side", "visualSide": "left",
      "visual": {
        "type": "svg-chart",
        "data": {
          "kind": "bar",
          "labels": ["客户访谈", "方案打磨", "团队复盘", "培训沉淀"],
          "values": [64, 20, 10, 6],
          "unit": "%",
          "aria": "每月省出时间的去向：客户访谈 64%、方案打磨 20%、团队复盘 10%、培训沉淀 6%"
        },
        "caption": "图 3 · 每月省出 320 小时的去向；来源：团队工时台账 2026-09–2026-11"
      },
      "steps": [
        { "state": "step-1", "focus": -1, "text": "每月省出 <b>320 小时</b>，相当于多出 2 名全职同事。" },
        { "state": "step-2", "focus": 0, "text": "其中 <b>64% 回到客户访谈</b>——不是用来少招人，而是用来多听客户。" }
      ],
      "takeaway": "省下来的时间没有变成裁员，而是变成了 41 场新增客户访谈。"
    }
  ],
  "ending": {
    "kicker": "写在最后",
    "title": "把省下的时间，还给客户",
    "points": [
      "先量出重复劳动，再谈工具。",
      "流程写进系统，习惯才留得下来。",
      "省下的时间要有去处，否则会被新会议填满。"
    ],
    "note": "方法：工时日志（n=36）＋ 6 个月周报耗时对比；样本仅代表本团队，不构成行业结论。"
  }
}
```

## 替换清单（从示例改成真实内容时逐项过）

1. `meta.title/subtitle/kicker/asOf/takeaway/sources` 全换；标题的「：」决定首屏两行排版。
2. `scenes` 增删到 4–8 项；每项改 `id/chapter/nav/title/lead`；`id` 保持唯一。
3. `visual.data` 的 labels/values/unit/aria 与 `caption` 同步替换；柱数保持 4–5 个，数值与 takeaway 对得上。
4. `steps` 的 `focus` 指向正确的柱/节点（`-1` 为不高亮）；`text` 里的 `<b>` 只保留 1–2 处。
5. `ending` 的标题与 3 条结论写「所以呢/下一步」，`note` 写方法与局限。
6. 预览三张：`#p=1`、任一中间章、`#p=<总页数>`（收束）。

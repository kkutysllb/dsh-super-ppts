# data-dashboard 数据 schema（ppts-data）

> 所属形态：[../SKILL.md](../SKILL.md)｜模板：[../assets/template.html](../assets/template.html)
> 数据写入模板末尾的 `<script type="application/json" id="ppts-data">`；模板只读这一块，改数据即可换主题内容，改色改 `:root` 变量。

## 字段表

### meta / filters

| 字段 | 类型 | 必填 | 约束 / 判定口径 |
|---|---|---|---|
| `meta.title` | string | 是 | 对象 + 时间（≤20 字），页眉 `<h1>` 与 `<title>` |
| `meta.subtitle` | string | 否 | 业务/副题，显示为眉题（模板示例填了「订阅业务 · 截至 12-20」） |
| `meta.asOf` | string | 是 | 数据截止；页眉 chip 显示 |
| `meta.theme` | string | 否 | `"dark-board"`（内置深色） |
| `meta.sourceLine` | string | 是 | 一句口径（分母/单位/是否含试用），页脚常显；保持 ≤40 字避免换行 |
| `meta.sources[]` | array | 是 | `{label, note}`；页脚列 label，note 供说明口径 |
| `meta.pages[]` | array | 是 | `{id, title}`；顺序即分页顺序；建议 2 页 |
| `filters.timeRanges[]` | array | 是 | `{id, label, default?}`；≥2 项；`id` 同时作为 `byRange` 的键 |

### kpis[]

| 字段 | 类型 | 必填 | 约束 / 判定口径 |
|---|---|---|---|
| `id` | string | 是 | 唯一；用于 `data-kpi` 与首次数值动画起点记录 |
| `label / unit` | string | 是 | 指标名 ≤8 字；单位（万元/个/元/团队/月/%） |
| `digits` | number | 是 | 展示小数位（1=一位小数，0=整数）；目标值若为整数按整数显示 |
| `deltaLabel` | string｜object | 是 | 字符串，或按范围映射 `{q4:"环比", y2026:"同比"}` |
| `focus` | string | 否 | 覆盖聚焦键（缺省用 `id`）；与 `charts[].focus` 对应 |
| `byRange.<rangeId>` | object | 是 | 每个 `timeRanges[].id` 都要有一份：`{value, prev, deltaText, deltaDir, deltaGood?, target?, spark[]}` |
| `deltaDir / deltaGood` | enum / bool | deltaDir 是 | `up`/`down`/`flat`；`deltaGood` true=好（绿）false=坏（红），缺省 up→好、down→坏；下降是好事（流失率）必须显式 true |
| `deltaText` | string | 是 | 带符号与单位（`"+12.8%"`、`"-0.6 pt"`）；与 `value`/`prev` 一致（四舍五入到标注位数） |
| `target` | object | 否 | `{value, pct}`；`pct = value/target.value×100`（±0.1）；缺省显示「关键指标」占位 |
| `spark` | number[] | 否 | 8–13 点，末值 = `value`；只示形，无坐标轴 |

### 数据集段（按 `charts[].dataset` 取键）

| 段 | 字段 | 约束 / 判定口径 |
|---|---|---|
| `series.<id>` | `byRange.<rangeId>.{category[], series:[{name, values[], kind}]}` | `kind` = `"line"`（实线，第一系列带面积）或 `"line-dashed"`（目标虚线）；vals 长度 = category 长度；y 轴自动取 nice 刻度（4–6 条） |
| `bars.<id>` | `{unit, byRange:{<rangeId>:{labels[], values[]}}}` | 单系列、非负、4–5 组；峰值柱自动用强调色；数值标柱顶（一位小数） |
| `donut.<id>` | `byRange.<rangeId>.{center:{label, value, unit}, items:[{label, value}]}` | items 为占比（%），合计 100±0.1；3–4 项；`center.value` 是当前 MRR 显示串 |
| `tables.<id>` | `{columns[], rows[][]}` | 第一列文本、其余右对齐；最后一列单元格以 `+`/`-` 开头自动绿/红加粗；行数 ≤5 |

### charts[] / insights[]

| 字段 | 类型 | 必填 | 约束 / 判定口径 |
|---|---|---|---|
| `charts[].id` | string | 是 | 唯一；用于 `data-chart` 与 `data-canvas` |
| `charts[].page` | number | 是 | 0 基页码，对应 `meta.pages` 下标 |
| `charts[].type` | enum | 是 | `line` / `bar` / `donut` / `table`；与 `dataset` 指向的数据段类型匹配 |
| `charts[].dataset` | string | 是 | `line`→`series` 键；`bar`→`bars` 键；`donut`→`donut` 键；`table`→`tables` 键 |
| `charts[].span` | number | 是 | 12 列栅格的列跨度；每页 2 张且合计 12（8+4、7+5） |
| `charts[].takeaway` | string｜object | 是 | 结论句（带数字/含义），可写成 `{q4:"…", y2026:"…"}` 随筛选切换 |
| `charts[].source` | string | 是 | 图注来源，如「财务月结表」；必须真实对应数据 |
| `charts[].unit` | string | 否 | 柱图右上角「单位：万元」之类 |
| `charts[].focus` | string | 否 | 聚焦键；与某 KPI 的 `focus/id` 相同则聚焦该 KPI 时此图保持 100%，其余图降 55% |
| `insights[].page` | number | 是 | 0 基页码 |
| `insights[].tag` | string | 是 | 短标签（增长/效率/风险/渠道），2 字最佳；黄底黑字不超过 1 个标签宽度 |
| `insights[].text` | string｜object | 是 | 一句带数字的判断，≤28 字为宜（卡片两行内）；可按范围给映射 |
| `insights[].evidence` | string | 是 | 依据的数据集/图，写成「新增 MRR 来源 × 套餐构成」 |

## 一致性校验（交付前手算一遍）

1. `deltaText` 与 `value/prev` 同号同量级：`(328.4−291.2)/291.2=+12.77% → "+12.8%"`；流失率用百分点写 `"-0.6 pt"` 不写百分比。
2. 环图合计 100；柱合计 = 文案净新增：q4 柱 `18.4+9.2+5.1+3.1+1.4=37.2` = `328.4−291.2`；y2026 柱合计 77.4 = `328.4−251.0`。
3. `target.pct`：`328.4/350=93.83 → 93.8`；`1284/1400=91.71 → 91.7`；`2558/2600=98.38 → 98.4`。
4. 套餐明细与环图自洽：团队版 462 个、ARPU 3838 元 → 177.3 万元 ≈ 54%×328.4；三档团队数合计 1284 = KPI。
5. 每页 span 合计 12、洞察 2–3 条；洞察里的数字能在图/表里找到。

## 完整示例（与模板默认数据一致，可直接整体替换）

```json
{
  "meta": {
    "title": "2026 Q4 增长看板",
    "subtitle": "订阅业务 · 截至 12-20",
    "asOf": "2026-12-20",
    "theme": "dark-board",
    "sourceLine": "口径：付费口径 = 有效订阅，不含试用；金额单位：万元",
    "sources": [
      { "label": "财务月结表", "note": "MRR / 目标" },
      { "label": "计费系统", "note": "套餐与团队数" },
      { "label": "渠道归因报表", "note": "新增 MRR 来源" }
    ],
    "pages": [
      { "id": "overview", "title": "经营总览" },
      { "id": "detail", "title": "增长拆解" }
    ]
  },
  "filters": {
    "timeRanges": [
      { "id": "q4", "label": "Q4", "default": true },
      { "id": "y2026", "label": "2026 全年" }
    ]
  },
  "kpis": [
    {
      "id": "mrr", "label": "月经常性收入", "unit": "万元", "digits": 1,
      "deltaLabel": { "q4": "环比", "y2026": "同比" },
      "byRange": {
        "q4": { "value": 328.4, "prev": 291.2, "deltaText": "+12.8%", "deltaDir": "up", "deltaGood": true, "target": { "value": 350, "pct": 93.8 }, "spark": [289, 297, 305, 312, 318, 321, 325, 328.4] },
        "y2026": { "value": 328.4, "prev": 251.0, "deltaText": "+30.9%", "deltaDir": "up", "deltaGood": true, "target": { "value": 350, "pct": 93.8 }, "spark": [251, 258, 264, 271, 279, 285, 291, 299, 306, 312, 321, 328.4] }
      }
    },
    {
      "id": "paidTeams", "label": "付费团队数", "unit": "个", "digits": 0,
      "deltaLabel": { "q4": "环比", "y2026": "同比" },
      "byRange": {
        "q4": { "value": 1284, "prev": 1152, "deltaText": "+11.5%", "deltaDir": "up", "deltaGood": true, "target": { "value": 1400, "pct": 91.7 }, "spark": [1152, 1170, 1198, 1226, 1248, 1262, 1274, 1284] },
        "y2026": { "value": 1284, "prev": 964, "deltaText": "+33.2%", "deltaDir": "up", "deltaGood": true, "target": { "value": 1400, "pct": 91.7 }, "spark": [964, 990, 1018, 1048, 1076, 1108, 1140, 1176, 1210, 1236, 1258, 1284] }
      }
    },
    {
      "id": "arpu", "label": "ARPU", "unit": "元/团队/月", "digits": 0,
      "deltaLabel": { "q4": "环比", "y2026": "同比" },
      "byRange": {
        "q4": { "value": 2558, "prev": 2527, "deltaText": "+1.2%", "deltaDir": "up", "deltaGood": true, "target": { "value": 2600, "pct": 98.4 }, "spark": [2505, 2512, 2518, 2527, 2534, 2542, 2550, 2558] },
        "y2026": { "value": 2558, "prev": 2604, "deltaText": "-1.8%", "deltaDir": "down", "deltaGood": false, "target": { "value": 2600, "pct": 98.4 }, "spark": [2604, 2596, 2588, 2580, 2572, 2566, 2560, 2552, 2546, 2544, 2548, 2558] }
      }
    },
    {
      "id": "churn", "label": "团队流失率", "unit": "%", "digits": 1,
      "deltaLabel": { "q4": "环比", "y2026": "同比" },
      "byRange": {
        "q4": { "value": 2.1, "prev": 2.7, "deltaText": "-0.6 pt", "deltaDir": "down", "deltaGood": true, "spark": [2.7, 2.6, 2.5, 2.4, 2.3, 2.2, 2.2, 2.1] },
        "y2026": { "value": 2.1, "prev": 3.4, "deltaText": "-1.3 pt", "deltaDir": "down", "deltaGood": true, "spark": [3.4, 3.3, 3.1, 3.0, 2.9, 2.8, 2.7, 2.6, 2.5, 2.4, 2.2, 2.1] }
      }
    }
  ],
  "series": {
    "mrrTrend": {
      "byRange": {
        "q4": {
          "category": ["10月", "11月", "12月"],
          "series": [
            { "name": "实际", "values": [305, 318, 328.4], "kind": "line" },
            { "name": "目标", "values": [316.7, 333.3, 350], "kind": "line-dashed" }
          ]
        },
        "y2026": {
          "category": ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
          "series": [
            { "name": "实际", "values": [251, 258, 264, 271, 279, 285, 291, 299, 306, 312, 321, 328.4], "kind": "line" },
            { "name": "目标", "values": [260, 266, 272, 278, 284, 290, 296, 302, 308, 320, 335, 350], "kind": "line-dashed" }
          ]
        }
      }
    }
  },
  "bars": {
    "channels": {
      "unit": "万元",
      "byRange": {
        "q4": { "labels": ["团队版", "专业版", "渠道合作", "内容获客", "老客增购"], "values": [18.4, 9.2, 5.1, 3.1, 1.4] },
        "y2026": { "labels": ["团队版", "专业版", "渠道合作", "内容获客", "老客增购"], "values": [38.6, 19.2, 10.4, 6.0, 3.2] }
      }
    }
  },
  "donut": {
    "planMix": {
      "byRange": {
        "q4": {
          "center": { "label": "12月 MRR", "value": "328.4", "unit": "万元" },
          "items": [{ "label": "团队版", "value": 54 }, { "label": "专业版", "value": 31 }, { "label": "基础版", "value": 15 }]
        },
        "y2026": {
          "center": { "label": "12月 MRR", "value": "328.4", "unit": "万元" },
          "items": [{ "label": "团队版", "value": 48 }, { "label": "专业版", "value": 33 }, { "label": "基础版", "value": 19 }]
        }
      }
    }
  },
  "tables": {
    "planDetail": {
      "columns": ["套餐", "付费团队", "收入占比", "ARPU（元）", "环比"],
      "rows": [
        ["团队版", "462", "54%", "3,838", "+4.1%"],
        ["专业版", "498", "31%", "2,044", "+2.3%"],
        ["基础版", "324", "15%", "1,522", "-1.2%"]
      ]
    }
  },
  "charts": [
    {
      "id": "mrrTrend", "page": 0, "title": "MRR 趋势", "type": "line", "dataset": "mrrTrend", "span": 8,
      "takeaway": { "q4": "连续 3 个月环比正增长，12 月距目标还差 6.2%", "y2026": "全年增长 30.9%，12 月完成目标的 93.8%" },
      "source": "财务月结表", "unit": "万元", "focus": "mrr"
    },
    {
      "id": "planMix", "page": 0, "title": "套餐收入构成", "type": "donut", "dataset": "planMix", "span": 4,
      "takeaway": { "q4": "团队版贡献 54% 收入，仍是基本盘", "y2026": "全年平均：团队版 48%，专业版 33%" },
      "source": "计费系统", "focus": "mrr"
    },
    {
      "id": "channelBar", "page": 1, "title": "新增 MRR 来源", "type": "bar", "dataset": "channels", "span": 7,
      "takeaway": { "q4": "团队版贡献 49% 的净新增，渠道合作是第二曲线", "y2026": "全年净新增 77.4 万元，团队版占一半" },
      "source": "渠道归因报表", "unit": "万元", "focus": "mrr"
    },
    {
      "id": "planDetail", "page": 1, "title": "套餐明细", "type": "table", "dataset": "planDetail", "span": 5,
      "takeaway": { "q4": "团队版 ARPU 最高，基础版环比下滑 1.2%", "y2026": "三档套餐结构稳定，基础版仍是流失主要来源" },
      "source": "计费系统", "focus": "paidTeams"
    }
  ],
  "insights": [
    { "page": 0, "tag": "增长", "text": { "q4": "团队版净新增 18.4 万元，占 Q4 净增的 49%", "y2026": "全年净新增 77.4 万元，团队版贡献一半" }, "evidence": "新增 MRR 来源 × 套餐构成" },
    { "page": 0, "tag": "效率", "text": { "q4": "ARPU 环比 +1.2%，主要由团队版提价贡献", "y2026": "ARPU 同比 -1.8%，套餐结构下移拖累" }, "evidence": "ARPU × 套餐明细" },
    { "page": 0, "tag": "风险", "text": { "q4": "基础版收入占比 15%，环比 -1.2%", "y2026": "基础版全年占比 19%，流失需持续关注" }, "evidence": "套餐明细 × 流失率" },
    { "page": 1, "tag": "渠道", "text": { "q4": "渠道合作贡献 5.1 万元，排名第三", "y2026": "渠道合作全年 10.4 万元，占比 13%" }, "evidence": "渠道归因报表" },
    { "page": 1, "tag": "效率", "text": { "q4": "团队版 ARPU 3,838 元，环比 +4.1%", "y2026": "团队版 ARPU 全年提升 4.1%" }, "evidence": "计费系统" },
    { "page": 1, "tag": "风险", "text": { "q4": "基础版 ARPU 环比 -1.2%，需关注降级流向", "y2026": "基础版全年收入占比 19%，高于年底 15%" }, "evidence": "套餐明细" }
  ]
}
```

## 替换清单

1. `meta`：改标题/副题/`asOf`/`sourceLine`/`sources`/`pages`；两页各写一句主题（总览=增长从哪来；拆解=渠道与套餐结构）。
2. `filters.timeRanges`：保留两个范围并把 `id`（如 `q4`/`y2026`）贯穿到所有 `byRange`；改名时全局替换。
3. `kpis[]`：四个指标各自两个范围的值、`prev`、`deltaText`、`deltaDir`、`deltaGood`、`target`、`spark`；逐条按上节公式重算。
4. `series/bars/donut/tables`：先落数据再写 `charts[]` 的 `takeaway` 与 `source`；`dataset` 键名一致；每页 span 合计 12。
5. `insights[]`：每页 2–3 条，`text` 写两个范围的版本；`evidence` 指回具体图/数据集；删掉与数据不符的洞察。
6. 预览至少三张：`#p=1`、`#p=1&range=<第二范围>`、`#p=2`；逐张核对数字与溢出。

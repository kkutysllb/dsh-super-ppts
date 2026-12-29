# 内置图标库资产说明（NOTICE）

- **来源**：Lucide（[lucide-static@0.468.0](https://unpkg.com/lucide-static@0.468.0/)），从 unpkg
  （失败回退 jsDelivr）按白名单拉取 `icons/<name>.svg`；版本固定为 **0.468.0**（不随上游漂移）。
- **许可**：Lucide 主许可 ISC；部分源自 Feather 的图标为 MIT（Cole Bemis）。两份许可全文见同目录
  `LICENSE`。
- **筛选范围**：12 个类目、231 个精选线性图标（见 `registry.json`）：
  business 商务 / data 数据 / tech 技术 / people 人员 / arrows 箭头 / status 状态 /
  media 媒体 / documents 文档 / layout 版式 / communication 沟通 / security 安全 / time 时间。
- **规范化**（写入 `svg/<name>.svg`）：
  - 去掉上游 XML 许可注释与 `class` 属性，去掉 `width`/`height`；
  - 统一头部：`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`；
  - 压缩为单行（以 `<svg` 开头、无外部引用/脚本/图片/`<use>`）。
- **检索元数据**：
  - 英文 tags 来自 `lucide-static@0.468.0/tags.json`（每个图标截取前 8 个）；
  - 额外英文关键词与中文概念别名在 `src/icons-aliases.ts`（`ZH_CONCEPTS` ≥ 120 个概念、
    `ICON_EXTRA_TAGS`）；运行时反演出每个图标的 `zh[]`；
  - `registry.json` 条目形状：`{ name, category, tags[], license }`。
- **体积**：SVG 约 73 KB + registry 约 43 KB（总计约 117 KB，预算 ≤ 400 KB）。
- **更新方法**（开发期）：修改 `src/icons.ts` 的 `ICONS_VERSION` 与白名单，从
  `https://unpkg.com/lucide-static@<版本>/icons/<name>.svg` 重新拉取并按上述规则规范化，
  重新生成 `registry.json` 后跑 `tests/tools-extra.test.mjs` 校验体积/外链/中文别名映射。
- **取用**：`ppts_icons({ query, limit })` 返回 `{ icons: [{ name, zh, tags, svg }], total }`；
  `svg` 可直接内联 HTML；PPTX 侧需先转 PNG（SVG 不能直接作为 python-pptx 形状）。
- **版权声明**：Lucide Contributors 2022；Feather 部分 © Cole Bemis 2013-present。

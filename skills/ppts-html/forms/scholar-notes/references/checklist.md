# 学霸笔记 · 质量检查清单

生成笔记后，逐项检查以下内容。

---

## 通用交付红线（两条模板，P0）

- [ ] 零外链：仅 Google Fonts（`display=swap`）且断网可降级；无 CDN 框架/图标字体
- [ ] 无 emoji 作图标；图标为内联 SVG sprite
- [ ] 终态静帧可读：动画/翻页结束后的静止画面信息完整
- [ ] 无重叠遮挡、无滚动条穿帮（正文不被便签/装饰压住）
- [ ] `prefers-reduced-motion` 降级：`write-in` 直接可见、翻页不做 3D 翻转
- [ ] hash 深链可用：刷新后保持当前页（Style B `#p=n`；Style A `#s=n`）

## P0 · 必须通过（两条模板通用）

- [ ] `<title>` 标签已替换为笔记标题（不含占位符）
- [ ] HTML 文件可在浏览器中正常打开；**断网打开**样式与图标仍完整（除 Google Fonts 渐进增强外零外链）
- [ ] 所有中文内容使用 `lang="zh-CN"`
- [ ] **没有使用 emoji 作为任何图标**；图标一律来自模板内联 SVG sprite（`<svg class="icon" aria-hidden="true"><use href="#i-…"/></svg>`），无外链图标字体
- [ ] **内容页纸的高度没有超过皮革封面的高度**（Style B 专项）

---

## Style A 专项检查

- [ ] 字体加载正常（Kalam, Patrick Hand, Zeyada）
- [ ] 图标为内联 SVG、无外链图标字体（Style A sprite 可用 id：`i-bug` / `i-alert-triangle` / `i-lightbulb` / `i-check` / `i-x` / `i-book-open` / `i-shield-alert` / `i-shield` / `i-lock` / `i-code` / `i-database` / `i-zap` / `i-search` / `i-user`；缺图标时手写等价 SVG symbol 追加进 sprite，不得引回图标字体）
- [ ] 螺旋装订孔正常显示
- [ ] 纸质背景（横线 + 红色装订线）正常显示
- [ ] 所有 `.write-in` 元素的 `animation-delay` 按顺序递增
- [ ] 便签 `.side-note` 位置合理，不遮挡正文
- [ ] 装饰图标不超过 3 个，且 opacity ≤ 0.15

---

## Style B 专项检查

- [ ] 字体加载正常（Kalam, Ma Shan Zheng, Zeyada）
- [ ] 图标为内联 SVG、无外链图标字体（Style B sprite 可用 id：`i-shield-flash` / `i-check` / `i-bomb` / `i-lock` / `i-skull` / `i-upload-cloud` / `i-database` / `i-forbid` / `i-close-circle` / `i-alert` / `i-server` / `i-terminal-box`；尺寸随父级 `font-size`、颜色随 `currentColor`）
- [ ] 皮革封面正常显示（棕色背景 + 金属环）
- [ ] 翻页交互正常（键盘←→ / 点击封面）
- [ ] 封面 `.page.cover` 有 `active` 类
- [ ] 内容页数量与 `totalPages` 变量一致
- [ ] 每个内容页都有 `data-page` 属性和 `.page-number`
- [ ] `.pages-container` 的 `min-height` 与 `.page` 的 `min-height` 一致

---

## P1 · 强烈建议

- [ ] 流程图 `.flow-box` / `.attack-chain` 箭头方向正确
- [ ] 对比框 `.compare-box` 新旧/正反标签颜色正确
- [ ] 代码术语使用 `.code-term` / `.key-term` 而非普通引号
- [ ] 便签颜色与内容语义匹配
- [ ] 咖啡渍不超过 2 个（Style A）

---

## P2 · 建议

- [ ] 整体内容节奏合理
- [ ] 段落之间有适当的间距
- [ ] 颜色使用一致（不要随意新增 CSS 变量）
- [ ] 响应式布局在移动端正常

---

## 常见问题

### Q: Style B 翻页不生效？
A: 检查是否引入了翻页 JavaScript，以及 `totalPages` 是否与实际页面数一致。

### Q: Style A 动画不生效？
A: 检查是否引入了底部的 JavaScript（IntersectionObserver + setTimeout）。

### Q: 字体不显示？
A: 检查 Google Fonts 链接是否正确，网络是否可达。

### Q: 内容超出封面高度？
A: 压缩精简内容，或拆分为多个页面。

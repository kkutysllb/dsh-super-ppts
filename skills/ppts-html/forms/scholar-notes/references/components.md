# 学霸笔记 · 组件手册

## 文字样式

| 类名 | 效果 | 用途 |
|------|------|------|
| `.highlight` | 黄色高亮背景 | 关键术语、重点概念 |
| `.highlight-pink` | 粉色高亮背景 | 危险操作、警告内容 |
| `.highlight-green` | 绿色高亮背景 | 正面信息、安全状态 |
| `.highlight-orange` | 橙色高亮背景 | 注意事项、待办 |
| `.red-text` | 红色加粗 | 强调、警告、关键词 |
| `.blue-text` | 蓝色 | 信息、术语、链接 |
| `.green-text` | 绿色 | 安全、正面、确认 |
| `.purple-text` | 紫色 | 技术、代码、工具 |
| `.orange-text` | 橙色加粗 | 数据、统计、注意 |
| `.code-term` | 等宽字体 + 下划线 | 代码术语、命令、变量名 |
| `.underline-wavy` | 红色波浪下划线 | 重点强调 |
| `.double-underline` | 红色双下划线 | 最高强调 |
| `.check-mark` | 绿色加粗 ✓ | 正确、通过 |
| `.cross-mark` | 红色加粗 ✗ | 错误、失败 |
| `.star-mark` | 红色星号 ★ | 重要标记 |

## 标签

```html
<span class="badge">红色标签</span>
<span class="badge blue">蓝色标签</span>
<span class="badge green">绿色标签</span>
<span class="badge purple">紫色标签</span>
<span class="badge orange">橙色标签</span>
```

## 代码块

```html
<div class="code-block">
  <span class="code-comment"># 注释</span>
  <span class="code-keyword">import</span> os
  <span class="code-string">"字符串"</span>
</div>
```

## 内联 SVG 图标（sprite）

**图标一律内联 SVG，不得外链图标字体；禁止使用 emoji 作为图标。**

模板 body 顶部已放内联 sprite（`<svg style="display:none">` 内的 `<symbol id="i-…">`）。使用方式（放在 `.notebook` 内）：

```html
<div class="doodle" style="top:80px;right:80px;font-size:2rem;transform:rotate(15deg);opacity:0.15;"><svg class="icon" aria-hidden="true"><use href="#i-bug"/></svg></div>
```

> 图标大小通过父级 `font-size` 控制（`.icon` 宽高为 `1em`），颜色继承父元素 `color`（`currentColor`）。

模板内置可用 id（lucide 风格手写等价）：

| 主题 | 内置 sprite id |
|------|----------------|
| 安全/漏洞 | `i-shield-alert` |
| Bug | `i-bug` |
| 锁/加密 | `i-lock` |
| 代码 | `i-code` |
| 盾牌/防御 | `i-shield` |
| 警告 | `i-alert-triangle` |
| 灯泡/想法 | `i-lightbulb` |
| 闪电/速度 | `i-zap` |
| 数据库 | `i-database` |
| 搜索 | `i-search` |
| 用户 | `i-user` |
| 书本/笔记 | `i-book-open` |
| 对勾 | `i-check` |
| 叉号 | `i-x` |

需要其它图标时：在模板 sprite 内手写一个等价 `<symbol id="i-xxx" viewBox="0 0 24 24">…</symbol>`（stroke 2、圆头，结构参考已有 symbol），正文用 `<use href="#i-xxx"/>`；**不得引入图标字体、CDN 或 emoji**。

## 装饰元素控制

| 元素 | 默认显示 | 隐藏方式 |
|------|---------|---------|
| 胶带 `.tape` | 显示 | 删除对应 div |
| 回形针 `.paperclip` | 显示 | 删除对应 div |
| 咖啡渍 `.coffee-stain` | 显示 | 删除对应 div |
| 折角 `.folded-corner` | 显示 | 删除对应 div |
| 螺旋孔 `.spiral-holes` | 显示 | 删除对应 div |
| 涂鸦 `.doodle` | 隐藏 | 按需添加 |

## 动画系统

所有内容元素使用 `.write-in` 类实现"书写出现"效果。

**动画延迟规则**：
- 标题：0.1s
- 副标题/日期：0.3s
- 第一个 section：0.5s 开始
- 每个 section 内部元素递增 0.1s
- section 之间递增 0.2-0.3s

示例：
```html
<div class="title write-in" style="animation-delay:0.1s">标题</div>
<div class="subtitle write-in" style="animation-delay:0.3s">副标题</div>
<div class="section">
  <div class="section-title write-in" style="animation-delay:0.5s">第一节</div>
  <div class="content write-in" style="animation-delay:0.6s">内容</div>
  <div class="side-note write-in" style="animation-delay:0.7s">旁注</div>
</div>
<div class="section">
  <div class="section-title write-in" style="animation-delay:0.9s">第二节</div>
  <div class="content write-in" style="animation-delay:1.0s">内容</div>
</div>
```

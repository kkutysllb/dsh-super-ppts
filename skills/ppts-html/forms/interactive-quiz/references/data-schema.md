# interactive-quiz 数据 schema（ppts-data）

> 所属形态：[../SKILL.md](../SKILL.md)｜模板：[../assets/template.html](../assets/template.html)
> 题目、配置与解析全部写入模板末尾的 `<script type="application/json" id="ppts-data">`；模板只读这一块。

## 字段表

### meta / config

| 字段 | 类型 | 必填 | 约束 / 判定口径 |
|---|---|---|---|
| `meta.title` | string | 是 | 标题 ≤20 字；同时用作 `<title>` 与 `sessionStorage` 键后缀 |
| `meta.kicker` | string | 否 | 眉题（范围/场景），页眉显示 |
| `meta.subtitle` | string | 否 | 副题（题数/满分/说明） |
| `meta.lang` | string | 否 | 约定 `"zh-CN"` |
| `meta.theme` | string | 否 | `"chalk"`（内置深色黑板） |
| `config.mode` | enum | 否 | `"self"`（默认，自测：计分/即时对错/可重做）｜`"classroom"`（课堂：隐藏分数与重做，强制确认后揭晓） |
| `config.passScore` | number | 否 | 及格线，默认 60；必须 ≤ 总分 |
| `config.judgeOnSelect` | bool | 否 | 默认 true：自测单选/判断点选即判定；false 时出现「确认答案」。课堂模式强制关闭；多选题始终需确认 |
| `config.allowRetry` | bool | 否 | 默认 true；课堂模式强制不重做 |
| `config.showExplanation` | enum | 否 | `"always"`（默认）判定后显示解析｜`"never"` 隐藏解析与来源 |

### questions[]

| 字段 | 类型 | 必填 | 约束 / 判定口径 |
|---|---|---|---|
| `id` | string | 是 | 唯一（`q1`…）；作为 `picked`/`judged` 的键；也是 `__ppts.pages[].id` |
| `type` | enum | 是 | `single` 单选｜`multiple` 多选｜`boolean` 判断（按单选渲染，选项写「正确/错误」） |
| `stem` | string | 是 | 题干 ≤120 字；一句一问；可含 `<code>` 等少量可信内联标签 |
| `options[]` | array | 是 | 2–6 项，`{id, text}`；`id` 小写 `a/b/c/d…` 且题内唯一；`text` ≤40 字，同题选项长度尽量相近 |
| `answer[]` | string[] | 是 | `options[].id` 的子集：`single/boolean` 恰好 1 个；`multiple` ≥2 个且无重复 |
| `points` | number | 是 | 正整数；建议 10/20 这类等差值；总分 = Σpoints（模板页眉显示 `/ 总分 分`） |
| `explanation` | string | 是 | 判定后显示的解析，1–2 句说清原因；与 `source` 一致 |
| `tag` | string | 是 | 单一考点短词（2–4 字，如 握手/序列号/状态机/原理）；错题按它聚合「薄弱考点 ×N」 |
| `source` | string | 否 | 出处（如 `RFC 9293 `3.5`、`教材 `4.2`），显示在解析下方 |

## 校验口径（生成前自检）

1. **答案合法**：每题 `answer` 的每个 id 都在 `options` 中；`single/boolean` 长度 = 1；`multiple` 长度 ≥2。可在浏览器控制台跑：`data.questions.every(q => q.answer.every(a => q.options.some(o => o.id === a)))`。
2. **分值自洽**：`total = Σpoints`；`passScore ≤ total`；结算「答对 x / N 题」的得分 = 答对题 `points` 之和（多选全对才得分）。
3. **不泄题**：判定前 DOM 只渲染中性样式（无 `is-correct`/`is-wrong` 类、无对勾/叉 SVG）；题干/选项文案里不写答案；查看源码可见答案是离线单文件的固有属性，SKILL 已声明不承诺防作弊。
4. **键盘映射**：选项顺序即 `1..6` / `A..F`；答案 id 顺序不影响键盘（键盘按索引取 `options[i].id`）。
5. **考点覆盖**：每个 `tag` 至少 1 题；错题标签会显示「tag ×次数」，不要用长句做 tag。

## 完整示例（与模板默认题库一致，可直接整体替换）

```json
{
  "meta": {
    "title": "TCP 三次握手随堂测",
    "kicker": "随堂测 · TCP 基础",
    "subtitle": "计算机网络基础 · 5 题 · 满分 100",
    "lang": "zh-CN",
    "theme": "chalk"
  },
  "config": {
    "mode": "self",
    "passScore": 60,
    "judgeOnSelect": true,
    "allowRetry": true,
    "showExplanation": "always"
  },
  "questions": [
    {
      "id": "q1",
      "type": "single",
      "stem": "客户端发送的第一个报文段的标志位是？",
      "options": [
        { "id": "a", "text": "SYN=1，ACK=0" },
        { "id": "b", "text": "SYN=1，ACK=1" },
        { "id": "c", "text": "ACK=1，FIN=1" },
        { "id": "d", "text": "RST=1" }
      ],
      "answer": ["a"],
      "points": 20,
      "explanation": "第一次握手客户端请求同步序列号：SYN=1，且尚未收到对方序号，故 ACK=0。",
      "tag": "握手",
      "source": "RFC 9293 `3.5"
    },
    {
      "id": "q2",
      "type": "single",
      "stem": "服务器收到 SYN 后回复的报文段是？",
      "options": [
        { "id": "a", "text": "SYN=0，ACK=1" },
        { "id": "b", "text": "SYN=1，ACK=1" },
        { "id": "c", "text": "SYN=1，ACK=0" },
        { "id": "d", "text": "FIN=1，ACK=1" }
      ],
      "answer": ["b"],
      "points": 20,
      "explanation": "第二次握手服务器既确认客户端序号（ACK=1），也同步自己的初始序号（SYN=1）。",
      "tag": "握手",
      "source": "RFC 9293 `3.5"
    },
    {
      "id": "q3",
      "type": "multiple",
      "stem": "第三次握手的 ACK 报文段可能同时携带哪些信息？（多选）",
      "options": [
        { "id": "a", "text": "确认号 ack = x + 1" },
        { "id": "b", "text": "客户端初始序列号 seq = y + 1" },
        { "id": "c", "text": "SYN = 1" },
        { "id": "d", "text": "FIN = 1" }
      ],
      "answer": ["a", "b"],
      "points": 20,
      "explanation": "第三次握手可以携带数据；确认号 ack=x+1，序列号 seq=y+1，SYN 不再置位，FIN 用于挥手阶段。",
      "tag": "序列号",
      "source": "RFC 9293 `3.5"
    },
    {
      "id": "q4",
      "type": "boolean",
      "stem": "第三次握手丢失时，客户端已经进入 ESTABLISHED 状态。",
      "options": [
        { "id": "a", "text": "正确" },
        { "id": "b", "text": "错误" }
      ],
      "answer": ["a"],
      "points": 20,
      "explanation": "客户端收到 SYN+ACK 并发出 ACK 后即进入 ESTABLISHED；服务器未收到 ACK 则仍停留在 SYN_RCVD。",
      "tag": "状态机",
      "source": "RFC 9293 `3.5"
    },
    {
      "id": "q5",
      "type": "single",
      "stem": "为什么握手需要三次而不是两次？",
      "options": [
        { "id": "a", "text": "防止已失效的连接请求突然到达服务器而被建立" },
        { "id": "b", "text": "为了协商加密密钥" },
        { "id": "c", "text": "为了让双方同时发送数据" },
        { "id": "d", "text": "为了确认窗口大小" }
      ],
      "answer": ["a"],
      "points": 20,
      "explanation": "两次握手时服务器无法确认客户端的接收能力；三次握手可避免历史重复连接请求导致的错误建立。",
      "tag": "原理",
      "source": "教材 `4.2"
    }
  ]
}
```

## 替换清单

1. `meta`：改标题/眉题/副题；若改 `meta.theme`，同步改模板 `:root` 色变量并重验对比度。
2. `config`：按场景选 `mode`；定 `passScore`（≤总分）；多选/课堂场景可关 `judgeOnSelect`。
3. `questions`：5–12 题；逐题写 `id/type/stem/options/answer/points/explanation/tag/source`；`options` 顺序就是键盘 1–6 顺序。
4. 跑一遍校验口径 1–5；在浏览器实际答完一遍：单选点选即判、多选需确认、`←` 回看只读、`R` 两次重做、结算回看错题。
5. 预览四张：`#p=1` 未答、`#p=2&s=reviewed` 已判定、`#p=3&s=picked` 已选未判定、`#p=<末页>&s=done` 结算。

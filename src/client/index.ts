/**
 * DSH Web GUI Client Extension for dsh-super-ppts（类型参考，非构建产物）。
 *
 * BUILD NOTE（重要）：`lib/client.js` 是手写的自注册产物，不由 tsc 生成。
 * dsh 的 client 模块加载器要求特定 bundle 形态——编译物必须经
 * `window.__ModuleLoader__.load({ id, factory })` 自注册、经 `exports.apply`
 * 暴露扩展并 `return module.exports`；裸 ESM `export` 不会注册，触发：
 *   "bundle .../client.js loaded without registering \"dsh-super-ppts\" via __ModuleLoader__.load"
 * 因此任何 client 侧改动请直接编辑 `lib/client.js`，并保持本文件与它的
 * 结构同构（服务声明、注册调用、行为约定）。
 *
 * 功能面（与 lib/client.js 对应）：
 * 1. 注册 `settings.section` 导航项（id: super-ppts，名称「演示文稿」）；
 * 2. 设置页菜单式版式（对齐 dsh-coding-sidebar SideCardSection 配方）：
 *    - 头部：插件名 + 刷新按钮；
 *    - 分组卡片（DSH 原生 group recipe：l2 细线边框、16px 圆角、layer-3 填充）：
 *      模板管理（模板 CRUD 菜单行）/ 上传模板（表单菜单行）/ 偏好设置（偏好菜单行）；
 *    - 菜单式设置行（标题/描述在左、控件在右、细分隔线）+ DSH 原生按钮/输入框/下拉；
 *    - 配色走 --dsw-alias-* 令牌，跟随明暗主题；
 * 3. 生成偏好编辑：defaultFormat / renderReview / outputDir / styleNotes；
 * 4. 数据面 = /super-ppts/api/<method>（POST JSON，{ok,value} 信封）。
 *
 * 5. 设置页导航图标：宿主 0.1.x 的 settings.section 契约只投影
 *    id/order/label，壳层对外部分区一律渲染通用齿轮。挂载后按本地化
 *    文案标记本插件导航行（data-dsh-super-ppts-settings-nav），由注入
 *    CSS 用 Lucide presentation（幕布）字形替换齿轮；disposer 清标记，
 *    HMR/停用无残留。
 *
 * 6. 草稿桥 v2（历史沿革，已随旧工作台移除）：0.1.16 正式链路——工作区选择
 *    （uiWorkspace.openWorkspace 复用/新建会话）+ 输入框程序化填充
 *    （setDraft，剪贴板降级）。会话投递现统一走 v4（见 6b）。
 *
 * 6b. **会话桥 v4（DSH 0.1.7 契约对齐，模块级 `sendToChatV4(ctx, text, workspaceId)`）**：
 *    定位会话（当前会话 = retainedBy.mainView 持有者；跨工作区
 *    uiWorkspace.openWorkspace(ws, beforeOpen) 取落点 id；空工作区
 *    sessions.create() + openSession）→ sessions.using 持引用递送
 *    （setDraft → submit，输入壳挂载迟到位按重试参数等待）。
 *    0.1.7 契约层要点：SessionListState 无 current、sessions.open 已删、
 *    scope(id) 只借已 retain 的 generation。宿主输入面没有 `submit` 或任一步
 *    失败时**不得假装提交成功**：一律降级剪贴板桥并返回 'copied'/'none'。
 *    返回 'submitted' | 'copied' | 'none'。
 *
 * 7. 任务面板壳（0.1.5 sidebar.panellist + main keyed）：主面板是
 *    makePanelsView 产出的**单列**任务工作区——顶部两个轻量视图切换
 *    （[新建任务][最近任务]，任务详情态都不高亮）+ 三态视图分发
 *    （new-task / recent / **task 详情**，Plan 2b Task 6 接线：详情按
 *    routeSubView(active) 落三视图，forcedSub 覆盖优先，活跃态 3s 轮询，
 *    attention 提示行；实现后审查修正：详情组件类型按 (sub|taskId) 经
 *    ensureDetailView 缓存——内联工厂调用会在每次轮询 re-render 产生新
 *    类型导致 remount 丢编辑；live task/回调经 props 流入，视图内
 *    props 优先、工厂 opts 兜底）+ 共享任务列表状态。视图是
 *    「工厂返回组件」形态（makeNewTaskView / makeRecentView /
 *    makeTemplatePicker），视图根**自持**容器类名
 *    （sp-view-new-task / sp-view-recent），壳层只传 props。壳层宽度与滚动：
 *    不限宽居中（width:100% 吃满宿主 main 列，% 内边距 + @container 随侧边栏
 *    开合自适应），自滚但**滚动条隐藏样式**（scrollbar-width:none +
 *    ::-webkit-scrollbar 隐轨）；**不自建**侧边栏 / 右侧固定栏 / 全屏容器 /
 *    100vw / 100vh。
 *    文件内分层：SP_* 常量 → api/uploadMaterial/clipboardFallback/sendToChatV4
 *    → createTask/createTaskAndStart/buildTaskPrompt → 轮询基元
 *    （isPollingStatus / startTaskPolling / SP_POLL_MS）→ 壳层联动纯函数
 *    （routeSubView / shouldClearForced / attentionEntries / openTaskRecord /
 *    byUpdatedDesc，Task 6；ensureDetailView，实现后审查修正）→ makePanelsView（壳）→
 *    各视图工厂（含大纲确认视图 makeOutlineReviewView + 页操作纯函数族、
 *    生成进度视图 makeProgressView + 时间线/事件纯函数 progressSteps /
 *    lastEventOfKind、结果视图 makeResultView + 复制原语 copyText，
 *    Plan 2b Task 4/5）；
 *    测试钩子见 bundle 末尾 `exports.__testHooks`
 *    （MakePanelsView / viewForStatus / statusGroupOf / SP_VIEW_NEW /
 *    SP_VIEW_TASK / isPollingStatus / startTaskPolling / SP_POLL_MS /
 *    routeSubView / shouldClearForced / attentionEntries / openTaskRecord /
 *    ensureDetailView / byUpdatedDesc /
 *    makeNewTaskView / makeRecentView / makeTemplatePicker / buildBriefFrom /
 *    createTask / createTaskAndStart / buildTaskPrompt / outlineOps /
 *    makeOutlineReviewView / makeProgressView / progressSteps /
 *    lastEventOfKind / makeResultView / copyText / sendToChatV4 /
 *    clipboardFallback / uploadMaterial）。
 *
 * 8. 新建任务视图（Task 3 已交付）：主题 textarea（sp-topic-input，rows 3）+
 *    快速开始 8 chip（sp-quick-row / sp-quick-chip，点一条填入 qNText）+
 *    交付形态两张卡（sp-format-card，选中态 sp-format-card-active，默认取
 *    prefs.defaultFormat，ask → PPTX）+ 更多选项（默认折叠：sp-advanced-toggle
 *    切换 sp-advanced-body）+ 配置摘要（sp-config-summary 一行五项，展开明细
 *    sp-config-summary-extra）+ 素材入口/列表（sp-material-add /
 *    sp-material-list / sp-material-item / sp-material-remove + 隐藏
 *    multiple file input）+ 主按钮 sp-start（文案 startTask，主题 trim 为空即
 *    disabled）。brief 由 buildBriefFrom 组装，templateId 三态保真。
 *    模板入口 sp-tpl-open 已是**真实选择器**入口（Task 4，打开/关闭由视图层
 *    状态控制，折叠态不渲染选择器；**打开时重取模板库**——设置页上传/改默认
 *    后面板不重挂，挂载期快照会陈旧，2026-09-25 真机回归修复）；素材已接上传通道（Task 5：
 *    `uploadMaterial(taskId, file)` → POST /super-ppts/tasks/upload，视图把原始
 *    File 留在本地待上传队列，真正的上传编排由 createTaskAndStart 做）；
 *    「开始制作」走 apply 注入的桥 `bridges.createTask(input)`——Task 6 起注入的是
 *    绑定 ctx 的完整编排 createTaskAndStart（落盘 → 素材上传 → 会话桥 v4 提交 →
 *    状态推进），phase 可为 'started'（任务已自动启动）/ 'waiting-launch'（已落盘，
 *    启动链路降级剪贴板待重试）。
 *
 * 9. 模板选择器（Task 4 已交付）：makeTemplatePicker(t, options) 返回组件工厂，
 *    options = { builtin, user, onPick, onClose }——内置来自 host 的
 *    builtinTemplates，用户来自 templates（默认项由视图按 defaultTemplate 标
 *    isDefault）。分组容器 sp-tpl-group-builtin / sp-tpl-group-user，卡片
 *    sp-tpl-card + 缩略图 sp-tpl-thumb（**双层**，2026-10-04 起：内置顶层真
 *    deck 首页截图 /super-ppts/templates/builtin-thumb/<id>，404 onError 自隐藏
 *    露出底层 thumbSvg→data URI 设计示意，再回退 accent；用户 item.thumb→
 *    /super-ppts/templates/thumb/<id>，无图主题化占位）+
 *    来源标签 sp-tpl-source（文本 tplBuiltin / tplUser，**不依赖颜色**）+
 *    默认标记 sp-tpl-default + 使用按钮 sp-tpl-use；筛选 sp-tpl-filter
 *    （全部/插件内置/我的模板）+ 搜索 sp-tpl-search 均为纯内存过滤。
 *    「不使用模板」sp-tpl-none 与「跟随默认模板」sp-tpl-follow 是两个并列选项，
 *    onPick 载荷与 buildBriefFrom 三态同构：模板对象 / 'none' / ''。
 *
 * APPLY NOTE：访问 ctx.slots / ctx.locale 需要两处同时声明——
 * - exports.inject = ['slots', 'locale', 'sessions', 'uiConversation',
 *   'uiWorkspace', 'workspaces', 'layout']（cordis 服务名）；
 * - package.json → dsh.client.inject 列出对应 runtime 包
 *   （@deepseek-ai/dsh-client-locale、@deepseek-ai/dsh-client-ui-slots、
 *   @deepseek-ai/dsh-client-ui-conversation、@deepseek-ai/dsh-client-ui-workspace）。
 */
/** 客户端入口收到的 ctx 服务面（声明的服务 + cordis 自带 effect）。 */
export interface PptsClientContext {
  slots: {
    inject(slotType: string, loader: () => unknown): unknown
    register(options: Record<string, unknown>, component: unknown): () => void
  }
  locale: {
    register(ns: string, dicts: { zh: Record<string, string>; en: Record<string, string> }): () => void
    bind(ns: string): (key: string, params?: Record<string, unknown>) => string
  }
  uiWorkspace?: {
    openWorkspace?(workspaceId: string, beforeOpen?: (sessionId: string) => void): Promise<void>
    openSession?(target: string): void
  }
  workspaces?: {
    list: {
      getSnapshot(): {
        items: Array<{ workspaceId: string; path: string; title: string; sessionIds: string[] }>
        phase: string
      }
    }
  }
  effect(fn: () => () => void, name?: string): () => void
}

/** 必需服务（cordis fiber inject）。 */
export const inject = ['slots', 'locale', 'sessions', 'uiConversation', 'uiWorkspace', 'workspaces', 'layout']

/**
 * 设置页导航图标标记（与 lib/client.js 的 registerSettingsNavIcon 同构）：
 * 按本地化文案找到 [role="dialog"] nav button 中本插件的行并打标记，同时给
 * 宿主的图标容器打 {@link NAV_ICON_MARKER}（新版宿主把图标包在 span.navIcon 里，
 * 旧的「隐藏直接子 svg」不再命中，会与 ::before 各画一个图标）。
 * MutationObserver 跟随语言切换与弹窗重开；返回的 disposer 清除全部标记。
 * 缺 DOM/Observer 时为空操作。
 */
export const NAV_MARKER = 'data-dsh-super-ppts-settings-nav'
/** 宿主图标容器标记：直接 svg（老宿主）与 span.navIcon（3.1.9+）统一由 CSS 隐藏。 */
export const NAV_ICON_MARKER = 'data-dsh-super-ppts-nav-icon'

export function registerSettingsNavIcon(label: () => string): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {}
  let disposed = false
  const sync = (): void => {
    if (disposed) return
    let current = ''
    try { current = String(label() || '').trim() } catch (e) { current = '' }
    const buttons = document.querySelectorAll('[role="dialog"] nav button')
    for (const button of buttons) {
      const matches = current.length > 0 && (button.textContent || '').trim() === current
      // 先清掉上一轮的图标标记：宿主可能复用按钮节点、只换掉子元素。
      for (const stale of button.querySelectorAll('[' + NAV_ICON_MARKER + ']')) stale.removeAttribute(NAV_ICON_MARKER)
      if (!matches) {
        button.removeAttribute(NAV_MARKER)
        continue
      }
      button.setAttribute(NAV_MARKER, '')
      // 图标容器：老宿主是直接 <svg>（自带 querySelector 不含自身，交给 CSS 通道），
      // 新宿主是内部含 svg 的无文本首个子元素。
      const glyph = button.firstElementChild
      if (glyph !== null && (glyph.textContent || '').trim() === '' && glyph.querySelector('svg') !== null) {
        glyph.setAttribute(NAV_ICON_MARKER, '')
      }
    }
  }
  sync()
  const observer = new MutationObserver(sync)
  observer.observe(document.body, { childList: true, subtree: true, characterData: true })
  return () => {
    disposed = true
    observer.disconnect()
    for (const element of document.querySelectorAll('[' + NAV_MARKER + ']')) element.removeAttribute(NAV_MARKER)
    for (const element of document.querySelectorAll('[' + NAV_ICON_MARKER + ']')) element.removeAttribute(NAV_ICON_MARKER)
  }
}

/* ── 任务面板壳 / 视图状态机（与 lib/client.js 同构，以其实现为准）─────
 * 真实分层：SP_* 常量 → api / uploadMaterial / sendToChatV4 →
 * 轮询基元（isPollingStatus / startTaskPolling / SP_POLL_STATUSES /
 * SP_POLL_MS）→ 壳层联动纯函数（routeSubView / shouldClearForced /
 * attentionEntries / openTaskRecord / byUpdatedDesc / ensureDetailView（详情
 * 组件类型缓存，实现后审查修正）→ makePanelsView（面板壳）
 * → makeNewTaskView / makeRecentView / makeTemplatePicker /
 * makeOutlineReviewView / makeProgressView / makeResultView（视图工厂，返回组件）。
 * 本节的函数体只是**类型参考占位**，真实形态见 lib/client.js 同名符号。
 * 历史沿革：0.1.5 前的独立工作台组件（工作区选择行 + 状态文案，经 v2 草稿桥
 * 发送）已从 lib/client.js 移除——useWorkspaces 选择器用法由新建任务视图
 * 承接，加载/空/错误文案由最近任务视图（recentError/retry）承接；主面板
 * 是本节的面板壳 makePanelsView。
 */

/** 面板壳视图常量：新建任务（默认落点）/ 最近任务 / 任务详情（Plan 2b）。 */
export const SP_VIEW_NEW = 'new-task'
export const SP_VIEW_RECENT = 'recent'
export const SP_VIEW_TASK = 'task'

/* 视图容器类名契约（视图根自持、壳层只传 props，不产生多余包裹层）：
 * 新建任务 → 'sp-view-new-task'；最近任务 → 'sp-view-recent'；
 * 详情三视图 → 'sp-view-outline' / 'sp-view-progress' / 'sp-view-result'
 * （Plan 2b Task 6 起接入壳层分发，根类名仍由各视图自持）。 */

/**
 * 任务状态 → 恢复落点视图（规格「状态 → 恢复落点」表，Plan 2b D1 修正）：
 * - waiting-outline → 大纲确认视图；
 * - creating / waiting-launch / analyzing / building / reviewing /
 *   needs-input / failed / cancelled → 生成进度视图（启动恢复区 /
 *   补充信息区 / 错误恢复区 / 只读详情是同一视图内的状态变体）；
 * - completed → 结果视图；其余（未知）→ 新建任务。
 */
export function viewForStatus(status?: string): string {
  switch (status) {
    case 'waiting-outline':
      return 'outline'
    case 'creating':
    case 'waiting-launch':
    case 'analyzing':
    case 'building':
    case 'reviewing':
    case 'needs-input':
    case 'failed':
    case 'cancelled':
      return 'progress'
    case 'completed':
      return 'result'
    default:
      return SP_VIEW_NEW
  }
}

/** 状态分组：待处理优先（与 host 的恢复优先级口径一致），供「最近任务」分组渲染。 */
export function statusGroupOf(status?: string): 'attention' | 'active' | 'failed' | 'done' | 'other' {
  if (status === 'waiting-outline' || status === 'needs-input') return 'attention'
  if (status === 'creating' || status === 'waiting-launch' || status === 'analyzing'
    || status === 'building' || status === 'reviewing') return 'active'
  if (status === 'failed') return 'failed'
  if (status === 'completed') return 'done'
  return 'other'
}

/* ── 活跃任务轮询（规格「面板侧刷新策略」：活跃态 3s 固定间隔，终态停止）── */

/** 轮询白名单：仅这四个活跃态轮询；终态与等待用户输入（needs-input）不轮询。 */
export const SP_POLL_STATUSES = ['analyzing', 'building', 'reviewing', 'waiting-outline']
/** 轮询固定间隔（毫秒）。 */
export const SP_POLL_MS = 3000

/** 轮询白名单判定：仅 SP_POLL_STATUSES 内的活跃态返回 true。 */
export function isPollingStatus(status?: string): boolean {
  return SP_POLL_STATUSES.indexOf(String(status || '')) !== -1
}

/**
 * 单任务轮询循环：到点 → tasks.get → onTick(record) → 记录仍是活跃态则
 * 按固定间隔续期，终态（或 cancel）即停。网络抖动（请求失败）按「继续
 * 轮询」处理——一次失败不该杀死恢复观察；但 **not-found 类错误**（任务被
 * 删除：message 含 not-found / 不存在 / HTTP 404）即停，不空转（实现后
 * 审查修正）。onTick 拿不到记录时收到 null，由调用方决定是否提示。
 * 返回 cancel（幂等，可重复调用）。
 * （真实形态见 lib/client.js 同名函数：schedule 语义 = 到点单发一次，
 * 默认用 setTimeout 实现，不用 setInterval；loop 返回 promise 供注入方
 * await 完整一轮。）
 */
export function startTaskPolling(
  taskId: string,
  onTick: (record: unknown) => void,
  options?: {
    api?: (method: string, body?: unknown) => Promise<unknown>
    schedule?: (fn: () => void, ms: number) => () => void
  },
): () => void {
  return function cancel() { /* 类型参考占位，真实形态见 lib/client.js */ }
}

/** 详情记录刷新后同步 tasks 列表条目的索引字段白名单（条目缺的字段不强造）。 */
export const SP_TASK_INDEX_KEYS = ['title', 'status', 'format', 'workspaceName', 'createdAt', 'updatedAt']

/** 组内排序：最近更新在前（缺失/非法时间按 0 处理，不抛）。makeRecentView 与 attentionEntries 共用。 */
export function byUpdatedDesc(a: { updatedAt?: string }, b: { updatedAt?: string }): number {
  return (Date.parse(String((b && b.updatedAt) || '')) || 0) - (Date.parse(String((a && a.updatedAt) || '')) || 0)
}

/** 详情路由判定（壳层分发与冒烟共用）：TaskRecord（任何带 status 的对象）→ 子视图落点。 */
export function routeSubView(record?: { status?: string } | null): string {
  return viewForStatus(record && record.status)
}

/** forcedSub（进度视图「返回修改大纲」）是否该被一次刷新清除：仅当恢复落点真的变化。 */
export function shouldClearForced(
  prev?: { status?: string } | null,
  next?: { status?: string } | null,
): boolean {
  return routeSubView(prev) !== routeSubView(next)
}

/** attention 组任务（waiting-outline / needs-input）按 updatedAt 倒序；非数组 → 空列表。 */
export function attentionEntries(tasks?: Array<{ status?: string; updatedAt?: string }> | null): Array<{ status?: string; updatedAt?: string }> {
  return []
}

/**
 * 打开一条任务：取完整记录（tasks.get）→ 存在 → onReady(record)；请求失败 /
 * 记录缺失 → onMissing()，**绝不抛**。返回 promise（壳层与冒烟 await 判定）。
 * （真实形态见 lib/client.js 同名函数；deps = { api?, onReady?, onMissing? }。）
 */
export function openTaskRecord(
  entry: { id?: string } | null,
  deps: {
    api?(method: string, body?: unknown): Promise<unknown>
    onReady?(record: unknown): void
    onMissing?(): void
  },
): Promise<void> {
  return Promise.resolve()
}

/**
 * 详情视图组件缓存（实现后审查修正；真实形态见 lib/client.js 同名函数）：
 * key=(sub|taskId) 稳定则复用**同一组件类型**——轮询 setActive 触发的
 * re-render 若重建工厂产物（新函数对象=新类型），真 React 按 type 身份
 * unmount/remount，视图内未保存编辑被静默重置。cacheRef 为 useRef 形态
 * {current}；make 是 (sub) => Component 惰性工厂（api/sendToSession 等
 * 稳定引用经工厂 opts 注入，live task/回调走 props 流入）。
 */
export interface PptsDetailCacheSlot {
  current: { key: string; Comp: unknown } | null
}

export function ensureDetailView<T>(
  cacheRef: PptsDetailCacheSlot,
  sub: string,
  taskId: string,
  make: (sub: string) => T,
): T {
  const c = cacheRef.current
  if (c && c.key === sub + '|' + taskId) return c.Comp as T
  const Comp = make(sub)
  cacheRef.current = { key: sub + '|' + taskId, Comp }
  return Comp
}

/**
 * 壳层传给详情三视图的 props（实现后审查修正）：live task 与回调经 props
 * 流入，视图内「props 优先、工厂 opts 兜底」（值为 `undefined` 视为未传 →
 * 回落 opts/默认 noop——冒烟 `makeX(t, opts)({})` 旧形态由此保持兼容）。
 * onBackToOutline / openSession 仅进度视图消费（其余视图传 undefined）。
 */
export interface PptsDetailProps {
  task?: Record<string, unknown>
  onUpdated?(next: unknown): void
  onBack?(): void
  onBackToOutline?(): void
  openSession?(): void
  [key: string]: unknown
}

/** 面板壳 bridges：api + 任务启动编排 createTask（+ 素材上传 uploadMaterial + 会话桥 sendToSession / openSession）。 */
export interface PptsPanelBridges {
  /** 任务数据面（既有 api）：POST /super-ppts/api/<method>（tasks.list / tasks.get / …）。 */
  api(method: string, body?: unknown): Promise<unknown>
  /**
   * 「开始制作」的桥（真实形态 = apply 里绑定 ctx 的
   * `function (input) { return createTaskAndStart(ctx, input) }`）。
   * Task 6 起 phase 可能是 'started'（已自动提交启动）或 'waiting-launch'
   * （已落盘、启动链路降级剪贴板，可重试）；视图层的调用形状与返回语义不变。
   */
  createTask(input: {
    title: string
    brief: Record<string, unknown>
    workspace: { id: string; name: string; path: string }
    materials?: unknown[]
  }): Promise<{ task: unknown; phase: 'started' | 'waiting-launch'; message?: string }>
  /** Task 5 已交付：素材原始流式上传（POST /super-ppts/tasks/upload?taskId=&name=）。 */
  uploadMaterial?(taskId: string, file: { name?: string; size?: number }): Promise<{ name: string; size: number; path: string }>
  /** Task 6 已交付：会话桥 v4（模块级 `sendToChatV4(ctx, text, workspaceId)`）。 */
  sendToChatV4?(ctx: PptsClientContext, text: string, workspaceId?: string): Promise<SendToChatV4Result>
  /** Plan 2b：会话消息桥（大纲修改指令 / 继续生成 / 补充信息 / 继续修改都走它）。 */
  sendToSession?(text: string, workspaceId?: string): Promise<'submitted' | 'copied' | 'none'>
  /**
   * Plan 2b Task 6：打开 Agent 会话（进度视图 sp-open-session 的桥，真实形态 =
   * apply 里绑定 ctx 的 `function (workspaceId) { openWorkspace(ws); backToChat(ctx); }`）。
   * 进度视图按无参契约调用，工作区 id 由壳层注入（active.workspace.id）。
   */
  openSession?(workspaceId?: string): void
}

/**
 * 面板壳工厂（真实实现见 lib/client.js 的 makePanelsView）：返回宿主 main
 * keyed 槽位使用的组件。顶部 `sp-tabs`（[新建任务][最近任务]，任务详情态两个
 * tab 都不带 sp-tab-active），根容器 `sp-panels`；head 下方按 attentionEntries
 * (tasks) 渲染待办提示行 `sp-attention-hint`（含条数文案键 attentionHint，点击
 * 打开最近更新的一条）。视图分发：
 * - SP_VIEW_NEW → makeNewTaskView（onCreated 后回列表）；
 * - SP_VIEW_RECENT → makeRecentView（onOpen=openTask 真实打开 / onNewTask 回新建）；
 * - SP_VIEW_TASK → forcedSub（进度视图「返回修改大纲」覆盖）优先，否则
 *   routeSubView(active)，分发 makeOutlineReviewView / makeProgressView /
 *   makeResultView——组件类型经 ensureDetailView(detailRef, sub, active.id,
 *   make) 按 (sub|taskId) 缓存（实现后审查修正：防轮询 re-render remount），
 *   live task/回调经 props 注入（见 PptsDetailProps；onBackToOutline/
 *   openSession 仅 progress 传）；三视图 onBack 回列表并 refreshTasks；
 *   onUpdated 换 active + 清 forcedSub + patchTasks 同步列表条目；
 *   activeErr 且无 active → 错误横幅
 *   `sp-task-error`（文案键 taskOpenFailed）+ 返回最近按钮。
 * 轮询：active 且 isPollingStatus(active.status) 时注册 startTaskPolling(id,
 * onPollTick, { api })（3s 固定间隔，effect 卸载即 cancel 停）；tick 换 active +
 * 同步列表条目 + shouldClearForced(active, next) 时清 forcedSub。
 * 壳层状态：view / tasks / loadErr / active / activeErr / forcedSub / busyOpen /
 * detailRef（详情组件类型缓存槽）。
 */
export function makePanelsView(
  t: (key: string, params?: Record<string, unknown>) => string,
  bridges: PptsPanelBridges,
): (props?: Record<string, unknown>) => unknown {
  return function Panels() { return null }
}

/**
 * 新建任务视图工厂（Task 3 已交付；真实形态见 lib/client.js 的 makeNewTaskView）。
 * 返回的组件视图根自持 `sp-view-new-task`，内部结构（className 是断言契约）：
 * `sp-topic-input`（textarea rows=3）/ `sp-quick-row` + `sp-quick-chip`×8 /
 * `sp-format-card`×2（选中 `sp-format-card-active`）/ `sp-tpl-open`（模板选择器
 * 入口按钮，Task 4 起打开态渲染 makeTemplatePicker 的 `sp-tpl-picker`）/
 * `sp-advanced-toggle` → `sp-advanced-body` / `sp-config-summary`（+`sp-summary-item`×5、
 * 展开明细 `sp-config-summary-extra`）/ `sp-material-add` + `sp-material-list` +
 * `sp-material-item` + `sp-material-remove` / `sp-start`（主题为空即 disabled）。
 */
export function makeNewTaskView(
  t: (key: string, params?: Record<string, unknown>) => string,
  options: Record<string, unknown>,
): (props?: Record<string, unknown>) => unknown {
  return function NewTaskView() { return null }
}

/** brief 组装状态：视图本地态 → buildBriefFrom 的入参（templateId 三态见下）。 */
export interface PptsBriefState {
  topic: string
  format: string
  audience?: string
  scenario?: string
  pageCount?: string
  style?: string
  styleNotes?: string
  /** '' = 跟随设置页默认（不写键）；'none' = 不使用模板（null）；对象 = 具体模板。 */
  templateChoice?: '' | 'none' | { id: string; name: string; source: string }
}

/**
 * 按 host 契约组装 brief（Task 3 已交付；真实形态见 lib/client.js 的 buildBriefFrom）。
 * templateId 三态语义保真：
 * - `templateChoice` 为空 → **不写 templateId 键**（跟随设置页默认模板）；
 * - `templateChoice === 'none'` → `templateId: null`（明确不使用模板）；
 * - `templateChoice` 为模板对象 → 写 `templateId` / `templateName` / `templateSource`。
 */
export function buildBriefFrom(state: PptsBriefState): Record<string, unknown> {
  return { topic: state.topic, format: state.format }
}

/**
 * 任务落盘（Task 3 引入的桥；Task 6 起成为 createTaskAndStart 的**第 1 步**，
 * 真实形态见 lib/client.js 的 `function createTask(input)`）。
 * 只做落盘：`api('tasks.create', { title, brief, workspace })` → 返回
 * `{ task, phase: 'waiting-launch', message: '' }`（如实反映「已落盘但尚未启动」，
 * 不假装已创建/已启动）。落盘失败即 reject——**先落盘再启动**的顺序不可颠倒。
 */
export function createTask(input: {
  title: string
  brief: Record<string, unknown>
  workspace: { id: string; name: string; path: string }
  materials?: unknown[]
}): Promise<{ task: unknown; phase: 'started' | 'waiting-launch'; message?: string }> {
  return Promise.resolve({ task: null, phase: 'waiting-launch', message: '' })
}

/** 视图本地素材条目（Task 5）：真实字节在 file，上传通道在 upload。 */
export interface PptsMaterialEntry {
  name: string
  size?: number
  status?: 'pending' | 'ready' | 'failed'
  file?: unknown
  upload?(taskId: string, file: unknown): Promise<{ name: string; size: number; path: string }>
}

/**
 * 创建并启动一个演示任务（Task 6 已交付；真实形态见 lib/client.js 的
 * `function createTaskAndStart(ctx, input)`）——apply 里按 ctx 绑定成
 * `bridges.createTask(input)` 注入面板壳，**视图层调用形状与返回语义不变**：
 * 1) 先在 host 落盘（`api('tasks.create', …)`）——失败即中止，绝不产生
 *    「启动了但没有记录」的孤儿任务；
 * 2) 逐个上传素材（`uploadMaterial(taskId, entry.file)`，单素材失败只记错误、
 *    不阻塞启动）；
 * 3) `buildTaskPrompt(task)` 组装 Brief（内嵌「任务 ID：<id>」，上传回执的
 *    path 补进 materials，Agent 据此调 ppts_task 并先读素材）；
 * 4) `sendToChatV4` 写入并提交（自动启动）；
 * 5) 提交成功 → 任务置 analyzing、phase 'started'；提交失败（降级剪贴板）→
 *    任务置 waiting-launch（可恢复，**不是 failed**）、phase 'waiting-launch'。
 * 本函数体只是**类型参考占位**，真实形态见 lib/client.js 同名符号。
 */
export function createTaskAndStart(
  ctx: PptsClientContext,
  input: {
    title: string
    brief: Record<string, unknown>
    workspace: { id: string; name: string; path: string }
    materials?: PptsMaterialEntry[]
  },
): Promise<{ task: unknown; phase: 'started' | 'waiting-launch'; message?: string }> {
  return Promise.resolve({ task: null, phase: 'waiting-launch', message: '' })
}

/**
 * 组装投递给 Agent 的 Brief 文本（Task 6 已交付；真实形态见 lib/client.js 的
 * `function buildTaskPrompt(task)`）：首行请示制作 + 「任务 ID：<id>」（Agent 据此
 * 调用 ppts_task 上报阶段/大纲）；随后按 brief 逐项补主题/受众/场景/页数/
 * 交付形态/模板三态（null = 不使用模板 → 自由设计；templateId 有值 → 名称+来源）/
 * 风格要求/素材路径清单；末段要求先报「分析内容」→ 提交 outline → **停下等用户在
 * 工作台确认**，不要先生成 PPTX/HTML。
 */
export function buildTaskPrompt(task: {
  id?: string
  brief?: Record<string, unknown>
  materials?: Array<{ path?: string }>
}): string {
  const brief = task?.brief ?? {}
  const lines = ['请制作一份演示文稿。', '任务 ID：' + task?.id]
  if (brief.topic) lines.push('主题：' + String(brief.topic))
  if (brief.audience) lines.push('目标受众：' + String(brief.audience))
  if (brief.scenario) lines.push('使用场景：' + String(brief.scenario))
  if (brief.pageCount) lines.push('预计页数：' + String(brief.pageCount))
  lines.push('交付形态：' + (brief.format === 'html' ? 'HTML 在线演示' : '可编辑 PPTX'))
  if (brief.templateId === null) lines.push('模板：不使用模板，按内容自由设计')
  else if (brief.templateId) lines.push('模板：' + String(brief.templateName) + '（' + String(brief.templateSource) + '）')
  if (brief.styleNotes) lines.push('风格要求：' + String(brief.styleNotes))
  const materials = task?.materials ?? []
  if (materials.length > 0) {
    lines.push('素材文件（请先读取）：')
    for (const material of materials) lines.push('- ' + String(material.path))
  }
  lines.push('')
  lines.push('请先用 ppts_task 汇报「分析内容」阶段，完成内容分析与页面规划后，用 ppts_task 的 outline 动作提交页面大纲，然后**停下等待用户在工作台确认**，不要先生成 PPTX/HTML。')
  return lines.join('\n')
}

/**
 * 任务消息构建器族（Plan 2b Task 2；真实形态见 lib/client.js 同名函数）：
 * 全部是**纯字符串组装**（不触 ctx / React），供后续 Task 3/4/5 的详情视图经
 * 壳层 `bridges.sendToSession(text, workspaceId)` 桥投递给 Agent。约定每条
 * 都内嵌「任务 ID：<id>」，Agent 据此调用 ppts_task 续跑任务。
 */
export interface PptsPromptTask {
  id?: string
  outlineVersion?: number
  confirmedOutlineVersion?: number
  outline?: { version?: number; pages?: Array<{ id?: string; title?: string }> }
  artifacts?: Array<{ type?: string; path?: string; status?: string }>
}

/** 确认大纲后的继续生成指令：按已确认大纲逐页生成 + artifact 登记 + 推进 completed。 */
export function buildContinuePrompt(task: PptsPromptTask): string {
  const outline = task?.outline ?? {}
  const pages = Array.isArray(outline.pages) ? outline.pages : []
  const version = task?.confirmedOutlineVersion || outline.version || 0
  return [
    '大纲已确认，请继续制作演示文稿。',
    '任务 ID：' + task?.id,
    '已确认大纲版本：v' + version + '（' + pages.length + ' 页）',
    '请按已确认大纲逐页生成内容与视觉；完成后用 ppts_task 的 artifact 动作登记产物文件，并用 done 动作将任务标记为 completed。',
  ].join('\n')
}

/** 自然语言修改大纲指令：Agent 提交新版本大纲后必须停下等再次确认（空指令抛错）。 */
export function buildOutlineRevisePrompt(task: PptsPromptTask, instruction: string): string {
  const text = String(instruction || '').trim()
  if (text === '') throw new Error('缺少修改指令')
  const outline = task?.outline ?? {}
  const pages = Array.isArray(outline.pages) ? outline.pages : []
  return [
    '请根据用户指令修改演示大纲。',
    '任务 ID：' + task?.id,
    '当前大纲版本：v' + (task?.outlineVersion || 0) + '（' + pages.length + ' 页）',
    '用户指令：' + text,
    '请调用 ppts_task 的 outline 动作提交修改后的完整大纲（生成新版本），然后停下等待用户在工作台再次确认，不要直接生成 PPTX/HTML。',
  ].join('\n')
}

/** needs-input 的补充信息投递（问题文本来自面板展示的同一条事件；空回答抛错）。 */
export function buildNeedsInputPrompt(task: PptsPromptTask, question: string, answer: string): string {
  const q = String(question || '').trim()
  const a = String(answer || '').trim()
  if (a === '') throw new Error('缺少补充内容')
  return [
    '补充信息（演示任务）。',
    '任务 ID：' + task?.id,
    q ? '待补充问题：' + q : '',
    '用户补充：' + a,
    '请基于以上信息继续任务。',
  ].filter((line) => line !== '').join('\n')
}

/** 已完成任务的自然语言继续修改（默认只重做相关部分；空指令抛错）。 */
export function buildContinueEditPrompt(task: PptsPromptTask, instruction: string): string {
  const text = String(instruction || '').trim()
  if (text === '') throw new Error('缺少修改指令')
  const artifacts = task?.artifacts ?? []
  const lines = ['继续修改已完成的演示文稿。', '任务 ID：' + task?.id]
  if (artifacts.length > 0) {
    lines.push('现有产物：')
    for (const a of artifacts) lines.push('- ' + a.path)
  }
  lines.push('修改要求：' + text)
  lines.push('只重做与要求相关的部分，不要整份重新生成；完成后重新登记产物并推进任务状态。')
  return lines.join('\n')
}

/** 产物丢失后的重新生成指令（结果页「重新生成」按钮；基于已确认大纲重登记新路径）。 */
export function buildRegeneratePrompt(task: PptsPromptTask, artifact: { type?: string; path?: string; status?: string }): string {
  return [
    '演示任务的产物文件已丢失，请重新生成。',
    '任务 ID：' + task?.id,
    '丢失产物：' + artifact?.type + '（原路径：' + artifact?.path + '）',
    '请基于已确认大纲重新生成该产物，并用 ppts_task 的 artifact 动作重新登记新路径。',
  ].join('\n')
}

/**
 * 大纲页操作纯函数族（Plan 2b Task 3a；真实形态见 lib/client.js 同名函数）：
 * 大纲确认视图的全部多字段编辑逻辑（换位/复制/增删/要点解析/dirty 比较）一律
 * 下沉为模块级纯函数，视图只做 setState 接线；`exports.__testHooks.outlineOps`
 * 按 { clonePages, uniquePageId, movePage, copyPage, addPage, removePage,
 * parseBullets, normalizePage, outlineDiffers } 聚合暴露给冒烟。
 */
/** 归一化后的单页（clonePages 的输出形状；可选字段一律落成空串/空数组）。 */
export interface PptsOutlinePage {
  id: string
  title: string
  purpose: string
  bullets: string[]
  pageType: string
}

/** 深拷贝 + 形状归一（可选字段容忍）；改副本不影响原数组。 */
export function clonePages(pages: unknown[]): PptsOutlinePage[] {
  return []
}

/** 新页 id：'p' + (length+1) 起，跳过已占用（while 去重保证全局唯一）。 */
export function uniquePageId(pages: PptsOutlinePage[]): string {
  return 'p1'
}

/** 相邻换位；越界（含空数组）返回原数组不抛。 */
export function movePage(pages: PptsOutlinePage[], index: number, delta: number): PptsOutlinePage[] {
  return pages
}

/** 复制到后一位，副本取全局唯一 id。 */
export function copyPage(pages: PptsOutlinePage[], index: number): PptsOutlinePage[] {
  return pages
}

/** 追加新页（唯一 id + 注入标题），供「＋ 添加页面」。 */
export function addPage(pages: PptsOutlinePage[], title: string): PptsOutlinePage[] {
  return pages
}

/** 删除目标页（越界返回原数组）。 */
export function removePage(pages: PptsOutlinePage[], index: number): PptsOutlinePage[] {
  return pages
}

/** 要点 textarea 文本 → 数组：丢空行，行内容原样保留。 */
export function parseBullets(text: string): string[] {
  return []
}

/** 归一化单页（undefined purpose/pageType 与空串等价、bullets 合成单串），供 dirty 比较。 */
export function normalizePage(page: unknown): { id: string; title: string; purpose: string; bullets: string; pageType: string } {
  return { id: '', title: '', purpose: '', bullets: '', pageType: '' }
}

/** 本地页数组 vs 已保存页数组是否发生了有效修改（大纲 dirty 判定）。 */
export function outlineDiffers(localPages: unknown[], savedPages: unknown[]): boolean {
  return false
}

/** 大纲记录的最小形状（tasks.get 返回 TaskRecord 中，本视图实际读取的字段）。 */
export interface PptsOutlineTaskRecord {
  id?: string
  title?: string
  status?: string
  outlineVersion?: number
  confirmedOutlineVersion?: number
  workspace?: { id?: string; name?: string; path?: string }
  outline?: { version?: number; pages?: unknown[] }
}

/**
 * 大纲确认视图选项（Plan 2b Task 3b 已交付；真实形态见 lib/client.js 的
 * makeOutlineReviewView）。api=数据面桥（缺省回 bundle 内 api）；
 * sendToSession=会话桥（确认成功后投递继续指令 / 修改指令投递给 Agent）；
 * onUpdated=确认/保存/重取后的记录回写（壳层据此切视图/续轮询）；onBack=返回。
 * initialPages / reviseText 为**仅测试注入**（stub React 无重渲染，
 * 冒烟经 options 构造未保存态与修改指令初值）。
 * 优先级契约（实现后审查修正）：task/onUpdated/onBack 同时支持经组件 props
 * 传入且**优先于** options（props 值为 undefined 视为未传 → 回落 opts）；
 * 冒烟 `makeOutlineReviewView(t, opts)({})` 旧形态由该兜底保持兼容。dirty
 * 基线 = 当前渲染 task.outline.pages 的派生值（无 useRef 手管）：保存成功 /
 * 版本重取后经 onUpdated(record) 让宿主前移基线。api/sendToSession 仅工厂级。
 */
export interface PptsOutlineOptions {
  task?: PptsOutlineTaskRecord
  api?(method: string, body: Record<string, unknown>): Promise<unknown>
  sendToSession?(text: string, workspaceId?: string): Promise<'submitted' | 'copied' | 'none'>
  onUpdated?(next: unknown): void
  onBack?(): void
  initialPages?: unknown[] | (() => unknown[])
  reviseText?: string
}

/**
 * 大纲确认视图工厂（Plan 2b Task 3b；真实形态见 lib/client.js）。核心控制点：
 * **大纲必须经用户确认才继续生成**。直接编辑只改本地副本（渲染期 outlineDiffers
 * 直算 dirty，常驻渲染的 sp-outline-dirty-banner / sp-discard-confirm 行按状态
 * display 切换）；落盘走 tasks.outline（新版本），确认走 tasks.confirmOutline
 * （version 必须等于当前 outlineVersion）；确认成功 → buildContinuePrompt 经
 * 会话桥投递 → onUpdated；版本不匹配 → tasks.get 重取载入新版本（不自动确认）
 * + sp-outline-resync 提示。类名契约（断言按全等匹配，勿复合拼接）：
 * sp-view-outline / sp-outline-head(sp-back·sp-task-title·sp-task-status) /
 * sp-outline-hint / sp-outline-pages > sp-outline-page(sp-page-index·
 * sp-page-title·sp-page-purpose·sp-page-bullets·sp-page-type·sp-page-ops>
 * sp-page-up|down|copy|delete) / sp-outline-add / sp-outline-dirty-banner>
 * sp-outline-save / sp-outline-revise-text / sp-outline-revise /
 * sp-revise-dirty-confirm>sp-discard-confirm(sp-revise-save·sp-revise-discard) /
 * sp-outline-confirm / sp-msg-ok·sp-msg-err / sp-outline-resync / sp-outline-empty。
 * 样式口径（2026-10-04 重排，实机反馈「裸表单与其他视图不一致」）：契约类
 * 各自持完整 token 配方——输入/下拉/要点域统一盒形（transparent 底 +
 * border-l3 发丝线 + focus business-primary），页操作四钮幽灵化（delete
 * hover error 色），添加页=虚线幽灵行，「让 Agent 修改」=描边钮（旧规则
 * 误把它渲染成虚线容器），「确认大纲并继续生成」=主色 CTA（复用
 * button-primary-fill/hover 令牌）；页码文案 outlinePageNoFmt（第 {n} 页 / Page {n}）。
 */
export function makeOutlineReviewView(
  t: (key: string, params?: Record<string, unknown>) => string,
  options: PptsOutlineOptions,
): (props?: PptsDetailProps) => unknown {
  return function OutlineReview() { return null }
}

/**
 * 生成进度视图原语（Plan 2b Task 4；真实形态见 lib/client.js 同名符号）：
 * agent 经 ppts_task 上报的 stage{key,index,total} 是**任意总步数**，面板固定
 * 渲染六阶段时间线——线性归一映射（Math.ceil 向上取整，保证「有汇报必有
 * active 步」）；fail 原因 / needs-input 问题统一取该 kind 的最近一条事件。
 */
/** 固定六阶段标签键（sp-step ×6 的渲染顺序）。 */
export const SP_STAGES: string[] = ['stageReceive', 'stageAnalyze', 'stageOutline', 'stageBuild', 'stagePackage', 'stageReview']

/** 单步状态：done（已过）/ active（进行中）/ pending（未到）。 */
export interface PptsProgressStep {
  key: string
  state: 'done' | 'active' | 'pending'
}

/** agent 上报的阶段投影（host TaskStage 的最小消费形状）。 */
export interface PptsProgressStage {
  key?: string
  index?: number
  total?: number
  detail?: string
}

/** 时间线映射：无 stage（或 index/total 非法）→ 全 pending；否则 index/total
 *  线性映射到六步（向上取整并钳位 1..6）。 */
export function progressSteps(stage: PptsProgressStage | null | undefined): PptsProgressStep[] {
  return SP_STAGES.map((key) => ({ key, state: 'pending' as const }))
}

/** 最近一条指定 kind 的事件（无 → null；events 按 host 追加序旧→新）。 */
export function lastEventOfKind(
  task: { events?: Array<{ at?: string; kind?: string; text?: string }> } | null | undefined,
  kind: string,
): { at?: string; kind?: string; text?: string } | null {
  return null
}

/** 进度视图记录的最小消费形状（tasks.get TaskRecord 的视图侧投影）。 */
export interface PptsProgressTaskRecord {
  id?: string
  title?: string
  status?: string
  workspace?: { id?: string; name?: string; path?: string }
  brief?: Record<string, unknown>
  outline?: { version?: number; pages?: unknown[] }
  stage?: PptsProgressStage
  events?: Array<{ at?: string; kind?: string; text?: string }>
}

/**
 * 生成进度视图选项。sendToSession=会话桥（重试启动/发送补充/重试阶段投递）；
 * openSession=壳层会话桥（Task 6 接线，冒烟传 stub）；onBackToOutline=错误恢复
 * 区「返回修改大纲」。answerText 为**仅测试注入**（stub React 无重渲染，
 * 冒烟经 options 构造补充回答初值）。
 * 优先级契约（实现后审查修正）：task/onUpdated/onBack/onBackToOutline/openSession
 * 同时支持经组件 props 传入且**优先于** options（props 值为 undefined 视为
 * 未传 → 回落 opts/默认 noop）；状态变体按**本次渲染的 task** 判定。
 * api/sendToSession/answerText 仅工厂级。
 */
export interface PptsProgressOptions {
  task?: PptsProgressTaskRecord
  api?(method: string, body: Record<string, unknown>): Promise<unknown>
  sendToSession?(text: string, workspaceId?: string): Promise<'submitted' | 'copied' | 'none'>
  onUpdated?(next: unknown): void
  onBack?(): void
  onBackToOutline?(): void
  openSession?(): void
  answerText?: string
}

/**
 * 生成进度视图工厂（Plan 2b Task 4；真实形态见 lib/client.js）。D1：
 * creating/waiting-launch/analyzing/building/reviewing/needs-input/failed/
 * cancelled 全部落在此视图；四个状态变体按 task.status **条件渲染**（启动
 * 恢复区/补充信息区/错误恢复区/只读终态）。D2 硬约束：取消 = tasks.update
 * status:'cancelled'（仅活跃态渲染 sp-cancel，不做 paused）；重试启动重投
 * 完整 Brief（buildTaskPrompt）成功后推 analyzing；发送补充（buildNeedsInput-
 * Prompt）成功后回 building；重试当前阶段（buildContinuePrompt）**不自动改
 * 状态**。类名契约（断言按 token 精确匹配，勿复合拼接）：sp-view-progress /
 * sp-progress-head(sp-back·sp-task-title·sp-task-status) / sp-progress-line /
 * sp-steps>sp-step(sp-step-done|sp-step-active|sp-step-pending) /
 * sp-progress-detail / sp-progress-events>sp-event / sp-launch-recovery
 * (sp-launch-retry·sp-launch-cancel) / sp-needs-input(sp-input-answer·
 * sp-needs-input-send) / sp-error-recovery(sp-fail-retry·sp-fail-back-outline)
 * / sp-cancel / sp-open-session / sp-terminal-note / sp-msg-ok·sp-msg-err。
 */
export function makeProgressView(
  t: (key: string, params?: Record<string, unknown>) => string,
  options: PptsProgressOptions,
): (props?: PptsDetailProps) => unknown {
  return function Progress() { return null }
}

/** 结果视图记录的最小消费形状（tasks.get TaskRecord 的视图侧投影）。 */
export interface PptsResultTaskRecord {
  id?: string
  title?: string
  status?: string
  workspace?: { id?: string; name?: string; path?: string }
  brief?: { format?: string; [k: string]: unknown }
  outline?: { version?: number; pages?: unknown[] }
  artifacts?: Array<{ type?: string; path?: string; status?: string }>
}

/**
 * 结果视图选项。sendToSession=会话桥（继续修改投递 / 丢失产物重新生成）；
 * onUpdated=tasks.update 成功回执（building → 壳层路由进进度视图）。
 * continueText 为**仅测试注入**（stub React 无重渲染，冒烟经 options 构造
 * 继续修改草稿初值，与 reviseText/answerText 同法）。
 * 优先级契约（实现后审查修正）：task/onUpdated/onBack 同时支持经组件 props
 * 传入且**优先于** options（props 值为 undefined 视为未传 → 回落 opts/默认
 * noop）；产物清单/摘要按**本次渲染的 task** 计算。api/sendToSession/
 * continueText 仅工厂级。
 */
export interface PptsResultOptions {
  task?: PptsResultTaskRecord
  api?(method: string, body: Record<string, unknown>): Promise<unknown>
  sendToSession?(text: string, workspaceId?: string): Promise<'submitted' | 'copied' | 'none'>
  onUpdated?(next: unknown): void
  onBack?(): void
  continueText?: string
}

/**
 * 产物路径复制原语（Plan 2b Task 5；真实形态见 lib/client.js）。
 * navigator.clipboard 优先，其次显式 impl 注入（{ writeText } 形状，供冒烟）；
 * 两者皆缺静默 resolve——复制失败绝不抛错。
 */
export function copyText(text: string, impl?: { writeText?(value: string): unknown }): Promise<void> {
  return Promise.resolve()
}

/**
 * 结果视图工厂（Plan 2b Task 5；真实形态见 lib/client.js）。D3 硬约束：
 * 产物**无下载路由**——条目操作 = 复制路径（copyText）+ missing 时的
 * 「重新生成」（buildRegeneratePrompt 经会话桥，不改状态）。继续修改 =
 * buildContinueEditPrompt 投递，submitted 后 tasks.update status:'building'
 * → onUpdated；copied/none → sp-msg-err 不发 tasks.update。摘要行页数取
 * outline.pages.length；措辞按 brief.format 选键（html → resultSummaryHtml、
 * 其余 → resultSummaryPptx，实现后审查修正）。快捷 chip 四个只填文案不发送。
 * 类名契约：sp-view-result / sp-result-head(sp-back·sp-task-title·
 * sp-task-status) / sp-result-summary / sp-artifacts>sp-artifact
 * (sp-artifact-type·sp-artifact-status·sp-artifact-path·sp-artifact-copy·
 * sp-artifact-regen) / sp-artifacts-empty / sp-result-continue
 * (sp-result-continue-text·sp-result-submit·sp-result-quick>
 * sp-result-quick-chip×4) / sp-msg-ok·sp-msg-err。
 */
export function makeResultView(
  t: (key: string, params?: Record<string, unknown>) => string,
  options: PptsResultOptions,
): (props?: PptsDetailProps) => unknown {
  return function Result() { return null }
}

/**
 * 任务索引条目（client 侧类型参考，形状镜像 host 的 `TaskIndexEntry`）：
 * `tasks.list` 返回的列表元素，列表渲染只读它（host 侧不逐任务读盘）。
 * `format` 目前只用于展示，`makeRecentView` 未消费它（保留给 Plan 2b 的筛选行）。
 */
export interface PptsTaskIndexEntry {
  id: string
  title: string
  status: string
  format?: string
  workspaceId?: string
  workspaceName?: string
  createdAt?: string
  updatedAt?: string
}

/**
 * 最近任务视图选项（Task 7 已交付；真实形态见 lib/client.js 的 makeRecentView）。
 * tasks / loadErr / refresh 由面板壳共享的任务列表状态注入；onOpen / onNewTask
 * 是**恢复落点判定**的注入点（默认实现只返回 viewForStatus(status) / SP_VIEW_NEW 字符串——
 * Plan 2b Task 6 起壳层传入真实实现：onOpen=openTask（openTaskRecord 取完整记录进
 * 详情三视图）、onNewTask 切回新建任务视图）。
 */
export interface PptsRecentViewOptions {
  tasks?: PptsTaskIndexEntry[]
  /** 列表加载失败原因（非空即渲染错误态 sp-recent-error，而不是伪装成空列表）。 */
  loadErr?: string
  refresh?(): Promise<unknown>
  /** 打开任务（sp-task-open 的 onClick 载荷）；默认返回 viewForStatus(task.status)。 */
  onOpen?(task: PptsTaskIndexEntry | null): string
  /** 空态引导去向；默认返回 SP_VIEW_NEW。 */
  onNewTask?(): string
}

/**
 * 最近任务视图工厂（Task 7 已交付；真实形态见 lib/client.js 的 makeRecentView）。
 * 返回的组件视图根自持 `sp-view-recent`，结构（className 是断言契约）：
 * 按 statusGroupOf 分四组，容器依次 `sp-group-attention` / `sp-group-active` /
 * `sp-group-failed` / `sp-group-done`（数组顺序即渲染顺序——待处理优先，
 * **空分组不渲染**），组标题文案键 groupAttention / groupActive / groupFailed /
 * groupDone；条目 `sp-task-item` = 标题 `sp-task-title` + 状态徽标 `sp-task-status` +
 * 工作区名 `sp-work-name` + 更新时间 `sp-task-time` + 打开按钮 `sp-task-open`
 * （`onOpen(task)`，Plan 2b Task 6 起壳层传入 openTask 真实打开，默认实现仍只做
 * viewForStatus 判定）。
 * 空列表渲染 `sp-recent-empty`（文案 recentEmpty）；loadErr 非空渲染
 * `sp-recent-error` + 重试按钮 `sp-recent-retry`（文案 retry，点击 refresh）。
 * 未归类状态（cancelled / 未知）并入 active 容器，徽标仍显示真实状态。
 */
export function makeRecentView(
  t: (key: string, params?: Record<string, unknown>) => string,
  options: PptsRecentViewOptions,
): (props?: Record<string, unknown>) => unknown {
  return function RecentView() { return null }
}

/** 模板选择器的一张卡片（内置来自 builtinTemplates，用户来自 templates）。 */
export interface PptsTemplateCard {
  id: string
  name: string
  /** 内置模板为 'builtin'；用户模板由视图按来源补 'user'。 */
  source?: 'builtin' | 'user'
  description?: string
  /** 内置模板的适用场景（用户模板通常没有）。 */
  scenario?: string
  tags?: string[]
  accent?: string
  /** 内置模板：16:9 版式样张（SVG 源码）——面板编为 data URI 渲染真实缩略图；缺失回退 accent 底色。 */
  thumbSvg?: string
  /** 用户模板：是否当前默认模板（视图按 defaultTemplate 标注，渲染 sp-tpl-default）。 */
  isDefault?: boolean
}

/**
 * 模板选择器选项（Task 4 已交付；真实形态见 lib/client.js 的 makeTemplatePicker）。
 * onPick 的载荷与 PptsBriefState.templateChoice 三态**同构**：
 * 模板对象 / 'none'（不使用模板）/ ''（跟随默认模板）。
 */
export interface PptsTemplatePickerOptions {
  builtin?: PptsTemplateCard[]
  user?: PptsTemplateCard[]
  onPick?(choice: '' | 'none' | { id: string; name: string; source: string }): void
  onClose?(): void
}

/**
 * 模板选择器工厂（Task 4 已交付；真实形态见 lib/client.js 的 makeTemplatePicker）。
 * 结构（className 是断言契约，纯内存筛选、不发请求）：
 * 根 `sp-tpl-picker`；筛选 `sp-tpl-filter`（全部/插件内置/我的模板）+ 搜索
 * `sp-tpl-search`；分组容器 `sp-tpl-group-builtin` / `sp-tpl-group-user`；
 * 卡片 `sp-tpl-card` = 缩略图 `sp-tpl-thumb`（内置 thumbSvg→data URI img，回退 accent；用户 item.thumb→/super-ppts/templates/thumb/<id>，无图主题化占位）+
 * 来源标签 `sp-tpl-source`（文本 tplBuiltin / tplUser，不依赖颜色）+ 可选默认标记
 * `sp-tpl-default` + 使用按钮 `sp-tpl-use`；「不使用模板」`sp-tpl-none` 与
 * 「跟随默认模板」`sp-tpl-follow` 是两个并列选项，另有管理入口 `sp-tpl-manage`。
 */
export function makeTemplatePicker(
  t: (key: string, params?: Record<string, unknown>) => string,
  options: PptsTemplatePickerOptions,
): (props?: Record<string, unknown>) => unknown {
  return function TemplatePicker() { return null }
}

/* 后续任务符号（此处仅 JSDoc 引用，实现由各自任务追加到 lib/client.js）：
 * - api(method, body)：既有实现，复用为任务数据面客户端（tasks.* / templates.list）。
 * Task 6 的 sendToChatV4 / createTaskAndStart / buildTaskPrompt 已在上文给出
 * 类型同构形态（见各符号 JSDoc）。 */

/**
 * 素材上传（Task 5 已交付；真实形态见 lib/client.js 的
 * `function uploadMaterial(taskId, file)`）：原始流式 POST 到
 * `/super-ppts/tasks/upload?taskId=&name=`（body 即 File/Blob，不套 JSON 信封），
 * 返回宿主登记的素材信息 `{ name, size, path }`；宿主拒绝（信封 ok:false）时
 * 抛出带宿主 message 的错误，不静默吞掉。
 * 只登记到**已有任务**：任务尚未创建时素材先留在视图的本地待上传队列
 * （materials 条目的 file 字段），任务落盘后由 Task 6 的编排逐项调用本函数。
 */
export function uploadMaterial(
  taskId: string,
  file: { name?: string; size?: number },
): Promise<{ name: string; size: number; path: string }> {
  return Promise.resolve({ name: file.name ?? 'material', size: file.size ?? 0, path: '' })
}

/** v4 会话桥结果：'submitted' = 已写入并自动提交；'copied' = 降级剪贴板；'none' = 全失败。 */
export type SendToChatV4Result = 'submitted' | 'copied' | 'none'

/** 0.1.7 sessions 服务消费面（contract/sessions.ts ISessions 的最小投影）。 */
interface SessionsFace {
  list?: { getSnapshot?(): { byId?: Record<string, { retainedBy?: Record<string, number> }>; current?: string } }
  create?(opts?: { workspaceId?: string }): Promise<string>
  open?(id: string): void
  scope?(id: string): unknown
  binding?(id: string): { ctx?: unknown } | undefined
  using?<T>(id: string, options: { source: string }, operation: (reference: unknown) => T | Promise<T>): Promise<T>
}

/** 0.1.7 uiWorkspace 消费面（navigation.ts UiWorkspace 的最小投影）。 */
interface UiWorkspaceFace {
  openWorkspace?(workspaceId: string, beforeOpen?: (sessionId: string) => void): Promise<void>
  openSession?(target: string): void
}

/**
 * 当前会话 id（0.1.7 口径）：mainView 持有者优先——uiWorkspace navigation 以
 * `retain(target, { source: 'mainView' })` 持有选择态，读
 * `byId[id].retainedBy.mainView > 0`（ui-open-in-app / ui-session 同口径）；
 * 旧宿主（≤0.1.6）回退 `list.getSnapshot().current` 直读。找不到返回 null。
 * （真实形态见 lib/client.js 的 currentSessionId。）
 */
export function currentSessionId(sessions?: SessionsFace): string | null {
  try {
    const list = sessions?.list?.getSnapshot?.()
    const byId = list?.byId
    if (byId) {
      for (const id of Object.keys(byId)) {
        const row = byId[id]
        if (row?.retainedBy && ((row.retainedBy.mainView ?? 0) > 0)) return id
      }
    }
    return typeof list?.current === 'string' && list.current ? list.current : null
  } catch { return null }
}

/**
 * 输入壳解析（uiConversation.fillDraft 同口径）：`conversation.input.for(actx)`。
 * 0.1.7：`scope(id)` 只借**已 retain** 的 generation（`binding(id)?.ctx` 兜底）；
 * 旧宿主：`actx.conversation` 直读。要求 setDraft 在场；submit 单独判。
 * （真实形态见 lib/client.js 的 inputShellFor。）
 */
export function inputShellFor(
  ctx: PptsClientContext,
  sessions: SessionsFace | undefined,
  sessionId: string,
): { setDraft(t: string): void; submit?(): void } | null {
  try {
    let actx = sessions?.scope?.(sessionId) as Record<string, unknown> | undefined
    if (!actx) actx = sessions?.binding?.(sessionId)?.ctx as Record<string, unknown> | undefined
    if (!actx) return null
    const get = (ctx as unknown as { get?(name: string): unknown }).get
    const conversation = ((typeof get === 'function' ? get.call(ctx, 'conversation') : null)
      ?? actx.conversation) as { input?: { for?(c: unknown): { setDraft?(t: string): void; submit?(): void } } } | undefined
    const shell = typeof conversation?.input?.for === 'function' ? conversation.input.for(actx) : null
    return shell && typeof shell.setDraft === 'function' ? shell : null
  } catch { return null }
}

/** 挂载重试参数：0.1.7 conversation 挂载异步，openSession 后输入壳可能迟到位。 */
export const SP_BRIDGE_RETRIES = 6
export const SP_BRIDGE_RETRY_MS = 200

/**
 * 写草稿 + 自动提交（带挂载重试）。返回 'submitted' | 'no-submit' | 'failed'。
 * setDraft 先于 submit（顺序不可颠倒）；有草稿无 submit 时不假装提交成功。
 * （真实形态见 lib/client.js 的 deliverToSession。）
 */
export function deliverToSession(
  ctx: PptsClientContext,
  sessions: SessionsFace | undefined,
  sessionId: string,
  text: string,
  attempt = 0,
): Promise<'submitted' | 'no-submit' | 'failed'> {
  const shell = inputShellFor(ctx, sessions, sessionId)
  if (shell) {
    try {
      shell.setDraft(text)
      if (typeof shell.submit === 'function') { shell.submit(); return Promise.resolve('submitted') }
      return Promise.resolve('no-submit')
    } catch { /* 写入失败：按未挂载重试 */ }
  }
  if (attempt + 1 < SP_BRIDGE_RETRIES) {
    return new Promise<void>((resolve) => { setTimeout(resolve, SP_BRIDGE_RETRY_MS) })
      .then(() => deliverToSession(ctx, sessions, sessionId, text, attempt + 1))
  }
  return Promise.resolve('failed')
}

/**
 * 会话桥 v4（0.1.7 契约对齐；真实形态见 lib/client.js 的
 * `function sendToChatV4(ctx, text, workspaceId)`——模块级函数，ctx 显式传入，
 * 供 createTaskAndStart 与冒烟 __testHooks 直接调用）。
 *
 * 1) 会话落点：同工作区 → 当前会话（mainView 持有者）；跨工作区/无会话 →
 *    uiWorkspace.openWorkspace(ws, beforeOpen)（beforeOpen 同步收到落点 id）；
 *    工作区列表空 → sessions.create() + openSession；定位失败 → 降级。
 * 2) 递送：`sessions.using(id, { source: 'dsh-super-ppts' }, op)` 持引用
 *    （0.1.7 scope 借代的前提；using 缺席的旧宿主直接递送）。
 * 3) deliverToSession：setDraft → submit，输入壳挂载迟到位按重试参数等待。
 *    **若 submit 不存在或任一步失败，不得假装提交成功**——一律降级剪贴板桥，
 *    绝不返回 'submitted'（否则 createTaskAndStart 会把没启动的任务置成
 *    analyzing，用户以为在做其实没动）。
 * 4) 剪贴板降级=模块级 clipboardFallback(ctx, text)：'copied' | 'none'。
 */
export async function sendToChatV4(
  ctx: PptsClientContext,
  text: string,
  workspaceId?: string,
): Promise<SendToChatV4Result> {
  const sessions = (ctx as unknown as { sessions?: SessionsFace }).sessions
  const uiWorkspace: UiWorkspaceFace | undefined = ctx.uiWorkspace
  const workspaces = ctx.workspaces
  const backToChat = (): void => {
    try { (ctx as unknown as { layout?: { selectPanel?(id: unknown): void } }).layout?.selectPanel?.(null) } catch { /* 服务不可达:留在当前面板 */ }
  }
  const fallback = async (): Promise<SendToChatV4Result> => {
    let copied = false
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        copied = await navigator.clipboard.writeText(text).then(() => true).catch(() => false)
      }
    } catch { /* 剪贴板不可用 */ }
    if (!copied) return 'none'
    try {
      const current = currentSessionId(sessions)
      if (!current && typeof sessions?.create === 'function') {
        await sessions.create().then(async (id) => {
          try {
            // 0.1.7：openSession 选中并展示（旧宿主 sessions.open）
            if (typeof uiWorkspace?.openSession === 'function') uiWorkspace.openSession(id)
            else sessions?.open?.(id)
          } catch { /* 已选中 */ }
        }).catch(() => { /* 无落点 */ })
      }
    } catch { /* 服务不可达 */ }
    backToChat()
    return 'copied'
  }
  try {
    if (!sessions?.list?.getSnapshot) return fallback()
    const current = currentSessionId(sessions)
    const wsList = workspaces?.list?.getSnapshot?.() ?? null
    let wsOfCurrent: string | null = null
    if (current && wsList) {
      for (const item of wsList.items) {
        if (item.sessionIds.includes(current)) { wsOfCurrent = item.workspaceId; break }
      }
    }
    const wantsSwitch = workspaceId !== undefined && workspaceId !== '' && wsOfCurrent !== workspaceId
    let sessionId: string | null | undefined = current
    if (!current || wantsSwitch) {
      if (typeof uiWorkspace?.openWorkspace === 'function' && wsList && wsList.items.length > 0) {
        const target = workspaceId || wsOfCurrent || wsList.items[0].workspaceId
        let landed: string | null = null
        // beforeOpen 同步收到落点会话 id（0.1.7 契约；被后续导航超时时跳过 → 回退 mainView 判定）
        await uiWorkspace.openWorkspace(target, (id) => { landed = id })
        sessionId = landed ?? currentSessionId(sessions)
      } else if (typeof sessions.create === 'function') {
        sessionId = await sessions.create()
        try {
          if (typeof uiWorkspace?.openSession === 'function') uiWorkspace.openSession(sessionId)
          else sessions?.open?.(sessionId)
        } catch { /* 已选中 */ }
        backToChat()
      } else {
        sessionId = null
      }
    }
    if (sessionId === null || sessionId === undefined) return fallback()
    backToChat()
    const deliver = async (): Promise<SendToChatV4Result> => {
      const outcome = await deliverToSession(ctx, sessions, sessionId as string, text)
      return outcome === 'submitted' ? 'submitted' : fallback()
    }
    // 0.1.7：递送期持引用（scope 借代的前提）；using 缺席（旧宿主）直接递送。
    if (typeof sessions?.using === 'function') {
      return await sessions!.using!(sessionId, { source: 'dsh-super-ppts' }, deliver)
        .catch(() => fallback())
    }
    return await deliver()
  } catch {
    return fallback()
  }
}

/** 挂载设置页「演示文稿」区块 + 左侧栏任务面板（makePanelsView）。 */
export function apply(ctx: PptsClientContext): void {
  ctx.effect(() => ctx.locale.register('superPpts', { zh: {}, en: {} }), 'dsh-super-ppts: section dictionaries')
  const t = ctx.locale.bind('superPpts')
  // 设置页导航图标：标记本插件行后由 CSS 把齿轮换成幕布字形（见功能面 5）。
  ctx.effect(() => registerSettingsNavIcon(() => t('nav')), 'dsh-super-ppts: settings navigation icon')
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      { name: 'settings.section', id: 'super-ppts', order: 20, label: () => t('nav'), locale: 'superPpts' },
      // 真实组件形态见 lib/client.js 的 makeStatefulComponent() 产物
      function Stateful() { return null },
    ),
  )
  // 0.1.5 左侧栏原生接入:panellist 图标行 + main keyed 任务面板壳
  // （makePanelsView,真实形态见 lib/client.js）;宿主 ≤0.1.4 软回退。
  ctx.slots.inject('sidebar.panellist', () => {
    const disposeIcon = ctx.slots.register(
      { name: 'sidebar.panellist', id: 'super-ppts-panel', order: 100, label: () => t('nav'), locale: 'superPpts' },
      function PanelIcon() { return null },
    )
    const disposePanel = ctx.slots.register(
      { name: 'main', key: 'super-ppts-panel' },
      // 任务面板壳（makePanelsView(t, { api, createTask, uploadMaterial })）：
      // createTask 注入的是**绑定本 ctx 的完整编排**——
      // `function (input) { return createTaskAndStart(ctx, input) }`
      // （Task 6：落盘 → 素材上传 → 会话桥 v4 提交 → 状态推进；单参调用形状与
      // { task, phase } 返回语义不变，真实形态见 lib/client.js）：
      // root 面板接收全局标准 props useWorkspaces（工作区选择行，
      // 选择器用法 useWorkspaces(s => s.items)；旧宿主缺失时行隐藏）。
      function Workbench() { return null },
    )
    return () => { disposePanel(); disposeIcon() }
  })
}


/* ── 流水线（Job）视图（lib/client.js 手写实现；本节为同构参考）──
 * SP_VIEW_JOBS = 'jobs'：顶部第三个 tab「流水线」。
 * makeJobsView：jobs.list + templates.list，创建 Job（brief/format/templateId）。
 * makeJobDetailView：阶段轨 SP_JOB_STAGES、六个闸门、qc.run、gates.approve/reject、
 * workorders.claim/complete/fail、产物 revision 与 blockers 展示。
 * 机器门由宿主跑脚本；用户门只经 UI 批准/驳回。
 */
export const SP_VIEW_JOBS = 'jobs'
export function makeJobsView(t: unknown, options: Record<string, unknown>): unknown { return null }
export function makeJobDetailView(t: unknown, options: Record<string, unknown>): unknown { return null }

/* 单一工作区（2026-11-07 收敛）：不再有「新建任务 / 最近任务 / 流水线」三个并列 tab；
 * 默认落 makeJobsView（Jobs + 历史任务），主按钮「新建制作」进 makeNewTaskView，
 * 创建走 startJob（jobs.create → 素材上传 → gates.approve G0）后直接进 Job 详情。
 * 旧 task 只在「历史任务」中只读打开，不再新建。 */

/* 新建制作（2026-11-07）：主表单 + 右侧摘要卡两栏；模型选择读 ctx.modelDirectories catalog，
 * 选中项随 jobs.create 落库，派出工单时 sendToChatV4 应用到承载会话。 */

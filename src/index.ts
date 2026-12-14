/**
 * dsh-super-ppts Host 入口（DSH/Cordis 插件）。
 *
 * 职责（刻意保持最小面）：
 * 1. 旧预设清理：DSH 0.1.16 起 agent-presets 按 agent.cordis.yml 组合挂载，
 *    插件自造预设已失效；apply 时幂等清理历史版本写入的
 *    ~/.dsh/.agent-presets/super-ppts/（best-effort，失败不阻断加载）。
 * 2. 能力通告：向 systemPrompt 注册一段能力说明 section（可经
 *    config.announceToAgent 关闭）。具体生成工作流由技能层（skills/ppts-pptx、
 *    skills/ppts-html）承载，提示词里不重复技能正文，避免上下文膨胀。
 * 3. 原生工具注册：ppts_check（环境自检）、ppts_render（渲染验收）、
 *    ppts_templates（模板库与生成偏好查询）、ppts_task（演示任务状态桥：
 *    阶段上报 / 大纲闸门 / 产物登记）。
 * 4. 设置页通道：注册 /super-ppts HTTP 路由（模板上传 + JSON 操作面），
 *    供 Web 设置页「演示文稿」菜单项管理用户 PPTX 模板库与生成偏好
 *    （存储见 templates.ts，路由见 routes.ts）。
 *
 * Cordis 契约（实装冒烟抓过的坑）：
 * - host 侧访问的每个 ctx 服务必须经命名导出 `inject` 声明——
 *   `cannot get property "systemPrompt" without inject` 即漏声明症状；
 * - apply 返回 disposer（cordis fiber 释放时自动回收注册项），
 *   不需要 effect 包裹；effect 内部注册项由各自的 effect disposer 回收。
 *
 * 工程红线（对照 dsh 插件已知坑）：
 * - 零 npm 依赖：host 侧只用 node 内置模块 + ctx 服务，不 import 任何
 *   未声明的包（github 直装不落空壳坑的前提之一）；
 * - 本地服务面仅限插件自有路由（/super-ppts/*，信任围栏 + 无状态查询/上传），
 *   不监听新端口；PPTX 渲染验收走 CLI（tools.ts → compiler/ 与
 *   skills/ppts-pptx/scripts/），HTML 产物是单文件直接浏览器打开；
 * - 所有外部进程调用一律 execFile 参数数组，禁止 shell 字符串拼接。
 */
import { rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { packageRoot } from './paths.js'
import { DSH_HOME } from './templates.js'
import { registerPptsRoutes, type PptsWebServerFace } from './routes.js'
import { pptsCheckTool, pptsContractTool, pptsJobTool, pptsRenderTool, pptsTaskTool, pptsTemplatesTool, type DshToolDefinition } from './tools.js'

export { packageRoot }

/** Stable Cordis plugin name. */
export const name = 'dsh-super-ppts'

/** apply 内访问的 ctx 服务（漏声明即抛 without inject）。 */
export const inject = ['systemPrompt', 'tools', 'webServer']

const SECTION_ORDER = 206

export const SUPER_PPTS_GUIDANCE = `本机已安装 dsh-super-ppts 插件（演示文稿超级插件）。三交付线：1) PPTX 可编辑交付——设计流程编排（需求确认→页面结构→视觉方向锁定→生成→结构机检→PPTX→PDF→PNG 渲染验收→返工），引擎为 pptx-designer Python 库（用 ppts_check 工具自检环境）；2) HTML 在线演示交付——8 种形态（翻页演示 slide-deck、流程图 flowchart、协议可视化 protocol-viz、架构图动画 arch-diagram、卡片剧场 card-theater、学霸笔记 scholar-notes、视频分镜 video-shots、手机 UI 演示 phone-ui），单文件 HTML 直接浏览器打开；3) 参考图重建交付——用户给截图/参考图要求「复刻/还原为可编辑 PPT」时，按技能线 super-ppts-rebuild 的元素盘点→原生重建→逐元素对账流程执行。用户提到「做PPT / 演示文稿 / 幻灯片 / 汇报 / 演示动画 / 翻页 HTML / 复刻这张图」时：先确认交付线（可编辑 PPTX / HTML 演示 / 参考图重建），再按插件包根 skills/ 对应技能线的工作流执行（包根见本通告所属插件的安装位置，不要猜测路径）。模板能力：内置模板（source=builtin，随插件版本提供）与用户上传模板（设置页「演示文稿」维护，source=user）都经 ppts_templates 查询；模板任务在生成前必须先用 ppts_contract（action=ensure/get）读取模板排版契约，按 levelRules 的 role/字体/字号生成，并给每个文本 shape 打 sp:<role> 标签；契约 missing/ambiguous 时停下让用户补规范或选择自由设计（用户在面板选定 status=free 后只跑通用结构/排版门），不得按默认排版继续；凡用户要求「按模板 X 制作 / 用我的模板」，或 Brief 涉及模板：先调 ppts_templates 拿模板信息与偏好，再按技能线 VI Build 模板化路径生成（先跑技能线的 template_thumbnails 逐页看版式再选）；action=history 返回生成画像（常用形态/模板/风格、大纲返工率），Brief 确认时可作默认值提案——历史偏好让位于用户当下要求。流水线任务：若消息以「【流水线工单】」开头，用 ppts_job 处理工单：规划工单必须先用 action=plan 提交逐页规划 pages 与 visualDirection（这是 G1 批准的前置条件），再用 action=claim/complete/fail 回执，产物用 action=artifact 登记；机器闸门由宿主脚本判定，用户闸门不能由工具批准；不要自行宣称已通过。任务状态桥：若用户消息或 Brief 中出现「任务 ID：<id>」（由侧边栏「演示文稿」工作台创建的任务），必须用 ppts_task 上报进度——action=stage 上报阶段，action=outline 提交页面大纲（{title,purpose,bullets,pageType}[]）后**立即停止**，等待用户在工作台确认大纲；收到「大纲已确认」消息后再继续生成，并用 ppts_task get 核对 confirmedOutlineVersion；完成后用 action=artifact 登记产物路径（PPTX 与 PDF 副本各登记一条），产物登记后用 done 申请完成（completed）；模板任务宿主会先跑结构/排版/模板一致性三道门，返回 ok:false + code=qc-blocked 时按 blockers 修生成脚本后重试，不得绕过；缺信息用 needs-input，失败用 fail。`

export interface Config {
  enabled?: boolean
  announceToAgent?: boolean
  registerTools?: boolean
  /** 上传模板体积上限（MB），默认 100。 */
  uploadLimitMb?: number
}

interface SystemPromptService {
  section(spec: { name: string; order: number; text: string }): () => void
}

interface ToolsService {
  register(definition: DshToolDefinition): () => void
}

/** apply 收到的 ctx 服务面（只列出 inject 声明过的；effect/get 为 cordis ctx 自带）。 */
interface PluginContext {
  systemPrompt: SystemPromptService
  tools: ToolsService
  webServer: PptsWebServerFace
  effect(fn: () => () => void, name?: string): () => void
  get(name: string): unknown
}

/**
 * 旧预设候选位（去重）：历史版本写死 ~/.dsh/.agent-presets/super-ppts；
 * 同一段历史代码在宿主 home 部署下实际落位 <宿主 home>/.agent-presets/super-ppts。
 * 两处都清（幂等；与 templates.ts 同一套 home 解析口径）。
 */
function legacyPresetDirs(): string[] {
  const candidates = new Set<string>([
    join(DSH_HOME, '.agent-presets', 'super-ppts'),
    join(homedir(), '.dsh', '.agent-presets', 'super-ppts'),
  ])
  return [...candidates]
}

/** 清理旧版本安装的插件预设目录（幂等 best-effort；失败静默跳过）。 */
function removeLegacyPresetDir(): void {
  for (const dir of legacyPresetDirs()) {
    try {
      rmSync(dir, { recursive: true, force: true })
    } catch {
      // 清理失败（目录权限等）不阻断插件加载，不影响其余功能
    }
  }
}

/** 注册旧预设清理 + 能力通告 + 原生工具 + 设置页路由；返回组合 disposer。 */
export function apply(ctx: PluginContext, config: Config = {}): () => void {
  if (config.enabled === false) return () => {}

  removeLegacyPresetDir()

  const disposers: Array<() => void> = []
  if (config.announceToAgent !== false) {
    disposers.push(
      ctx.systemPrompt.section({
        name: 'plugin:dsh-super-ppts',
        order: SECTION_ORDER,
        text: SUPER_PPTS_GUIDANCE,
      }),
    )
  }
  if (config.registerTools !== false) {
    disposers.push(ctx.tools.register(pptsCheckTool))
    disposers.push(ctx.tools.register(pptsRenderTool))
    disposers.push(ctx.tools.register(pptsTemplatesTool))
    disposers.push(ctx.tools.register(pptsContractTool))
    disposers.push(ctx.tools.register(pptsJobTool))
    disposers.push(ctx.tools.register(pptsTaskTool))
  }
  // 设置页通道：模板上传 + JSON 操作面（存储 ~/.dsh/super-ppts/）。
  // 上限默认 100 MB（PPTX 模板的宽松上限），cordis.yml patch 可调。
  disposers.push(
    ctx.effect(
      () =>
        registerPptsRoutes(ctx, {
          uploadLimitBytes: Math.max(1, config.uploadLimitMb ?? 100) * 1024 * 1024,
        }),
      'dsh-super-ppts: /super-ppts routes',
    ),
  )
  return () => {
    for (const dispose of disposers) {
      try {
        dispose()
      } catch {
        // 回收失败不阻断卸载
      }
    }
  }
}

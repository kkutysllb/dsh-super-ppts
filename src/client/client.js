/**
 * DSH Web GUI Client Extension for dsh-super-ppts.
 *
 * BUILD NOTE: 本文件是客户端 UI 的唯一手写真源；`lib/client.js` 由
 * `node scripts/build-client.mjs`（npm run build 的一部分）逐字复制生成，
 * 不要再直接改 lib/client.js。dsh 的 client 模块加载器要求特定 bundle 形态：
 * 必须经 `window.__ModuleLoader__.load({ id, factory, meta })` 自注册、经
 * `exports.apply` 暴露扩展并 `return module.exports`；裸 ESM `export` 不会注册，
 * 触发："bundle .../client.js loaded without registering \"dsh-super-ppts\" via __ModuleLoader__.load"。
 *
 * 设置页「演示文稿」菜单项：
 * - 经 ctx.slots 注册 `settings.section`（导航 id: super-ppts）；
 * - 模板库管理：上传 .pptx（原始流式 → /super-ppts/upload）、命名/重命名、
 *   描述、设为默认、删除；
 * - 生成偏好：默认交付形态 / 渲染验收策略 / 输出目录 / 风格偏好备注；
 * - 数据面走 /super-ppts/api/<method>（POST JSON，{ok,value}/{ok,error} 信封），
 *   与 host 侧 routes.ts 一一对应；
 * - 双语文案走 ctx.locale（命名空间 superPpts）。
 *
 * inject 声明（exports.inject）是 cordis 服务名；package.json →
 * dsh.client.inject 声明对应 runtime 包，两处缺一即抛
 * "cannot get property ... without inject"。
 */
/** Module-registration meta reads this after the factory materializes (DSH 0.3 renderer). */
var __SP_CLIENT_CSS__ = "";

window.__ModuleLoader__.load({
	id: "dsh-super-ppts",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		const React = require("react");

		var NS = "superPpts";
		var API = "/super-ppts/api";
		var UPLOAD = "/super-ppts/upload";
		// 模板缩略图路由（上传时生成的 <id>.thumb.*，见 templates.ts generateTemplateThumb）
		var THUMB_BASE = "/super-ppts/templates/thumb";
		var BUILTIN_THUMB_BASE = "/super-ppts/templates/builtin-thumb";

		/* ── 双语文案（zh / en）──────────────────────────────── */

		var zh = {
			nav: "演示文稿",
			title: "演示文稿",
			workTitle: "演示文稿工坊",
			promptBase: "做一个演示文稿：{topic}",
			promptTpl: "按模板 {tpl} 制作：{topic}",
			promptPptx: "做一个 PPTX 演示：{topic}",
			promptHtml: "做一个 HTML 演示：{topic}",
			workIntro: "选好工作区、交付形态与模板，写一句话主题；「放入输入框」后回到对话确认，回车即发。模板上传与管理在 设置 → 演示文稿。",
			sendToChat: "放入对话输入框",
			quickTitle: "快速开始",
			quickHint: "点一条填入主题，内容可自由修改",
			q1Label: "季度汇报",
			q1Text: "把这份季度经营数据做成一页纸高管汇报，突出关键指标与结论",
			q2Label: "项目复盘",
			q2Text: "做一份项目复盘演示：目标回顾、结果对比、问题与改进计划",
			q3Label: "产品发布",
			q3Text: "为新产品发布做一页演示：一句话卖点、三个核心特性、行动号召",
			q4Label: "教学课件",
			q4Text: "把这份知识点整理成教学课件：由浅入深，配图示与练习",
			q5Label: "技术分享",
			q5Text: "做一份技术分享演示：问题背景、方案架构、效果数据",
			q6Label: "读书笔记",
			q6Text: "把这份读书笔记做成视觉化演示：核心观点、金句与行动启发",
			q7Label: "周报总结",
			q7Text: "把本周工作总结成一页汇报：完成事项、数据结果、下周计划",
			q8Label: "数据看板",
			q8Text: "把这组数据做成可视化演示：趋势、对比与异常标注",
			topicLabel: "主题",
			topicPlaceholder: "例如：把这份季度经营数据做成一页纸高管汇报",
			formatLabel: "交付形态",
			formatFollow: "跟随生成偏好",
			templateLabel: "模板",
			templateNone: "不使用模板",
			sentCopied: "提示词已复制并回到会话——粘贴(⌘V / Ctrl+V)后回车发送",
			sentClipboard: "已复制创作提示词，请粘贴到对话发送",
			sendNone: "无法自动填入，请手动把提示词粘贴到对话",
			topicRequired: "先写一句主题",
			tplGalleryTitle: "模板速览",
			tplGalleryHint: "「使用」即选入上方表单；上传/重命名/删除在设置页",
			useTpl: "使用",
			defaultTemplateLabel2: "默认",
			intro: "管理 PPT 模板库与生成偏好。上传并命名模板后，对话里直接说「按模板 <名称> 制作」即可让 Agent 使用。",
			templates: "模板库",
			empty: "还没有模板。上传一个 .pptx 模板并命名，之后即可在对话中按名称使用。",
			upload: "上传模板",
			uploadHint: "选择 .pptx 文件（默认上限 100 MB，可经 cordis.yml patch 调整），命名后上传。",
			chooseFile: "选择 .pptx 文件",
			nameLabel: "模板名称",
			namePlaceholder: "例如：公司品牌模板",
			descLabel: "描述（可选）",
			descPlaceholder: "用途 / 风格备注，Agent 会参考",
			uploadBtn: "上传",
			uploading: "上传中…",
			defaultBadge: "默认",
			setDefault: "设为默认",
			unsetDefault: "取消默认",
			rename: "重命名",
			delete: "删除",
			deleteConfirm: "确定删除模板「{name}」？此操作不可撤销。",
			save: "保存",
			cancel: "取消",
			renameName: "名称",
			renameDesc: "描述",
			defaultTemplateLabel: "当前默认模板",
			none: "（未设置）",
			prefs: "生成偏好",
			prefsHint: "以下偏好会随模板库一起打包提供给 Agent（ppts_templates 工具），影响每次 PPT 制作。",
			defaultFormat: "默认交付形态",
			defaultFormatAsk: "每次询问",
			defaultFormatPptx: "可编辑 PPTX",
			defaultFormatHtml: "HTML 演示",
			renderReview: "渲染验收策略",
			reviewDeliverable: "仅交付级验收（推荐）",
			reviewAlways: "每轮都验收",
			reviewOff: "关闭",
			outputDir: "输出目录",
			outputDirPlaceholder: "留空 = 会话工作目录，支持 ~ 前缀",
			styleNotes: "风格偏好备注",
			styleNotesPlaceholder: "全局审美基线，例如：多用图表、克制用色、标题不超过两行…",
			refresh: "刷新",
			saved: "已保存",
			uploaded: "模板已上传：{name}",
			deleted: "模板已删除",
			defaultSet: "已设为默认模板",
			defaultCleared: "已取消默认模板",
			errPickFile: "请先选择 .pptx 文件",
			errPickName: "请填写模板名称",
			loading: "加载中…",
			wsLabel: "工作区",
			wsFollow: "跟随当前工作区",
			wsLoading: "工作区加载中…",
			wsEmpty: "尚无工作区——发起后会自动建立会话",
			sentDraft: "提示词已填入当前会话输入框——检查或修改后回车发送",
			loadFailed: "加载失败",
			retry: "重试",
			// ── 面板壳 ──
			newTask: "新建任务",
			recent: "最近任务",
			panelTitle: "演示文稿",
			// ── 流水线（Job）──
			jobsTab: "流水线",
			workspaceSub: "一次制作 = 一条流水线：立项、规划、生成、规范门、视觉门、交付",
			newProduction: "新建制作",
			backToWorkspace: "返回工作区",
			historyTitle: "历史任务",
			historyEmpty: "没有历史任务",
			historyBadge: "历史",
			historyDelete: "删除",
			historyDeleteConfirm: "删除历史任务「{name}」？任务目录与产物引用会一并删除，不可恢复。",
			historyDeleteFailed: "删除历史任务失败",
			jobsTitle: "制作流水线",
			jobsIntro: "一次制作 = 一个 Job：立项 → 规划 → 生成 → 规范门 → 视觉门 → 交付。",
			jobNewTitle: "新建流水线",
			jobTopic: "主题",
			jobTopicPlaceholder: "一句话说明要做什么演示",
			jobFormat: "交付形态",
			jobTemplate: "模板（可选）",
			jobNoTemplate: "不使用模板",
			jobCreate: "创建流水线",
			jobEmpty: "还没有流水线任务",
			jobOpen: "打开",
			jobBack: "返回列表",
			jobNext: "下一步",
			jobNextGate: "处理闸门",
			jobNextWork: "执行工单",
			jobNoNext: "没有待办",
			jobRunQc: "运行质检",
			jobApprove: "通过",
			jobReject: "驳回",
			jobRejectTitle: "驳回并让 Agent 修改",
			jobRejectHint: "写明原因和具体修改要求；提交后会生成修改工单并自动派给 Agent。",
			jobRejectPlaceholder: "例如：第 3 页图表与结论不一致；标题字号统一为模板 18pt；按公司模板重排版式……",
			jobRejectReasonRequired: "请填写驳回原因或修改要求",
			jobRejectSubmit: "提交并派单",
			jobRejectCancel: "取消",
			jobRejectSent: "已提交驳回，修改工单已派出",
			jobGateNoteLabel: "驳回意见",
			jobRejectChipVisual: "视觉不统一",
			jobRejectChipContent: "内容不符合受众",
			jobRejectChipTemplate: "模板字号/版式不对",
			jobRejectChipStructure: "结构需调整",
			jobWorkorders: "工单队列",
			jobArtifacts: "产物",
			jobMaterials: "素材",
			jobNoMaterials: "暂无素材",
			jobBlockers: "阻断项",
			jobQcPass: "质检通过",
			jobQcFail: "质检未通过",
			jobClaim: "开工",
			jobComplete: "完成",
			jobFail: "失败",
			jobRefresh: "刷新",
			jobStageBrief: "立项",
			jobStagePlan: "规划",
			jobStageBuild: "生成",
			jobStageConformance: "规范门",
			jobStageVisual: "视觉门",
			jobStageDelivery: "交付",
			jobGatePending: "未开始",
			jobGateReady: "待处理",
			jobGatePassed: "已通过",
			jobGateApproved: "已批准",
			jobGateRejected: "未通过",
			jobGateBlocked: "已阻断",
			jobStatusActive: "进行中",
			jobStatusWaiting: "等待操作",
			jobStatusDelivered: "已交付",
			jobStatusBlocked: "已阻断",
			jobCreated: "流水线已创建",
			jobCreateFailed: "创建流水线失败",
			jobActionFailed: "操作失败",
			jobSent: "工单已投递到会话",
			jobSendFailed: "投递失败（可复制工单正文手动发送）",
			jobDeliveredHint: "已交付：全门通过",
			jobWorkorderQueued: "排队",
			jobWorkorderRunning: "进行中",
			jobWorkorderDone: "完成",
			jobWorkorderFailed: "失败",
			jobWorkorderCancelled: "取消",
			jobArtifactRevision: "版本 {n}",


			jobGates: "闸门",
			jobGateG0: "G0 · 立项",
			jobGateG1: "G1 · 规划",
			jobGateG2: "G2 · 产物",
			jobGateG3: "G3 · 规范",
			jobGateG4: "G4 · 视觉",
			jobGateG5: "G5 · 交付",
			jobContract: "模板规范",
			jobContractEmpty: "未选择模板，或不套模板规范",
			jobTemplateBuiltinBadge: "内置模板",
			jobTemplateBuiltinHint: "已使用内置模板的视觉风格；内置模板没有用户 .pptx 排版契约，不走模板一致性门",
			jobTemplateUnavailable: "模板契约不可用/未解析",
			jobContractLevel: "层级",
			jobUploadCorrected: "上传纠正版",
			jobUploading: "上传中…",
			jobUploaded: "纠正版已登记，请重新运行质检",
			jobUploadFailed: "上传纠正版失败",
			jobBlockerPage: "页",
			jobBlockerShape: "元素",
			jobBlockerExpected: "期望",
			jobBlockerActual: "实际",
			jobNoWorkorders: "暂无工单",
			jobNoArtifacts: "暂无产物",
			jobNextManual: "需你处理",
			jobManualContract: "模板契约不可用，请重新解析模板、手动填写规则或选择自由设计",
			jobManualEnvironment: "运行环境不可用，请修复依赖后重新运行质检",
			jobGateWaitPrior: "请先通过之前的闸门",
			jobGateNeedPlan: "Agent 尚未提交页面规划（ppts_job action=plan），暂不能批准 G1",
			jobGateNeedContract: "模板契约尚未就绪：请等待解析、手填规则或选择自由设计",
			jobGateNeedVisual: "缺少宿主视觉证据（渲染/截图），请先运行质检",
			jobGateNeedG4: "请先批准 G4 视觉门",
			jobPlanTitle: "页面规划",
			jobPlanPages: "{n} 页",
			jobPlanVisual: "视觉方向",
			jobPlanSummary: "摘要",
			jobContractReload: "重新解析模板",
			jobContractEditToggle: "手动填写规则",
			jobContractFreeBtn: "自由设计（不套模板规范）",
			jobContractFreeHint: "自由设计：仅通用结构/排版门",
			jobContractSaved: "模板规范已更新，旧质检证据已失效，将重新运行",
			jobContractEditHelp: "编辑层级规则 JSON 数组（role/font/sizePt/lineSpacing/color），最外层是数组。",
			jobContractEditApply: "保存规则",
			jobContractEditInvalid: "规则不是有效的非空 JSON 数组",
			jobContractStatus: "模板契约状态",
			jobRetryWorkorder: "重试",
			jobResetRepair: "开始新一轮修复",
			jobDeliveryManifest: "交付清单",

			newTaskTitle: "新建演示任务",
			newTaskIntro: "从一个想法、文本或本地文件开始，Agent 会直接帮你制作。",
			// ── 新建任务视图 ──
			startTask: "开始制作",
			advancedOptions: "更多选项",
			modelLabel: "模型",
			modelDefault: "跟随引擎默认",
			configSummary: "配置摘要",
			formatPptxCard: "可编辑 PPTX",
			formatHtmlCard: "HTML 演示",
			formatPptxHint: "交付 .pptx，可继续二次编辑与套用模板",
			formatHtmlHint: "单文件 HTML 演示，浏览器直接打开",
			taskStarted: "任务已启动，Agent 正在制作…",
			taskWaitingLaunch: "任务已创建（已落盘，等待启动）",
			taskCreateFailed: "创建任务失败",
			materialAdd: "添加素材",
			materialList: "素材",
			materialRemove: "移除",
			materialEmpty: "尚未添加素材——图片与文档能让 Agent 更懂你的意图",
			tplChoose: "选择模板",
			tplFollow: "跟随默认模板",
			// ── 模板选择器（Task 4）：内置/用户分组、来源标签、不使用/跟随默认 ──
			tplPickerTitle: "选择模板",
			tplFilterAll: "全部",
			tplFilterBuiltin: "插件内置",
			tplFilterUser: "我的模板",
			tplSearch: "搜索模板名称或描述",
			tplBuiltin: "插件内置",
			tplUser: "我的模板",
			tplNone: "不使用模板",
			tplNoneHint: "让 Agent 按内容自由定版式（提交 templateId: null）",
			tplFollowHint: "跟随 设置 → 演示文稿 里的默认模板（当前默认行为）",
			tplManage: "管理我的模板",
			tplUse: "使用",
			previewSample: "预览样例",
			sampleBack: "返回",
			samplePageOf: "第 {n} / {total} 页",
			tplGroupEmpty: "这一组还没有模板",
			// ── 内置模板包 2.0：四维筛选（行业×风格×颜色×场景）/ 版式预览 / 深浅色与引擎标记 ──
			tplFilterIndustry: "行业",
			tplFilterStyle: "风格",
			tplFilterColor: "颜色",
			tplFilterScenario: "场景",
			tplFilterAny: "全部",
			tplFilterEmpty: "没有匹配的内置模板——换个条件或清除筛选试试",
			tplFilterClear: "清除筛选",
			tplDark: "深色",
			tplLight: "浅色",
			tplEngineMin: "引擎 ≥ {v}",
			tplLayoutCount: "{n} 版式",
			previewLayouts: "预览版式",
			layoutBack: "返回",
			layoutPageOf: "版式 {n} / {total}",
			layoutFamilyFramework: "框架页",
			tplColorBlue: "蓝",
			tplColorRed: "红",
			tplColorGreen: "绿",
			tplColorOrange: "橙",
			tplColorPurple: "紫",
			tplColorNeutral: "中性",
			// ── 快速模式（Brief.fastMode）──
			fastModeLabel: "快速模式",
			fastModeHint: "大纲确认后全自动交付，机器门全 PASS 才会自动过 G4，否则仍回到人工验收",
			// ── Job 详情：vi_build 生成报告（报告 JSON 按契约形状逐块降级渲染）──
			jobReportTitle: "生成报告（vi_build）",
			jobReportStatus: "状态",
			jobReportPages: "逐页版式",
			jobReportBudget: "版面预算问题",
			jobReportStructural: "结构体检",
			jobReportFatal: "致命",
			jobReportWarnings: "警告",
			jobReportSlideCount: "页数",
			jobReportEditable: "可编辑率",
			jobReportFix: "建议",
			jobReportEmpty: "还没有生成报告——生成完成后此处展示逐页版式与结构体检结论",
			audienceLabel: "受众",
			audiencePlaceholder: "例如：高管 / 客户 / 学员",
			scenarioLabel: "场景",
			scenarioPlaceholder: "例如：季度经营会 15 分钟",
			pageCountLabel: "预计页数",
			pageCountPlaceholder: "例如：12",
			styleLabel: "风格",
			stylePlaceholder: "例如：暗色科技风 / 简约商务",
			// ── 最近任务视图（Task 7）：分组标题 + 状态徽标 + 空/错态 ──
			groupAttention: "需要你的操作",
			groupActive: "进行中",
			groupFailed: "失败",
			groupDone: "最近完成",
			recentEmpty: "还没有任务——从「新建任务」开始制作第一份演示文稿",
			recentError: "任务列表加载失败",
			openTask: "打开任务",
			stylesBlockedWarning: "插件样式表被宿主拦截，面板以降级形态显示（功能不受影响）。请打开开发者工具把 Console 里的红色报错反馈给插件作者。",
			taskStatusCreating: "创建中",
			taskStatusWaitingLaunch: "等待启动",
			taskStatusAnalyzing: "正在分析内容",
			taskStatusWaitingOutline: "等待确认大纲",
			taskStatusNeedsInput: "需要补充信息",
			taskStatusBuilding: "正在生成",
			taskStatusReviewing: "验收中",
			taskStatusCompleted: "已完成",
			taskStatusFailed: "失败",
			taskStatusCancelled: "已取消",
			// ── 大纲确认视图（Plan 2b Task 3）：确认门 + 直接编辑 + 自然语言修改 ──
			outlineConfirm: "确认大纲并继续生成",
			outlineSaving: "保存中…",
			outlineSave: "保存修改",
			outlineRevise: "让 Agent 修改",
			outlineReviseEmpty: "请先写下修改指令",
			outlineAdd: "＋ 添加页面",
			pageNew: "新页面",
			outlineCopiedHint: "修改/继续指令已复制，请到 Agent 会话粘贴发送",
			outlineSendFailed: "无法把指令送达会话，请重试或重新启动生成",
			outlineResync: "大纲已有新版本，已重新载入，请再次确认",
			outlineEmpty: "暂无大纲，等待 Agent 生成",
			backToRecent: "返回",
			outlineHint: "Agent 已生成 {n} 页结构。确认后才继续生成；可直接编辑页面卡片，或用自然语言让 Agent 修改。",
			outlineDirty: "有未保存的修改",
			outlineBackDirty: "有未保存的修改——返回会丢失这些改动。",
			outlineReviseDirty: "有未保存的修改：先保存再让 Agent 修改，或丢弃本地改动后继续。",
			outlineSaveAndRevise: "保存并修改",
			outlineDiscard: "丢弃修改",
			outlineStillBack: "仍要返回",
			outlineStayEditing: "留下编辑",
			outlinePageNoFmt: "第 {n} 页",
			pageTypeTitle: "标题页",
			pageTypeSummary: "结论页",
			pageTypeKpi: "KPI 数据页",
			pageTypeTrend: "趋势图页",
			pageTypeCompare: "对比页",
			pageTypeTimeline: "时间线",
			pageTypeFlow: "流程图",
			pageTypeCase: "案例页",
			pageTypePlan: "行动计划页",
			pageTypeEnd: "结束页",
			// ── 生成进度视图（Plan 2b Task 4）：六阶段时间线 + 恢复变体 + 只读终态 ──
			stageReceive: "接收需求",
			stageAnalyze: "分析内容",
			stageOutline: "生成大纲",
			stageBuild: "构建页面内容",
			stagePackage: "组装渲染",
			stageReview: "验收审查",
			progressStageLine: "第 {i}/{n} 阶段 · {label}",
			waitingStage: "等待 Agent 汇报阶段进度…",
			progressCurrentStage: "当前阶段",
			progressStages: "制作阶段",
			progressActivity: "任务动态",
			progressLatest: "最近 5 条",
			openSession: "打开 Agent 会话",
			cancelTask: "取消任务",
			launchRecovery: "任务已落盘，但 Agent 会话未能启动（提交可能不可达）。可以重试启动，或取消任务。",
			launchRetry: "重试启动",
			needsInput: "Agent 需要你补充信息",
			inputAnswer: "写下补充信息，Agent 会基于它继续…",
			inputSend: "发送补充信息",
			errorRecovery: "生成失败，任务停在最后阶段",
			failRetry: "重试当前阶段",
			failBackOutline: "返回修改大纲",
			terminalNote: "任务已取消（只读）。回到最近任务可重新发起。",
			continueSent: "已把继续指令送回会话，等待 Agent 推进。",
			// ── 结果视图（Plan 2b Task 5）：产物条目 + 复制路径 + 继续修改 ──
			// （实现后审查修正：摘要措辞按交付形态分两键，不再填 {format} 原值）
			resultSummaryPptx: "已完成 · {pages} 页 · 可编辑 PPTX",
			resultSummaryHtml: "已完成 · {pages} 页 · HTML 在线演示",
			artifactReady: "可用",
			artifactMissing: "文件已丢失（可重新生成）",
			artifactRegen: "重新生成",
			copyPath: "复制路径",
			artifactsEmpty: "任务尚未登记产物，或产物登记为空。",
			continueEdit: "用自然语言补充修改要求，发回原会话继续编辑…",
			continueSubmit: "提交修改",
			quickRedoPage: "重做第 3 页",
			quickRestyle: "换一套配色与版式风格",
			quickShrink: "压缩到 7 页",
			quickRerender: "重新渲染并做验收",
			pathCopied: "产物路径已复制到剪贴板。",
			resultRegenSent: "已把重新生成指令送回会话，等待 Agent 补产物。",
			// ── 壳层接线（Plan 2b Task 6）：待办提示行 + 打开任务失败横幅 ──
			attentionHint: "有 {count} 个任务等你处理，点击打开最近更新的",
			taskOpenFailed: "打开任务失败：任务不存在或已被删除",
			// ── 用户模板包（v2.3.1）：选择器「我的模板」组 + 设置页分组与审校 ──
			packSourceCustom: "自定义模板包",
			packCopyBtn: "复制为自定义",
			packCopied: "模板包已复制：{name}",
			packConvert: "转为模板包",
			packConverted: "已转为模板包：{name}",
			packsGroup: "自定义模板包",
			packsGroupHint: "自定义模板包可在对话里直接使用；审校可调整调色板、字体、锁定项与框架页槽位。",
			packsEmpty: "还没有自定义模板包——从内置模板复制一条，或把上传模板转换为模板包。",
			packsCopyFrom: "从内置模板复制",
			packsCopyGo: "复制",
			packReview: "审校",
			packKindCopy: "复制自内置",
			packKindConverted: "上传转换",
			packReviewTitle: "模板包审校",
			packNameLabel: "名称",
			packDescLabel: "描述",
			packPalette: "调色板",
			packContrast: "对比度",
			packPass: "PASS",
			packWarn: "WARN",
			packTypography: "字体",
			packFontHeading: "标题字体",
			packFontBody: "正文字体",
			packFontCjk: "中文回退",
			packLocks: "锁定项",
			packLockHint: "勾选 = 生成时锁定该项，Agent 不得更改",
			packFramework: "框架页",
			packSlotName: "槽位名",
			packSlotMaxChars: "字符上限",
			packSlotRequired: "必填",
			packSlotFontSize: "字号",
			packSlotPlaceholder: "占位文字",
			packHeaderSlots: "页头槽位",
			packContentSlots: "内容槽位数",
			packVerifyBtn: "校验",
			packClose: "关闭",
			packVerifyFormat: "{status} · 致命 {f} · 警告 {w}",
			packSaved: "模板包已保存",
			packDeleteConfirm: "删除自定义模板包「{name}」？此操作不可撤销。",
			packDeleted: "模板包已删除",
		};

		var en = {
			nav: "Presentations",
			title: "Presentations",
			workTitle: "Presentation Studio",
			promptBase: "Make a presentation: {topic}",
			promptTpl: "Make it with template {tpl}: {topic}",
			promptPptx: "Make an editable PPTX deck: {topic}",
			promptHtml: "Make an HTML presentation: {topic}",
			workIntro: "Pick a workspace, format and template, write a one-line topic; place it into the composer, review in chat, then press Enter. Upload & manage templates in Settings → Presentations.",
			sendToChat: "Place in chat composer",
			quickTitle: "Quick start",
			quickHint: "Click one to fill the topic — stays fully editable",
			q1Label: "Quarterly",
			q1Text: "Turn this quarterly business data into a one-page executive deck: key metrics and takeaways",
			q2Label: "Project retro",
			q2Text: "A project retrospective deck: goals, outcomes vs. targets, issues, next steps",
			q3Label: "Launch",
			q3Text: "One page for the product launch: one-line pitch, three core features, call to action",
			q4Label: "Teaching deck",
			q4Text: "Turn these topics into a teaching deck: progressive depth with diagrams and exercises",
			q5Label: "Tech talk",
			q5Text: "A tech-sharing deck: background, solution architecture, measured results",
			q6Label: "Book notes",
			q6Text: "Turn these reading notes into a visual deck: core ideas, quotes, takeaways",
			q7Label: "Weekly",
			q7Text: "Summarize this week into a one-page report: done items, numbers, next week's plan",
			q8Label: "Data story",
			q8Text: "Turn this dataset into a visual story: trends, comparisons, anomalies",
			topicLabel: "Topic",
			topicPlaceholder: "e.g. turn this quarterly report into a one-page executive deck",
			formatLabel: "Format",
			formatFollow: "Follow preferences",
			templateLabel: "Template",
			templateNone: "No template",
			sentCopied: "Prompt copied and back in the chat — paste (⌘V / Ctrl+V) and press Enter to send",
			sentClipboard: "Prompt copied — paste it into the chat to send",
			sendNone: "Could not fill automatically; paste the prompt into the chat manually",
			topicRequired: "Write a one-line topic first",
			tplGalleryTitle: "Template gallery",
			tplGalleryHint: '"Use" selects it in the form above; upload/rename/delete live in Settings',
			useTpl: "Use",
			defaultTemplateLabel2: "default",
			intro: "Manage your PPT template library and generation preferences. After uploading and naming a template, just say \"Use template <name>\" in chat.",
			templates: "Templates",
			empty: "No templates yet. Upload a .pptx template and name it, then refer to it by name in chat.",
			upload: "Upload template",
			uploadHint: "Pick a .pptx file (100 MB limit by default, adjustable via cordis.yml patch), name it, then upload.",
			chooseFile: "Choose a .pptx file",
			nameLabel: "Template name",
			namePlaceholder: "e.g. Corporate brand template",
			descLabel: "Description (optional)",
			descPlaceholder: "Usage / style notes for the Agent",
			uploadBtn: "Upload",
			uploading: "Uploading…",
			defaultBadge: "default",
			setDefault: "Set default",
			unsetDefault: "Unset default",
			rename: "Rename",
			delete: "Delete",
			deleteConfirm: "Delete template \"{name}\"? This cannot be undone.",
			save: "Save",
			cancel: "Cancel",
			renameName: "Name",
			renameDesc: "Description",
			defaultTemplateLabel: "Current default template",
			none: "(not set)",
			prefs: "Generation preferences",
			prefsHint: "These preferences ship to the Agent together with the template library (ppts_templates tool) and shape every PPT run.",
			defaultFormat: "Default delivery format",
			defaultFormatAsk: "Ask every time",
			defaultFormatPptx: "Editable PPTX",
			defaultFormatHtml: "HTML presentation",
			renderReview: "Render review policy",
			reviewDeliverable: "Deliverable only (recommended)",
			reviewAlways: "Every round",
			reviewOff: "Off",
			outputDir: "Output directory",
			outputDirPlaceholder: "Empty = session working directory; ~ prefix allowed",
			styleNotes: "Style notes",
			styleNotesPlaceholder: "Global aesthetic baseline, e.g. prefer charts, restrained palette, titles within two lines…",
			refresh: "Refresh",
			saved: "Saved",
			uploaded: "Template uploaded: {name}",
			deleted: "Template deleted",
			defaultSet: "Default template set",
			defaultCleared: "Default template cleared",
			errPickFile: "Pick a .pptx file first",
			errPickName: "Template name is required",
			loading: "Loading…",
			wsLabel: "Workspace",
			wsFollow: "Follow current workspace",
			wsLoading: "Loading workspaces…",
			wsEmpty: "No workspaces yet — a session will be created on send",
			sentDraft: "Prompt placed in the chat composer — review and press Enter to send",
			loadFailed: "Load failed",
			retry: "Retry",
			// ── 面板壳 ──
			newTask: "New task",
			recent: "Recent tasks",
			panelTitle: "Presentations",
			// ── Pipeline (Job) ──
			jobsTab: "Pipeline",
			workspaceSub: "One production, one pipeline: brief → plan → build → conformance → visual → delivery",
			newProduction: "New production",
			backToWorkspace: "Back to workspace",
			historyTitle: "History",
			historyEmpty: "No historical tasks",
			historyBadge: "History",
			historyDelete: "Delete",
			historyDeleteConfirm: "Delete historical task \"{name}\"? Its task directory and artifact references will be removed; this cannot be undone.",
			historyDeleteFailed: "Failed to delete historical task",
			jobsTitle: "Production pipeline",
			jobsIntro: "One production = one Job: brief → plan → build → conformance → visual → delivery.",
			jobNewTitle: "New pipeline job",
			jobTopic: "Topic",
			jobTopicPlaceholder: "One line describing the deck",
			jobFormat: "Format",
			jobTemplate: "Template (optional)",
			jobNoTemplate: "No template",
			jobCreate: "Create job",
			jobEmpty: "No pipeline jobs yet",
			jobOpen: "Open",
			jobBack: "Back to list",
			jobNext: "Next",
			jobNextGate: "Handle gate",
			jobNextWork: "Run work order",
			jobNoNext: "Nothing pending",
			jobRunQc: "Run QC",
			jobApprove: "Approve",
			jobReject: "Reject",
			jobRejectTitle: "Reject and let the Agent revise",
			jobRejectHint: "Describe the problem and the exact changes; submitting creates a revision work order and dispatches it to the Agent.",
			jobRejectPlaceholder: "e.g. chart on page 3 contradicts the conclusion; unify title size to the template 18pt; re-layout with the company template…",
			jobRejectReasonRequired: "Please provide a reason or revision requirement",
			jobRejectSubmit: "Submit and dispatch",
			jobRejectCancel: "Cancel",
			jobRejectSent: "Rejection submitted; revision work order dispatched",
			jobGateNoteLabel: "Rejection note",
			jobRejectChipVisual: "Visual inconsistency",
			jobRejectChipContent: "Content misses audience",
			jobRejectChipTemplate: "Template size/layout wrong",
			jobRejectChipStructure: "Structure needs adjustment",
			jobWorkorders: "Work orders",
			jobArtifacts: "Artifacts",
			jobMaterials: "Materials",
			jobNoMaterials: "No materials",
			jobBlockers: "Blockers",
			jobQcPass: "QC passed",
			jobQcFail: "QC failed",
			jobClaim: "Start",
			jobComplete: "Complete",
			jobFail: "Fail",
			jobRefresh: "Refresh",
			jobStageBrief: "Brief",
			jobStagePlan: "Plan",
			jobStageBuild: "Build",
			jobStageConformance: "Conformance",
			jobStageVisual: "Visual",
			jobStageDelivery: "Delivery",
			jobGatePending: "Pending",
			jobGateReady: "Ready",
			jobGatePassed: "Passed",
			jobGateApproved: "Approved",
			jobGateRejected: "Rejected",
			jobGateBlocked: "Blocked",
			jobStatusActive: "Active",
			jobStatusWaiting: "Waiting",
			jobStatusDelivered: "Delivered",
			jobStatusBlocked: "Blocked",
			jobCreated: "Pipeline job created",
			jobCreateFailed: "Failed to create pipeline job",
			jobActionFailed: "Action failed",
			jobSent: "Work order sent to session",
			jobSendFailed: "Send failed (copy the work order and send manually)",
			jobDeliveredHint: "Delivered: all gates passed",
			jobWorkorderQueued: "Queued",
			jobWorkorderRunning: "Running",
			jobWorkorderDone: "Done",
			jobWorkorderFailed: "Failed",
			jobWorkorderCancelled: "Cancelled",
			jobArtifactRevision: "rev {n}",


			jobGates: "Gates",
			jobGateG0: "G0 · Brief",
			jobGateG1: "G1 · Plan",
			jobGateG2: "G2 · Artifact",
			jobGateG3: "G3 · Conformance",
			jobGateG4: "G4 · Visual",
			jobGateG5: "G5 · Delivery",
			jobContract: "Template contract",
			jobContractEmpty: "No template, or no contract enforced",
			jobTemplateBuiltinBadge: "Built-in template",
			jobTemplateBuiltinHint: "Built-in visual style applied; built-in templates have no user .pptx contract, so the template conformance gate is skipped",
			jobTemplateUnavailable: "Template contract unavailable/unparsed",
			jobContractLevel: "Level",
			jobUploadCorrected: "Upload corrected deck",
			jobUploading: "Uploading…",
			jobUploaded: "Corrected deck registered; run QC again",
			jobUploadFailed: "Failed to upload corrected deck",
			jobBlockerPage: "Page",
			jobBlockerShape: "Shape",
			jobBlockerExpected: "Expected",
			jobBlockerActual: "Actual",
			jobNoWorkorders: "No work orders",
			jobNoArtifacts: "No artifacts",
			jobNextManual: "Needs your action",
			jobManualContract: "Template contract unavailable — re-parse the template, enter rules manually, or choose free design",
			jobManualEnvironment: "Runtime environment unavailable — fix dependencies and run QC again",
			jobGateWaitPrior: "Pass the earlier gates first",
			jobGateNeedPlan: "The Agent has not submitted a page plan (ppts_job action=plan); G1 cannot be approved yet",
			jobGateNeedContract: "Template contract not ready: wait for parsing, enter rules manually, or choose free design",
			jobGateNeedVisual: "Host visual evidence (render/screenshot) is missing; run QC first",
			jobGateNeedG4: "Approve the G4 visual gate first",
			jobPlanTitle: "Page plan",
			jobPlanPages: "{n} pages",
			jobPlanVisual: "Visual direction",
			jobPlanSummary: "Summary",
			jobContractReload: "Re-parse template",
			jobContractEditToggle: "Enter rules manually",
			jobContractFreeBtn: "Free design (skip template rules)",
			jobContractFreeHint: "Free design: generic structure/typography gate only",
			jobContractSaved: "Template rules updated; old QC evidence was invalidated and QC will re-run",
			jobContractEditHelp: "Edit the level rules JSON array (role/font/sizePt/lineSpacing/color); top level must be an array.",
			jobContractEditApply: "Save rules",
			jobContractEditInvalid: "Rules must be a valid non-empty JSON array",
			jobContractStatus: "Contract status",
			jobRetryWorkorder: "Retry",
			jobResetRepair: "Start a new repair round",
			jobDeliveryManifest: "Delivery manifest",

			newTaskTitle: "New presentation task",
			newTaskIntro: "Start from an idea, some text or local files — the Agent builds it for you.",
			// ── New task view ──
			startTask: "Start building",
			advancedOptions: "More options",
			modelLabel: "Model",
			modelDefault: "Use engine default",
			configSummary: "Setup summary",
			formatPptxCard: "Editable PPTX",
			formatHtmlCard: "HTML presentation",
			formatPptxHint: "Delivers a .pptx you can keep editing and brand with templates",
			formatHtmlHint: "Single-file HTML deck that opens in any browser",
			taskStarted: "Task started — the Agent is building it now…",
			taskWaitingLaunch: "Task created (saved, waiting to launch)",
			taskCreateFailed: "Failed to create the task",
			materialAdd: "Add material",
			materialList: "Materials",
			materialRemove: "Remove",
			materialEmpty: "No material yet — images and docs help the Agent read your intent",
			tplChoose: "Choose template",
			tplFollow: "Follow default template",
			// ── Template picker (Task 4): builtin/user groups, source labels, none/follow ──
			tplPickerTitle: "Choose a template",
			tplFilterAll: "All",
			tplFilterBuiltin: "Built-in",
			tplFilterUser: "My templates",
			tplSearch: "Search name or description",
			tplBuiltin: "Built-in",
			tplUser: "My templates",
			tplNone: "No template",
			tplNoneHint: "Let the Agent design freely from your content (sends templateId: null)",
			tplFollowHint: "Follow the default template from Settings → Presentations (current default)",
			tplManage: "Manage my templates",
			tplUse: "Use",
			previewSample: "Preview",
			sampleBack: "Back",
			samplePageOf: "Page {n} / {total}",
			tplGroupEmpty: "No template in this group yet",
			// ── Builtin template packs 2.0: 4-dim filters / layout preview / dark & engine badges ──
			tplFilterIndustry: "Industry",
			tplFilterStyle: "Style",
			tplFilterColor: "Color",
			tplFilterScenario: "Scenario",
			tplFilterAny: "Any",
			tplFilterEmpty: "No built-in template matches — try other filters or clear them",
			tplFilterClear: "Clear filters",
			tplDark: "Dark",
			tplLight: "Light",
			tplEngineMin: "Engine ≥ {v}",
			tplLayoutCount: "{n} layouts",
			previewLayouts: "Preview layouts",
			layoutBack: "Back",
			layoutPageOf: "Layout {n} / {total}",
			layoutFamilyFramework: "Framework page",
			tplColorBlue: "Blue",
			tplColorRed: "Red",
			tplColorGreen: "Green",
			tplColorOrange: "Orange",
			tplColorPurple: "Purple",
			tplColorNeutral: "Neutral",
			// ── Fast mode (Brief.fastMode) ──
			fastModeLabel: "Fast mode",
			fastModeHint: "Fully automatic delivery after outline confirmation; auto-passes G4 only when every machine gate PASSes, otherwise falls back to manual review",
			// ── Job detail: vi_build report (rendered per contract shape with graceful degradation) ──
			jobReportTitle: "Build report (vi_build)",
			jobReportStatus: "Status",
			jobReportPages: "Page layouts",
			jobReportBudget: "Budget issues",
			jobReportStructural: "Structural check",
			jobReportFatal: "Fatal",
			jobReportWarnings: "Warnings",
			jobReportSlideCount: "Slides",
			jobReportEditable: "Editable ratio",
			jobReportFix: "Fix",
			jobReportEmpty: "No build report yet — per-page layouts and structural results appear here after generation",
			audienceLabel: "Audience",
			audiencePlaceholder: "e.g. executives / customers / students",
			scenarioLabel: "Scenario",
			scenarioPlaceholder: "e.g. 15-min quarterly review",
			pageCountLabel: "Page count",
			pageCountPlaceholder: "e.g. 12",
			styleLabel: "Style",
			stylePlaceholder: "e.g. dark tech / minimal business",
			// ── Recent tasks view (Task 7): group titles + status badges + empty/error ──
			groupAttention: "Needs your action",
			groupActive: "In progress",
			groupFailed: "Failed",
			groupDone: "Recently completed",
			recentEmpty: "No tasks yet — start your first deck from New task",
			recentError: "Failed to load tasks",
			openTask: "Open task",
			stylesBlockedWarning: "The plugin stylesheet was blocked by the host; the panel is shown in a degraded but functional form. Please open DevTools and report the red console error to the plugin author.",
			taskStatusCreating: "Creating",
			taskStatusWaitingLaunch: "Waiting to start",
			taskStatusAnalyzing: "Analyzing content",
			taskStatusWaitingOutline: "Waiting for outline",
			taskStatusNeedsInput: "Needs your input",
			taskStatusBuilding: "Generating",
			taskStatusReviewing: "Reviewing",
			taskStatusCompleted: "Completed",
			taskStatusFailed: "Failed",
			taskStatusCancelled: "Cancelled",
			// ── Outline review view (Plan 2b Task 3): confirm gate + inline edit + agent revision ──
			outlineConfirm: "Confirm outline and continue",
			outlineSaving: "Saving…",
			outlineSave: "Save changes",
			outlineRevise: "Ask Agent to revise",
			outlineReviseEmpty: "Write a revision instruction first",
			outlineAdd: "+ Add page",
			pageNew: "New page",
			outlineCopiedHint: "Instruction copied — paste it into the Agent session and send",
			outlineSendFailed: "Could not deliver the instruction to the session; retry or restart the task",
			outlineResync: "The outline has a newer version — reloaded, please confirm again",
			outlineEmpty: "No outline yet, waiting for the Agent",
			backToRecent: "Back",
			outlineHint: "The Agent drafted {n} pages. Generation continues only after you confirm; edit the cards directly or ask the Agent to revise.",
			outlineDirty: "You have unsaved changes",
			outlineBackDirty: "Unsaved changes — going back will discard them.",
			outlineReviseDirty: "Unsaved changes: save first and let the Agent revise, or discard your edits.",
			outlineSaveAndRevise: "Save & revise",
			outlineDiscard: "Discard edits",
			outlineStillBack: "Still go back",
			outlineStayEditing: "Keep editing",
			outlinePageNoFmt: "Page {n}",
			pageTypeTitle: "Title page",
			pageTypeSummary: "Summary / conclusion",
			pageTypeKpi: "KPI data",
			pageTypeTrend: "Trend chart",
			pageTypeCompare: "Comparison",
			pageTypeTimeline: "Timeline",
			pageTypeFlow: "Flowchart",
			pageTypeCase: "Case study",
			pageTypePlan: "Action plan",
			pageTypeEnd: "Closing page",
			// ── 生成进度视图（Plan 2b Task 4）：与 zh 对齐的 18+2 键 ──
			stageReceive: "Brief received",
			stageAnalyze: "Analyzing content",
			stageOutline: "Generating outline",
			stageBuild: "Building pages",
			stagePackage: "Packaging & render",
			stageReview: "Final review",
			progressStageLine: "Stage {i}/{n} · {label}",
			waitingStage: "Waiting for the Agent to report progress…",
			progressCurrentStage: "Current stage",
			progressStages: "Production stages",
			progressActivity: "Activity",
			progressLatest: "Latest 5",
			openSession: "Open agent session",
			cancelTask: "Cancel task",
			launchRecovery: "The task is saved but the Agent session never launched (delivery may have failed). Retry launch or cancel.",
			launchRetry: "Retry launch",
			needsInput: "The Agent needs more information",
			inputAnswer: "Write your answer — the Agent continues from it…",
			inputSend: "Send the answer",
			errorRecovery: "Generation failed at the last stage",
			failRetry: "Retry current stage",
			failBackOutline: "Back to outline",
			terminalNote: "Task cancelled (read-only). Go back to recent tasks to start over.",
			continueSent: "Continue instruction re-sent to the session; waiting for the Agent.",
			// ── 结果视图（Plan 2b Task 5）：与 zh 对齐的 15 键（摘要按形态分两键）──
			resultSummaryPptx: "Completed · {pages} pages · editable PPTX",
			resultSummaryHtml: "Completed · {pages} pages · HTML presentation",
			artifactReady: "Ready",
			artifactMissing: "File missing (can regenerate)",
			artifactRegen: "Regenerate",
			copyPath: "Copy path",
			artifactsEmpty: "No artifacts registered for this task yet.",
			continueEdit: "Describe more edits in plain language — sent back to the agent session…",
			continueSubmit: "Submit edit",
			quickRedoPage: "Redo page 3",
			quickRestyle: "Restyle colors & layout",
			quickShrink: "Shrink to 7 pages",
			quickRerender: "Re-render & review",
			pathCopied: "Artifact path copied to clipboard.",
			resultRegenSent: "Regenerate instruction re-sent to the session; waiting for the Agent.",
			// Shell wiring (Plan 2b Task 6): attention hint line + open-task failure banner
			attentionHint: "{count} task(s) need your attention — click to open the most recently updated",
			taskOpenFailed: "Failed to open the task: it no longer exists or was deleted",
			// ── User template packs (v2.3.1): picker group + settings group & review ──
			packSourceCustom: "Custom pack",
			packCopyBtn: "Copy as custom",
			packCopied: "Pack copied: {name}",
			packConvert: "Convert to pack",
			packConverted: "Converted to pack: {name}",
			packsGroup: "Custom template packs",
			packsGroupHint: "Custom packs are usable directly in chat; review adjusts palette, fonts, locks and framework slots.",
			packsEmpty: "No custom packs yet — copy one from the built-in templates, or convert an uploaded template.",
			packsCopyFrom: "Copy from built-in template",
			packsCopyGo: "Copy",
			packReview: "Review",
			packKindCopy: "Copied from built-in",
			packKindConverted: "Converted from upload",
			packReviewTitle: "Pack review",
			packNameLabel: "Name",
			packDescLabel: "Description",
			packPalette: "Palette",
			packContrast: "Contrast",
			packPass: "PASS",
			packWarn: "WARN",
			packTypography: "Typography",
			packFontHeading: "Heading font",
			packFontBody: "Body font",
			packFontCjk: "CJK fallback",
			packLocks: "Locks",
			packLockHint: "Checked = locked at generation time; the Agent must not change it",
			packFramework: "Framework pages",
			packSlotName: "Slot name",
			packSlotMaxChars: "Max chars",
			packSlotRequired: "Required",
			packSlotFontSize: "Font size",
			packSlotPlaceholder: "Placeholder",
			packHeaderSlots: "Header slots",
			packContentSlots: "Content slots",
			packVerifyBtn: "Verify",
			packClose: "Close",
			packVerifyFormat: "{status} · fatal {f} · warnings {w}",
			packSaved: "Pack saved",
			packDeleteConfirm: "Delete custom pack \"{name}\"? This cannot be undone.",
			packDeleted: "Pack deleted",
		};

		/** 极简插值："删除模板「{name}」" → fill(tpl, { name: x }) */
		function fill(template, params) {
			return String(template).replace(/\{(\w+)\}/g, function (m, key) {
				return params && Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : m;
			});
		}

		/* ── host API（POST JSON，{ok,value}/{ok,error} 信封）── */

		// 用户拍板方法需要每进程 UI token：页面启动时向 ui.session 领取，随后随请求头发送。
		// 该 token 只防 Agent/其他本地进程随手调 API 自批，不是多用户安全边界。
		var SP_UI_PROTECTED = { "gates.approve": 1, "gates.reject": 1, "contracts.set": 1, "repairs.reset": 1 };
		var uiToken = "";
		var uiTokenPromise = null;

		function ensureUiToken(force) {
			if (!force && uiToken) return Promise.resolve(uiToken);
			if (!force && uiTokenPromise !== null) return uiTokenPromise;
			uiTokenPromise = fetch(API + "/ui.session", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: "{}",
			}).then(function (response) {
				return response.text().then(function (text) {
					var data;
					try { data = text ? JSON.parse(text) : {}; }
					catch (e) { throw new Error("bad JSON (" + response.status + ")"); }
					if (data && data.ok && data.value && data.value.token) {
						uiToken = String(data.value.token);
						return uiToken;
					}
					throw new Error("ui session unavailable");
				});
			}).catch(function (error) {
				uiTokenPromise = null;
				throw error;
			});
			return uiTokenPromise;
		}

		function apiRequest(method, body, token) {
			var headers = { "content-type": "application/json" };
			if (token) headers["x-super-ppts-ui-token"] = token;
			return fetch(API + "/" + method, {
				method: "POST",
				headers: headers,
				body: JSON.stringify(body || {}),
			}).then(function (response) {
				return response.text().then(function (text) {
					var data;
					try { data = text ? JSON.parse(text) : {}; }
					catch (e) { throw new Error("bad JSON (" + response.status + ")"); }
					if (data && data.ok) return data.value;
					throw new Error(String((data && data.error && data.error.message) || ("HTTP " + response.status)));
				});
			});
		}

		function api(method, body) {
			if (!SP_UI_PROTECTED[method]) return apiRequest(method, body, null);
			return ensureUiToken(false).then(function (token) {
				return apiRequest(method, body, token).catch(function (error) {
					// 宿主重启后旧 token 失效：清缓存重领一次再试，仍失败则抛给 UI。
					if (!/ui token/i.test(String(error && error.message))) throw error;
					uiToken = "";
					uiTokenPromise = null;
					return ensureUiToken(true).then(function (fresh) { return apiRequest(method, body, fresh); });
				});
			});
		}

		/**
		 * 素材上传（Task 5）：原始流式 POST 到插件自有路由（与 host 的
		 * /super-ppts/tasks/upload 一致），body 直接是 File/Blob（不套 JSON 信封）。
		 * 返回宿主登记的素材信息 { name, size, path }；失败抛出带宿主 message 的错误
		 * （不静默吞掉——上传失败必须让调用方看见原因）。
		 * 注意：本函数只登记到**已有任务**；任务尚未创建时素材先留在视图的本地
		 * 待上传队列（见 makeNewTaskView），任务落盘后由 Task 6 的编排逐项调用。
		 */
		function uploadMaterial(taskId, file) {
			var query = "?taskId=" + encodeURIComponent(taskId) + "&name=" + encodeURIComponent(file && file.name ? file.name : "material");
			return fetch("/super-ppts/tasks/upload" + query, {
				method: "POST",
				headers: { "content-type": "application/octet-stream" },
				body: file,
			}).then(function (response) {
				return response.text().then(function (text) {
					var payload;
					try { payload = text ? JSON.parse(text) : {}; }
					catch (error) { throw new Error("bad JSON (" + response.status + ")"); }
					if (payload && payload.ok) return payload.value;
					throw new Error(String((payload && payload.error && payload.error.message) || ("HTTP " + response.status)));
				});
			});
		}

		/* ── 会话桥 v4（DSH 0.1.7 契约对齐）────────────────────
		 * 0.1.7 契约层核实结论（本地 fork deepseek-harness@0.1.7-rc.2）：
		 * - SessionListState 删除 current 字段：当前会话 = byId[id].retainedBy.mainView>0
		 *   （uiWorkspace navigation 以 retain(source:'mainView') 持有选择态，
		 *   ui-open-in-app / ui-session 同口径）；
		 * - sessions.open() 已删：选中并展示会话走 uiWorkspace.openSession(target)；
		 * - sessions.scope(id) 只借**已 retain** 的 generation：递送期用
		 *   sessions.using(id, {source}, op) 持引用（回调结算后自动 release）；
		 * - 壳解析沿 conversation.input.for(actx)（uiConversation.fillDraft 同口径）。
		 * 旧宿主（≤0.1.6）面（list.current / sessions.open / actx.conversation）
		 * 保留为软降级路径，双世代兼容。 */

		/** 切回会话视图：面板激活时输入框在对话页，先离开面板再写草稿。 */
		function backToChat(ctx) {
			try {
				if (ctx && ctx.layout && typeof ctx.layout.selectPanel === "function") ctx.layout.selectPanel(null);
			} catch (layoutError) { /* 服务不可达:留在当前面板 */ }
		}

		/**
		 * 当前会话 id（0.1.7 口径）：mainView 持有者优先（byId[id].retainedBy.mainView>0）；
		 * 旧宿主（≤0.1.6）回退 list.getSnapshot().current 直读。找不到返回 null。
		 */
		function currentSessionId(sessions) {
			try {
				if (!sessions || !sessions.list || typeof sessions.list.getSnapshot !== "function") return null;
				var list = sessions.list.getSnapshot();
				var byId = list && list.byId;
				if (byId) {
					for (var id in byId) {
						if (Object.prototype.hasOwnProperty.call(byId, id)) {
							var row = byId[id];
							if (row && row.retainedBy && (row.retainedBy.mainView || 0) > 0) return id;
						}
					}
				}
				return typeof list.current === "string" && list.current ? list.current : null;
			} catch (probeError) { return null; }
		}

		/**
		 * 输入壳解析（uiConversation.fillDraft 同口径）：conversation.input.for(actx)。
		 * 0.1.7：scope(id) 只借已 retain 的 generation（binding(id)?.ctx 兜底）；
		 * 旧宿主：actx.conversation 直读。要求 setDraft 在场；submit 单独判。
		 */
		function inputShellFor(ctx, sessions, sessionId) {
			try {
				var actx = sessions && typeof sessions.scope === "function" ? sessions.scope(sessionId) : undefined;
				if (!actx && sessions && typeof sessions.binding === "function") {
					var binding = sessions.binding(sessionId);
					actx = binding && binding.ctx;
				}
				if (!actx) return null;
				var conversation = (ctx && typeof ctx.get === "function" ? ctx.get("conversation") : null) || actx.conversation;
				var input = conversation && conversation.input;
				var shell = input && typeof input.for === "function" ? input.for(actx) : null;
				return shell && typeof shell.setDraft === "function" ? shell : null;
			} catch (probeError) { return null; }
		}

		/** 挂载重试参数：0.1.7 conversation 挂载异步，openSession 后输入壳可能迟到位。 */
		var SP_BRIDGE_RETRIES = 6;
		var SP_BRIDGE_RETRY_MS = 200;

		/**
		 * 写草稿 + 自动提交（带挂载重试）。返回 'submitted' | 'no-submit' | 'failed'。
		 * setDraft 先于 submit（顺序不可颠倒）；有草稿无 submit 时不假装提交成功。
		 */
		function deliverToSession(ctx, sessions, sessionId, text, attempt) {
			attempt = attempt || 0;
			var shell = inputShellFor(ctx, sessions, sessionId);
			if (shell) {
				try {
					shell.setDraft(text);
					if (typeof shell.submit === "function") {
						shell.submit();
						return Promise.resolve("submitted");
					}
					// 宿主输入面没有 submit（≤旧宿主）→ 草稿已留好，但绝不报 submitted。
					console.warn("dsh-super-ppts sendToChatV4：宿主输入面无 submit，降级剪贴板");
					return Promise.resolve("no-submit");
				} catch (fillError) { /* 写入失败：按未挂载重试 */ }
			}
			if (attempt + 1 < SP_BRIDGE_RETRIES) {
				return new Promise(function (resolve) { setTimeout(resolve, SP_BRIDGE_RETRY_MS); })
					.then(function () { return deliverToSession(ctx, sessions, sessionId, text, attempt + 1); });
			}
			return Promise.resolve("failed");
		}

		/**
		 * v1 剪贴板降级桥（模块级形态）：复制到剪贴板 + 切回会话视图，用户
		 * 粘贴(⌘V/Ctrl+V)后回车即发。sendToChatV4 以本函数为降级路径——
		 * v4 是模块级函数，拿不到 apply 的闭包 ctx，因此 ctx 作为显式入参。
		 * 返回 'copied' | 'none'（剪贴板不可用即 'none'，绝不假装成功）。
		 */
		function clipboardFallback(ctx, text) {
			var write = Promise.resolve("none");
			try {
				if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
					write = navigator.clipboard.writeText(text)
						.then(function () { return "copied"; })
						.catch(function () { return "none"; });
				}
			} catch (error) { /* 剪贴板不可用 */ }
			return Promise.resolve(write).then(function (result) {
				if (result !== "copied") return "none";
				try {
					var sessions = ctx && ctx.sessions;
					var current = currentSessionId(sessions);
					if (!current && sessions && typeof sessions.create === "function") {
						sessions.create().then(function (id) {
							try {
								// 0.1.7：openSession 选中并展示（旧宿主 sessions.open）
								if (ctx.uiWorkspace && typeof ctx.uiWorkspace.openSession === "function") ctx.uiWorkspace.openSession(id);
								else if (typeof sessions.open === "function") sessions.open(id);
							} catch (openError) { /* 已选中 */ }
						}).catch(function () { /* 无落点：用户手动粘贴 */ });
					}
					backToChat(ctx);
				} catch (bridgeError) {
					console.warn("dsh-super-ppts clipboardFallback 会话桥异常:", bridgeError && bridgeError.message);
				}
				return "copied";
			});
		}

		/**
		 * 会话桥 v4（0.1.7 契约对齐）：定位会话 → 持引用递送（setDraft + submit），
		 * 用户点「开始制作」后任务立即启动，无需回聊天窗口按回车。模块级函数
		 * （ctx 显式传入），供 createTaskAndStart 与冒烟 __testHooks 直接调用。
		 *
		 * 1) 会话落点：同工作区 → 当前会话（mainView 持有者）；跨工作区/无会话 →
		 *    uiWorkspace.openWorkspace(ws, beforeOpen)（beforeOpen 同步收到落点 id）；
		 *    工作区列表空 → sessions.create() + openSession；定位失败 → 降级。
		 * 2) 递送：sessions.using(id, {source:'dsh-super-ppts'}, op) 持引用
		 *    （0.1.7 scope 借代的前提；using 缺席的旧宿主直接递送）。
		 * 3) deliverToSession：setDraft → submit，输入壳挂载迟到位按重试参数等待。
		 *    **submit 不存在或任一步失败 → 不得假装提交成功**：一律降级剪贴板桥，
		 *    绝不返回 'submitted'。
		 * 返回 'submitted'（已写入并提交）/ 'copied'（降级剪贴板）/ 'none'（全失败）。
		 */
		/** 把 Job 选择的模型应用到承载工单的会话；服务缺失/失败都只降级，不阻断派单。 */
		function applySessionModel(service, sessionId, model) {
			if (!model || typeof model.provider !== "string" || typeof model.model !== "string" || sessionId === null || sessionId === undefined) {
				return Promise.resolve();
			}
			try {
				if (!service || typeof service.directoryFor !== "function") return Promise.resolve();
				var directory = service.directoryFor(sessionId);
				if (!directory || typeof directory.select !== "function") return Promise.resolve();
				var selection = { provider: model.provider, model: model.model };
				if (typeof model.reasoningEffort === "string" && model.reasoningEffort !== "") selection.reasoningEffort = model.reasoningEffort;
				function attemptSelect(tries) {
					return Promise.resolve(directory.select(selection)).then(function (result) {
						if (result && result.ok === false) throw new Error("model select failed");
					}).catch(function () {
						if (tries <= 0) return undefined;
						return new Promise(function (resolve) { setTimeout(resolve, 120); }).then(function () {
							return attemptSelect(tries - 1);
						});
					});
				}
				return attemptSelect(9).catch(function () { /* 模型选择尽力而为，不阻断任务 */ });
			} catch (error) {
				return Promise.resolve();
			}
		}

		function sendToChatV4(ctx, text, workspaceId, model, modelService) {
			var fallback = function () { return clipboardFallback(ctx, text); };
			var sessions = ctx && ctx.sessions;
			var plan;
			try {
				if (!sessions || !sessions.list || typeof sessions.list.getSnapshot !== "function") {
					return Promise.resolve(fallback());
				}
				var current = currentSessionId(sessions);
				var wsList = (ctx.workspaces && ctx.workspaces.list && typeof ctx.workspaces.list.getSnapshot === "function")
					? ctx.workspaces.list.getSnapshot() : null;
				var wsOfCurrent = null;
				if (current && wsList && wsList.items) {
					for (var i = 0; i < wsList.items.length; i += 1) {
						var ids = wsList.items[i].sessionIds || [];
						if (ids.indexOf(current) !== -1) { wsOfCurrent = wsList.items[i].workspaceId; break; }
					}
				}
				var wantsSwitch = workspaceId && wsOfCurrent !== workspaceId;
				if (current && !wantsSwitch) plan = Promise.resolve(current);
				else if (ctx.uiWorkspace && typeof ctx.uiWorkspace.openWorkspace === "function"
					&& wsList && wsList.items && wsList.items.length > 0) {
					var target = workspaceId || wsOfCurrent || wsList.items[0].workspaceId;
					var landed = null;
					// beforeOpen 同步收到落点会话 id（0.1.7 契约；被后续导航超时时跳过 → 回退 mainView 判定）
					plan = Promise.resolve(ctx.uiWorkspace.openWorkspace(target, function (sessionId) { landed = sessionId; }))
						.then(function () { return landed || currentSessionId(sessions); });
				} else if (typeof sessions.create === "function") {
					plan = Promise.resolve(sessions.create()).then(function (id) {
						try {
							// 0.1.7：openSession 选中并展示（旧宿主 sessions.open）
							if (ctx.uiWorkspace && typeof ctx.uiWorkspace.openSession === "function") ctx.uiWorkspace.openSession(id);
							else if (typeof sessions.open === "function") sessions.open(id);
						} catch (openError) { /* 已选中 */ }
						backToChat(ctx);
						return id;
					});
				} else plan = Promise.resolve(null);
			} catch (bridgeError) {
				console.warn("dsh-super-ppts sendToChatV4 定位会话异常:", bridgeError && bridgeError.message);
				return Promise.resolve(fallback());
			}
			return Promise.resolve(plan).then(function (sessionId) {
				if (sessionId === null || sessionId === undefined) return fallback();
				backToChat(ctx);
				var deliver = function () {
					return applySessionModel(modelService, sessionId, model).then(function () {
						return deliverToSession(ctx, sessions, sessionId, text, 0).then(function (outcome) {
							return outcome === "submitted" ? "submitted" : fallback();
						});
					});
				};
				// 0.1.7：递送期持引用（scope 借代的前提）；using 缺席（旧宿主）直接递送。
				if (sessions && typeof sessions.using === "function") {
					return Promise.resolve(sessions.using(sessionId, { source: "dsh-super-ppts" }, deliver))
						.catch(function () { return fallback(); });
				}
				return deliver();
			}, function () { return fallback(); });
		}

		/* ── 样式（一次性注入，sp- 前缀避免冲突）──────────────── */

		// 设置页导航字形：Lucide「presentation」（幕布 + 支架），经 currentColor
		// mask 跟随导航 hover/active 配色，维持壳层 16px 图标节奏。
		var NAV_MARKER = "data-dsh-super-ppts-settings-nav";
		// 新版宿主（QiLin 3.1.9+）把分区图标包进 span.navIcon（内含 settings.section.icon
		// 插槽），旧的「隐藏 button 直接子 svg」选择器不再命中，会与下方 ::before 各画一个
		// 图标。这里给真正的图标容器单独打标记，由 CSS 隐藏。
		var NAV_ICON_MARKER = "data-dsh-super-ppts-nav-icon";
		var NAV_ICON_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 3h20'/%3E%3Cpath d='M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3'/%3E%3Cpath d='m7 21 5-5 5 5'/%3E%3C/svg%3E";

		var CSS = [
			// ── 共享控件（对齐 KCoder「自动化任务」页 TaskManagerPage.module.css 配方）──
			// token 面照抄上游 ui-schedule：--dsw-alias-* 语义色 + 其按钮原子
			// （primary = button-primary-fill/label-primary-foreground 胶囊）、
			// 0.5px border-l3 发丝线、12px 场景圆角、28px chip、hover = interactive-bg-hover。
			".sp-intro{color:var(--dsw-alias-label-tertiary,#888);margin:0;font-size:13px;line-height:21px;}",
			".sp-hint{color:var(--dsw-alias-label-tertiary,#888);margin:0 0 10px;font-size:13px;line-height:21px;}",
			".sp-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}",
			".sp-tpl-name{font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-tpl-desc{color:var(--dsw-alias-label-tertiary,#888);font-size:13px;line-height:21px;margin-top:2px;}",
			".sp-actions{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;}",
			// 按钮三档（截图「+ 新建」= primary 胶囊）：outline 发丝线 / primary 32px 胶囊 / danger
			".sp-btn{display:inline-flex;align-items:center;gap:4px;height:32px;padding:0 12px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);border-radius:16px;font-size:13px;line-height:20px;cursor:pointer;transition:background .15s,border-color .15s;}",
			".sp-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-btn[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-btn[disabled]:hover{background:transparent;border-color:var(--dsw-alias-border-l3,#c9c9c9);}",
			".sp-btn-primary{height:32px;padding:0 12px;border:none;border-radius:16px;background:var(--dsw-alias-button-primary-fill,#3b5fd9);color:var(--dsw-alias-label-primary-foreground,#fff);font-size:13px;line-height:20px;font-weight:500;}",
			".sp-btn-primary:hover{background:var(--dsw-alias-button-primary-hover,#4468e8);color:var(--dsw-alias-label-primary-foreground,#fff);}",
			".sp-btn-primary[disabled]{opacity:.4;}",
			".sp-btn-primary[disabled]:hover{background:var(--dsw-alias-button-primary-fill,#3b5fd9);}",
			".sp-btn-danger:hover{border-color:var(--dsw-alias-state-error-primary,#e5484d);color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px;}",
			".sp-field label{font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#666);}",
			// 输入框 = 截图搜索框配方：0.5px border-l3 发丝线、12px 圆角、hover 提亮、focus 品牌描边
			".sp-input,.sp-select,.sp-textarea{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);padding:8px 12px;font-size:14px;line-height:22px;font-family:inherit;transition:border-color .15s;}",
			".sp-input:hover,.sp-select:hover,.sp-textarea:hover{border-color:var(--dsw-alias-border-l2,#ddd);}",
			".sp-input:focus,.sp-select:focus,.sp-textarea:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-input::placeholder,.sp-textarea::placeholder{color:var(--dsw-alias-label-caption,#888);}",
			".sp-textarea{resize:vertical;min-height:56px;}",
			".sp-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 16px;}",
			".sp-msg{border-radius:10px;padding:12px 14px;font-size:12px;line-height:20px;}",
			".sp-msg-ok{background:var(--dsw-alias-state-success-tertiary,rgba(0,180,80,.12));color:var(--dsw-alias-state-success-primary,#00b450);}",
			".sp-msg-err{background:var(--dsw-alias-state-warn-tertiary,rgba(236,19,19,.08));color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-panel{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:16px;padding:16px 18px;display:flex;flex-direction:column;gap:12px;background:transparent;}",
			".sp-panel-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;}",
			".sp-panel-head h3{margin:0;font-size:13px;line-height:20px;font-weight:400;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-grid3{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:12px;}",
			// chip 家族 = 截图筛选 chip：28px 高 / 14px 圆角 / 13px 字号（与 .sp-result-quick-chip 同档，单一 chip 度量）
			".sp-quick-chip{display:inline-flex;flex:none;align-items:center;height:28px;padding:0 10px;border:0;border-radius:14px;background:transparent;color:var(--dsw-alias-label-tertiary,#888);font-size:13px;line-height:21px;cursor:pointer;transition:background .15s,color .15s;}",
			".sp-quick-chip:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-quick-chip:active{background:var(--dsw-alias-interactive-bg-active,rgba(38,49,72,.1));}",
			".sp-state{display:inline-flex;align-items:center;gap:6px;font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-tpl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;}",
			".sp-tpl-card{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:6px;transition:border-color .15s,background .15s;}",
			".sp-tpl-card:hover{border-color:var(--dsw-alias-border-l2,#ddd);background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:48px 20px;text-align:center;font-size:14px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-empty-icon{width:28px;height:28px;opacity:.55;background:currentColor;"
				+ "-webkit-mask:url(\"" + NAV_ICON_SVG + "\") center / contain no-repeat;"
				+ "mask:url(\"" + NAV_ICON_SVG + "\") center / contain no-repeat;}",
			// ── 设置页菜单式版式（sp-set-* 前缀，对齐 dsh-coding-sidebar SideCardSection 配方）──
			// DSH 原生令牌（--dsw-alias-*）驱动明暗主题；分组卡片 + 菜单式设置行（标题/描述在左、
			// 控件在右、细分隔线）+ 开关/按钮/输入框 DSH 原生风格。
			".sp-set{display:flex;flex-direction:column;gap:16px;width:100%;max-width:960px;margin:0 auto;color:var(--dsw-alias-label-primary,#1a1a1a);font-size:13px;line-height:1.5;}",
			".sp-set-intro{margin:0;padding:0 2px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-set-version{display:flex;align-items:baseline;gap:7px;padding:0 2px;font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-set-version-tag{padding:1px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#f0f0f0);font-size:11px;line-height:16px;font-weight:500;color:var(--dsw-alias-label-secondary,#666);font-variant-numeric:tabular-nums;}",
			".sp-set-group{flex:none;display:flex;flex-direction:column;gap:8px;padding:20px;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:16px;background:var(--dsw-alias-bg-layer-3,#fff);}",
			".sp-set-group-head{display:flex;align-items:baseline;gap:7px;padding:0 2px 6px;font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-set-group-count{padding:1px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#f0f0f0);font-size:11px;line-height:16px;font-weight:500;color:var(--dsw-alias-label-secondary,#666);font-variant-numeric:tabular-nums;}",
			".sp-set-group-hint{margin:0;padding:0 2px 4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-set-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 2px;border-bottom:1px solid var(--dsw-alias-border-l2,#ddd);}",
			".sp-set-row:last-child{border-bottom:none;}",
			".sp-set-row-text{display:flex;flex-direction:column;gap:4px;min-width:0;}",
			".sp-set-row-title{font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-set-row-desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);overflow-wrap:anywhere;}",
			".sp-set-row-control{flex:none;display:flex;align-items:center;gap:6px;}",
			".sp-set-switch{position:relative;display:inline-flex;flex:none;cursor:pointer;}",
			".sp-set-switch-input{position:absolute;width:1px;height:1px;margin:0;opacity:0;}",
			".sp-set-switch-track{display:inline-flex;align-items:center;width:36px;height:20px;padding:2px;box-sizing:border-box;border-radius:10px;border:1px solid var(--dsw-alias-border-l2,#ddd);background:var(--dsw-alias-bg-layer-2,#f0f0f0);transition:background .15s ease,border-color .15s ease;}",
			".sp-set-switch-thumb{display:block;width:14px;height:14px;border-radius:50%;background:var(--dsw-alias-label-tertiary,#888);transition:transform .15s ease,background .15s ease;}",
			".sp-set-switch:hover .sp-set-switch-track{border-color:var(--dsw-alias-label-dimmed,#aaa);}",
			".sp-set-switch-input:checked + .sp-set-switch-track{border-color:var(--dsw-alias-button-primary-fill,#4176e6);background:var(--dsw-alias-button-primary-fill,#4176e6);}",
			".sp-set-switch-input:checked + .sp-set-switch-track .sp-set-switch-thumb{transform:translateX(16px);background:var(--dsw-alias-bg-layer-3,#fff);}",
			".sp-set-switch-input:focus-visible + .sp-set-switch-track{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:2px;}",
			".sp-set-input,.sp-set-select,.sp-set-textarea{border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:8px;background:var(--dsw-alias-bg-layer-3,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);padding:5px 10px;font-size:13px;line-height:22px;transition:border-color .15s ease;}",
			".sp-set-input:focus,.sp-set-select:focus,.sp-set-textarea:focus{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:1px;border-color:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-set-input::placeholder{color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-set-textarea{resize:vertical;min-height:56px;font-family:inherit;}",
			".sp-set-select{cursor:pointer;appearance:auto;}",
			".sp-set-input-num{width:76px;}",
			".sp-set-btn{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--dsw-alias-border-l2,#ddd);background:var(--dsw-alias-bg-layer-2,#f0f0f0);color:var(--dsw-alias-label-secondary,#666);border-radius:8px;padding:5px 12px;font-size:12px;line-height:18px;cursor:pointer;transition:background .12s ease,border-color .12s ease,color .12s ease;}",
			".sp-set-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-interactive-bg-hover-accent,rgba(38,49,72,.14));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-set-btn:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#4176e6);outline-offset:2px;}",
			".sp-set-btn[disabled]{opacity:.45;cursor:not-allowed;}",
			".sp-set-btn[disabled]:hover{background:var(--dsw-alias-bg-layer-2,#f0f0f0);border-color:var(--dsw-alias-border-l2,#ddd);color:var(--dsw-alias-label-secondary,#666);}",
			".sp-set-btn-primary{background:var(--dsw-alias-button-primary-fill,#4176e6);border-color:var(--dsw-alias-button-primary-fill,#4176e6);color:var(--dsw-alias-label-primary-foreground,#fff);font-weight:500;}",
			".sp-set-btn-primary:hover{background:var(--dsw-alias-button-primary-hover,#3668d4);border-color:var(--dsw-alias-button-primary-hover,#3668d4);color:var(--dsw-alias-label-primary-foreground,#fff);}",
			".sp-set-btn-primary[disabled]{background:var(--dsw-alias-bg-layer-2,#f0f0f0);border-color:var(--dsw-alias-border-l2,#ddd);color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-set-btn-danger:hover{background:var(--dsw-alias-interactive-bg-hover-danger,rgba(236,19,19,.05));border-color:var(--dsw-alias-state-error-primary,#e60013);color:var(--dsw-alias-state-error-primary,#e60013);}",
			".sp-set-msg{border-radius:8px;padding:6px 12px;font-size:12px;line-height:18px;}",
			".sp-set-msg-ok{background:var(--dsw-alias-state-success-tertiary,rgba(0,180,80,.12));color:var(--dsw-alias-state-success-primary,#00b450);}",
			".sp-set-msg-err{background:var(--dsw-alias-state-warn-tertiary,rgba(236,19,19,.08));color:var(--dsw-alias-state-error-primary,#e60013);}",
			// ── 任务面板（Task 3–8）：宿主 main 区里的**单列**工作区 ──────────
			// 宿主边界（规格「宿主边界与布局约束」）：根容器 .sp-panels 不设固定
			// height / 视口单位（vw / vh），也不使用固定定位（冒烟有断言）。样式配方
			// 对齐 KCoder「自动化任务」页（ui-schedule TaskManagerPage.module.css）：
			// 20px/500 页标题、28px 筛选 chip、0.5px border-l3 发丝线、
			// hover = interactive-bg-hover、行 12px 圆角。
			// 宽度（实机反馈改口径）：**限宽居中**——max-width:960px + margin:0 auto
			// （对齐 dsh-animations 的 .anim-content），窄列下 width:100% 仍自适应；
			// 内边距用 %（随宿主列宽自适应，侧边栏开合自动避让）；container-type 让
			// @container 窄列规则跟着宿主列宽走（侧边栏打开 ≠ 视口变化）。
			// 滚动条（实机反馈改口径）：保留自滚但**隐藏样式**——scrollbar-width:none
			// （Firefox）+ ::-webkit-scrollbar{display:none}（Chromium），滚动行为不变。
			".sp-panels{display:flex;flex-direction:column;gap:20px;font-size:14px;line-height:1.6;color:var(--dsw-alias-label-primary,inherit);box-sizing:border-box;width:100%;max-width:960px;margin:0 auto;height:100%;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;padding:28px clamp(24px,4%,48px) 48px;container-type:inline-size;}",
			".sp-panels::-webkit-scrollbar{display:none;}",
			".sp-styles-warning{border:0.5px solid var(--dsw-alias-state-error-primary,#e5484d);background:var(--dsw-alias-state-warn-tertiary,rgba(236,19,19,.08));color:var(--dsw-alias-state-error-primary,#e5484d);border-radius:10px;padding:12px 14px;font-size:12px;line-height:20px;}",
			// 页头 = 截图标题行：页名在左（20px/28px/500，无装饰线），动作/视图 chip 在右
			".sp-panels-head{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;}",
			".sp-panels-title{margin:0;font-size:20px;line-height:28px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-tabs{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}",
			".sp-tab{display:inline-flex;flex:none;align-items:center;height:28px;padding:0 10px;border:0;border-radius:14px;background:transparent;color:var(--dsw-alias-label-tertiary,#888);font-size:13px;line-height:21px;cursor:pointer;transition:background .15s,color .15s;}",
			".sp-tab:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-tab-active,.sp-tab-active:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			// ── 流水线（Job）──
			".sp-jobs{display:flex;flex-direction:column;gap:14px;}",
			".sp-job-form{display:flex;flex-direction:column;gap:10px;padding:16px 18px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:16px;}",
			".sp-job-form-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}",
			".sp-job-list{display:flex;flex-direction:column;gap:8px;}",
			".sp-job-row{display:flex;align-items:center;gap:10px;padding:12px 14px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;cursor:pointer;text-align:left;background:transparent;color:inherit;font:inherit;}",
			".sp-job-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);}",
			// ── 单一工作区头（替代三 tab）──
			".sp-workspace-head{align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;}",
			".sp-workspace-heading{display:flex;flex-direction:column;gap:4px;min-width:0;}",
			".sp-workspace-sub{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-workspace-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}",
			".sp-history-row{opacity:.95;padding:0;gap:0;}",
			".sp-history-open{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:12px 14px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;border-radius:12px 0 0 12px;}",
			".sp-history-open:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-history-delete{flex:none;height:100%;padding:0 14px;border:0;border-left:1px solid var(--dsw-alias-border-l2,#ddd);background:transparent;color:var(--dsw-alias-label-tertiary,#888);font-size:12px;cursor:pointer;border-radius:0 12px 12px 0;}",
			".sp-history-delete:hover{background:var(--dsw-alias-state-error-primary,#e5484d);color:#fff;}",

			".sp-job-row-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;}",
			".sp-job-row-title{font-size:14px;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-job-row-meta{font-size:12px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-job-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}",
			".sp-job-title{font-size:16px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-job-meta{font-size:12px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-stage-rail{display:flex;gap:6px;flex-wrap:wrap;}",
			".sp-stage{flex:1 1 0;min-width:92px;padding:8px 10px;border-radius:10px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);font-size:12px;color:var(--dsw-alias-label-tertiary,#888);text-align:center;}",
			".sp-stage-active{border-color:var(--dsw-alias-state-business-primary,#4176e6);color:var(--dsw-alias-label-primary,#1a1a1a);background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-stage-done{border-color:var(--dsw-alias-state-success-primary,#00b450);color:var(--dsw-alias-state-success-primary,#00b450);}",
			".sp-stage-blocked{border-color:var(--dsw-alias-state-error-primary,#e5484d);color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-job-next{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 14px;border-radius:12px;background:var(--dsw-alias-bg-layer-3,#fff);border:1px solid var(--dsw-alias-border-l2,#ddd);}",
			".sp-job-next-text{flex:1;min-width:0;font-size:13px;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-gate-list,.sp-wo-list,.sp-job-artifact-list{display:flex;flex-direction:column;gap:6px;}",
			".sp-gate-row,.sp-wo-row,.sp-job-artifact-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l2,#ddd);font-size:12px;}",
			".sp-gate-row:last-child,.sp-wo-row:last-child,.sp-job-artifact-row:last-child{border-bottom:none;}",
			".sp-gate-block{display:flex;flex-direction:column;gap:0;}",
			".sp-gate-block:last-child .sp-gate-row{border-bottom:none;}",
			".sp-gate-note{margin:0 10px 8px;padding:8px 10px;border-radius:8px;background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-reject-panel{display:flex;flex-direction:column;gap:10px;margin:0 0 12px;padding:14px;border:1px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;background:var(--dsw-alias-bg-layer-1,#fff);}",
			".sp-reject-head{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-reject-hint{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-reject-chips{display:flex;flex-wrap:wrap;gap:8px;}",
			".sp-reject-chip{height:26px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:13px;background:transparent;color:var(--dsw-alias-label-secondary,#666);font-size:12px;font-family:inherit;cursor:pointer;}",
			".sp-reject-chip:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-reject-input{width:100%;min-height:90px;resize:vertical;}",
			".sp-reject-actions{display:flex;justify-content:flex-end;gap:8px;}",
			".sp-gate-hint{flex-basis:100%;padding-left:2px;}",
			".sp-job-plan,.sp-contract-block{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:12px;background:var(--dsw-alias-bg-layer-1,#fff);}",
			".sp-job-plan-pages{display:flex;flex-direction:column;gap:6px;}",
			".sp-job-plan-page{display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-radius:8px;background:var(--dsw-alias-bg-layer-2,#f0f0f0);}",
			".sp-job-plan-title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-contract-actions{display:flex;flex-wrap:wrap;gap:8px;}",
			".sp-contract-editor{display:flex;flex-direction:column;gap:8px;}",
			".sp-contract-textarea{width:100%;min-height:150px;resize:vertical;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;}",

			".sp-gate-label{font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);min-width:34px;}",
			".sp-gate-status{font-size:11px;padding:1px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#f0f0f0);color:var(--dsw-alias-label-secondary,#666);}",
			".sp-gate-status-approved,.sp-gate-status-passed{color:var(--dsw-alias-state-success-primary,#00b450);}",
			".sp-gate-status-rejected,.sp-gate-status-blocked{color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-job-blockers{margin:0;padding-left:18px;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-job-section-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);margin:4px 0 0;}",

			// 视图根：两个视图都是单列纵向流（视图自持类名，壳层不下发 className）
			".sp-view-new-task,.sp-view-recent{display:flex;flex-direction:column;gap:20px;}",
			// 新建制作：主表单 + 右侧摘要卡（宽屏两栏，窄屏单栏）
			".sp-create{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(260px,.8fr);gap:24px;align-items:start;}",
			".sp-create-main{display:flex;flex-direction:column;gap:18px;min-width:0;}",
			".sp-create-side{position:sticky;top:12px;}",
			".sp-create-card{display:flex;flex-direction:column;gap:14px;padding:18px;border:1px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:16px;background:var(--dsw-alias-bg-layer-1,#fff);}",
			".sp-create-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;}",
			".sp-create-grid .sp-field{margin:0;}",
			".sp-create-card .sp-config-summary{display:flex;flex-direction:column;gap:8px;padding:0;border:0;background:transparent;}",
			".sp-create-card .sp-start{width:100%;align-self:stretch;}",
			".sp-create-model{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#666);}",
			"@media (max-width:1000px){.sp-create{grid-template-columns:1fr;}.sp-create-side{position:static;}}",
			"@container (max-width:760px){.sp-create{grid-template-columns:1fr;}.sp-create-side{position:static;}}",

			// 新建任务视图：主题 → 快速开始 → 交付形态 → 更多选项 → 摘要 → 素材
			// 小节标题沿用上游 ruleCard h3 配方（13px/20 regular tertiary）
			".sp-new-title{margin:0 0 8px 2px;font-size:13px;line-height:20px;font-weight:400;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-topic-input{min-height:76px;}",
			".sp-quick-row{display:flex;flex-wrap:wrap;gap:8px;}",
			".sp-quick-chip:hover{border-color:transparent;}",
			".sp-formats{display:grid;grid-template-columns:1fr 1fr;gap:12px;}",
			".sp-format-card{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;padding:14px 16px;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);font:inherit;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;transition:border-color .15s,background .15s;}",
			".sp-format-card:hover{border-color:var(--dsw-alias-border-l2,#ddd);background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-format-card-active{border-color:var(--dsw-alias-border-l4,rgba(127,127,127,.3));background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-fmt-title{font-size:14px;line-height:22px;font-weight:500;}",
			".sp-fmt-hint{font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-advanced-toggle{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#666);border-radius:8px;padding:5px 10px;font-size:13px;line-height:20px;cursor:pointer;text-align:left;}",
			".sp-advanced-toggle:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-advanced-body{display:flex;flex-direction:column;gap:12px;padding:16px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:16px;}",
			".sp-config-summary{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:8px;background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.08));}",
			".sp-summary-title{font-size:13px;line-height:20px;font-weight:400;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-config-summary-line{display:flex;flex-wrap:wrap;gap:10px;}",
			".sp-summary-item{font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-config-summary-extra{font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-start{margin-left:auto;}",
			".sp-material-add{align-self:flex-start;}",
			".sp-material-input{display:none;}",
			".sp-material-list{display:flex;flex-direction:column;gap:2px;margin:0;padding:0;list-style:none;}",
			".sp-material-item{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:8px;border-radius:12px;transition:background .15s;}",
			".sp-material-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-material-name{font-size:14px;line-height:23px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-material-meta{font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-material-remove{margin-left:auto;}",
			// 模板选择器：来源分组靠文本标签（sp-tpl-source）区分，左侧描边只做辅助
			// 模板入口（实机反馈：暗色下曾露出浏览器默认灰底按钮——此前无任何样式）
			// = 面板 outline 按钮配方：透明底 + 发丝线，hover 填充；展开态（aria-expanded）
			// 用 interactive-bg-active 提示选择器已打开。颜色全走 --dsw-alias-*，明暗自适应。
			".sp-tpl-open{align-self:flex-start;display:inline-flex;align-items:center;height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);font-size:12px;line-height:18px;font-family:inherit;cursor:pointer;transition:background .15s,border-color .15s;}",
			".sp-tpl-open:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);}",
			".sp-tpl-open[aria-expanded=\"true\"]{background:var(--dsw-alias-interactive-bg-active,rgba(38,49,72,.1));}",
			".sp-tpl-picker{display:flex;flex-direction:column;gap:16px;padding:16px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:16px;}",
			".sp-tpl-toolbar{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;}",
			".sp-tpl-title{font-size:14px;line-height:22px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-tpl-close{margin-left:auto;}",
			// 筛选 chip 组 = 截图「全部/已开启/已结束」：容器不再自带胶囊壳，
			// 选中态（sp-btn-primary 在本容器内）压成 28px chip + hover fill
			".sp-tpl-filter{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;border:none;border-radius:0;background:transparent;padding:0;}",
			".sp-tpl-filter .sp-btn{height:28px;padding:0 10px;border:0;border-radius:14px;color:var(--dsw-alias-label-tertiary,#888);font-size:13px;line-height:21px;}",
			".sp-tpl-filter .sp-btn-primary,.sp-tpl-filter .sp-btn-primary:hover{height:28px;padding:0 10px;border:0;border-radius:14px;background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);font-size:13px;line-height:21px;font-weight:400;}",
			".sp-tpl-search{flex:1 1 180px;min-width:140px;height:36px;}",
			".sp-tpl-count{font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-tpl-group{display:flex;flex-direction:column;gap:8px;}",
			".sp-tpl-group-head{display:flex;align-items:baseline;gap:8px;font-size:13px;line-height:20px;font-weight:400;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-tpl-group-builtin{border-left:2px solid var(--dsw-alias-border-l3,#c9c9c9);padding-left:10px;}",
			".sp-tpl-group-user{border-left:2px solid var(--dsw-alias-border-l2,#ddd);padding-left:10px;}",
			".sp-tpl-body{display:flex;flex-direction:column;gap:4px;}",
			".sp-tpl-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;}",
			".sp-tpl-thumb{position:relative;width:100%;aspect-ratio:16/9;border-radius:8px;overflow:hidden;background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-tpl-thumb-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;}",
			".sp-tpl-scenario{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-tpl-tags{display:flex;flex-wrap:wrap;gap:4px;}",
			".sp-tpl-tag{border:0;background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-radius:14px;padding:1px 8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-tpl-source{font-size:12px;line-height:18px;font-weight:500;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-tpl-default{align-self:flex-start;border-radius:14px;padding:1px 8px;font-size:12px;line-height:18px;font-weight:500;background:var(--dsw-alias-interactive-bg-active,rgba(38,49,72,.1));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-tpl-use{align-self:flex-start;}",
			// 样例预览（2026-10-04：点开看完整样例）——预览按钮 + 翻页浏览器
			".sp-tpl-preview{display:inline-flex;align-items:center;height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);background:transparent;color:var(--dsw-alias-label-secondary,#666);border-radius:8px;font-size:12px;line-height:18px;cursor:pointer;transition:background .15s,border-color .15s,color .15s;margin-right:auto;}",
			".sp-tpl-preview:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-sample-view{display:flex;flex-direction:column;gap:10px;}",
			".sp-sample-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}",
			".sp-sample-title{font-size:14px;line-height:23px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
			".sp-sample-pager{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);white-space:nowrap;}",
			".sp-sample-back,.sp-sample-prev,.sp-sample-next{display:inline-flex;align-items:center;justify-content:center;height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);border-radius:8px;font-size:12px;line-height:18px;cursor:pointer;transition:background .15s,border-color .15s;}",
			".sp-sample-prev,.sp-sample-next{width:28px;padding:0;font-size:14px;}",
			".sp-sample-back:hover,.sp-sample-prev:hover,.sp-sample-next:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);}",
			".sp-sample-back[disabled],.sp-sample-prev[disabled],.sp-sample-next[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-sample-stage{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;overflow:hidden;background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-sample-img{display:block;width:100%;height:auto;}",
			".sp-tpl-none,.sp-tpl-follow,.sp-tpl-manage{align-self:flex-start;}",
			".sp-tpl-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:14px;border-top:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);}",
			// 最近任务：四组容器同形（空分组不渲染，故无需“空壳”样式）
			// 行样式 = 截图列表行（TaskManagerPage .row）：无边框、12px 圆角、
			// hover = interactive-bg-hover、标题 500/23px、摘要 13px/21 tertiary、
			// 元信息段间「 ·」分隔；组标题 = ruleCard h3（13/20 regular tertiary）。
			".sp-group-attention,.sp-group-active,.sp-group-failed,.sp-group-done{display:flex;flex-direction:column;gap:8px;}",
			".sp-task-group-title{margin:0 0 4px 10px;font-size:13px;line-height:20px;font-weight:400;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-group-attention .sp-task-group-title{color:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-task-list{display:flex;flex-direction:column;gap:2px;}",
			".sp-task-item{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap;padding:8px;border-radius:12px;transition:background .15s;}",
			".sp-task-item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-task-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;flex:1 1 200px;min-width:0;}",
			".sp-task-title{font-size:14px;line-height:23px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
			".sp-task-status{border:0;border-radius:14px;padding:1px 8px;font-size:12px;line-height:18px;background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-secondary,#666);white-space:nowrap;}",
			".sp-task-meta{display:flex;gap:0;flex-wrap:wrap;font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,#888);flex-basis:100%;}",
			".sp-task-meta > * + *::before{content:' · ';padding:0 2px;}",
			".sp-work-name{color:inherit;}",
			".sp-task-time{white-space:nowrap;color:inherit;}",
			".sp-task-open{margin-left:auto;align-self:center;}",
			".sp-recent-empty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:48px 20px;color:var(--dsw-alias-label-tertiary,#888);font-size:14px;text-align:center;}",
			// 任务详情打开失败横幅（Plan 2b Task 6）与列表错误态同形（复用 sp-recent-error 规则）
			".sp-recent-error,.sp-task-error{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px 14px;border-radius:10px;background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.08));color:var(--dsw-alias-label-secondary,#666);font-size:12px;line-height:20px;}",
			".sp-recent-retry{align-self:flex-start;}",
			// 壳层待办提示行（Plan 2b Task 6）：attention 组条数胶囊按钮，点击打开最近更新的一条
			".sp-attention-hint{align-self:flex-start;display:inline-flex;align-items:center;height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:14px;background:transparent;color:var(--dsw-alias-label-secondary,#666);font-size:13px;line-height:21px;cursor:pointer;transition:background .15s;}",
			".sp-attention-hint:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			// 大纲确认视图（Plan 2b Task 3；2026-10-04 重排：裸表单 → 面板统一 token 配方）。
			// 契约类名需**单独成立**（冒烟按全等匹配），不与 sp-btn 等复合拼接——
			// 因此本段给契约类直接写完整配方：输入/下拉/要点域同盒形，页操作四钮
			// 幽灵化，添加页=虚线幽灵行，修改=描边钮，确认=主色 CTA（复用
			// sp-btn-primary 的 button-primary-fill/hover 令牌），明暗双主题自适应。
			".sp-view-outline{display:flex;flex-direction:column;gap:12px;}",
			".sp-back{align-self:flex-start;border:none;background:transparent;color:var(--dsw-alias-label-secondary,#666);cursor:pointer;font-size:13px;line-height:20px;padding:4px 8px;border-radius:8px;}",
			".sp-back:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-outline-hint{font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-outline-empty{border-radius:10px;background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.08));padding:14px 16px;font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-outline-pages{display:flex;flex-direction:column;gap:10px;}",
			".sp-outline-page{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;}",
			".sp-page-index{font-size:12px;line-height:18px;font-weight:500;letter-spacing:.02em;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-page-title,.sp-page-purpose,.sp-page-bullets,.sp-page-type,.sp-outline-revise-text{width:100%;box-sizing:border-box;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);padding:7px 10px;font-size:13px;line-height:21px;font-family:inherit;transition:border-color .15s;}",
			".sp-page-title,.sp-page-purpose,.sp-page-type{height:32px;}",
			".sp-page-type{cursor:pointer;}",
			".sp-page-bullets,.sp-outline-revise-text{resize:vertical;min-height:56px;}",
			".sp-page-title:hover,.sp-page-purpose:hover,.sp-page-bullets:hover,.sp-page-type:hover,.sp-outline-revise-text:hover{border-color:var(--dsw-alias-border-l2,#ddd);}",
			".sp-page-title:focus,.sp-page-purpose:focus,.sp-page-bullets:focus,.sp-page-type:focus,.sp-outline-revise-text:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-page-title[disabled],.sp-page-purpose[disabled],.sp-page-bullets[disabled],.sp-page-type[disabled],.sp-outline-revise-text[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-page-ops{display:flex;gap:6px;flex-wrap:wrap;}",
			".sp-page-up,.sp-page-down,.sp-page-copy{width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);background:transparent;color:var(--dsw-alias-label-secondary,#666);border-radius:8px;font-size:13px;line-height:18px;cursor:pointer;transition:background .15s,border-color .15s,color .15s;}",
			".sp-page-up:hover,.sp-page-down:hover,.sp-page-copy:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-page-delete{height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);background:transparent;color:var(--dsw-alias-label-secondary,#666);border-radius:8px;font-size:12px;line-height:18px;cursor:pointer;transition:background .15s,border-color .15s,color .15s;}",
			".sp-page-delete:hover{border-color:var(--dsw-alias-state-error-primary,#e5484d);color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-page-up[disabled],.sp-page-down[disabled],.sp-page-copy[disabled],.sp-page-delete[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-page-up[disabled]:hover,.sp-page-down[disabled]:hover,.sp-page-copy[disabled]:hover,.sp-page-delete[disabled]:hover{background:transparent;border-color:var(--dsw-alias-border-l3,#c9c9c9);color:var(--dsw-alias-label-secondary,#666);}",
			".sp-outline-add{width:100%;height:34px;border:0.5px dashed var(--dsw-alias-border-l2,#ddd);border-radius:10px;background:transparent;color:var(--dsw-alias-label-secondary,#666);font-size:13px;line-height:20px;cursor:pointer;transition:background .15s,border-color .15s,color .15s;}",
			".sp-outline-add:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l3,#c9c9c9);color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-outline-add[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-outline-dirty-banner,.sp-revise-dirty-confirm,.sp-discard-confirm{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:0.5px dashed var(--dsw-alias-border-l2,#ddd);border-radius:12px;padding:10px 12px;font-size:13px;line-height:21px;}",
			".sp-outline-save,.sp-revise-save,.sp-revise-discard{display:inline-flex;align-items:center;height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);border-radius:8px;font-size:12px;line-height:18px;cursor:pointer;transition:background .15s,border-color .15s,color .15s;}",
			".sp-outline-save:hover,.sp-revise-save:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);}",
			".sp-revise-discard:hover{border-color:var(--dsw-alias-state-error-primary,#e5484d);color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-outline-save[disabled],.sp-revise-save[disabled],.sp-revise-discard[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-outline-revise{width:100%;height:34px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);font-size:13px;line-height:20px;cursor:pointer;transition:background .15s,border-color .15s;}",
			".sp-outline-revise:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);}",
			".sp-outline-revise[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-outline-confirm{width:100%;height:38px;border:none;border-radius:12px;background:var(--dsw-alias-button-primary-fill,#3b5fd9);color:var(--dsw-alias-label-primary-foreground,#fff);font-size:13px;line-height:20px;font-weight:500;cursor:pointer;transition:background .15s;}",
			".sp-outline-confirm:hover{background:var(--dsw-alias-button-primary-hover,#4468e8);}",
			".sp-outline-confirm[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-outline-confirm[disabled]:hover{background:var(--dsw-alias-button-primary-fill,#3b5fd9);}",
			".sp-outline-resync{color:var(--dsw-alias-state-success-primary,#00b450);font-size:13px;line-height:21px;}",
			// 生成进度视图（Plan 2b Task 4）：六阶段时间线 + 恢复变体 + 只读终态。
			// 契约类名单独成立（冒烟 token 匹配），操作按钮不与 sp-btn 拼接；
			// 无视口单位 / 无 fixed，色与边框走宿主 token。
			".sp-view-progress{display:flex;flex-direction:column;gap:12px;}",
			".sp-progress-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;}",
			".sp-progress-line{font-size:14px;line-height:23px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-progress-detail{font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-steps{display:flex;flex-wrap:wrap;gap:8px;}",
			".sp-step{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:0;border-radius:14px;background:transparent;color:var(--dsw-alias-label-tertiary,#888);font-size:13px;line-height:21px;}",
			".sp-step-idx{width:16px;height:16px;border-radius:999px;border:1px solid currentColor;display:inline-flex;align-items:center;justify-content:center;font-size:10px;opacity:.8;}",
			".sp-step-done{color:var(--dsw-alias-label-secondary,#666);}",
			".sp-step-done .sp-step-idx{background:var(--dsw-alias-state-business-primary,#4176e6);border-color:var(--dsw-alias-state-business-primary,#4176e6);color:var(--dsw-alias-label-primary-foreground,#fff);}",
			".sp-step-active{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);font-weight:500;}",
			".sp-step-pending{opacity:.55;}",
			".sp-progress-events{display:flex;flex-direction:column;gap:4px;font-size:13px;line-height:21px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-event{border-left:2px solid var(--dsw-alias-border-l3,#c9c9c9);padding-left:8px;}",
			// ── 进度页美化（覆盖上面的基础契约样式，类名保持不变）──
			".sp-view-progress{display:flex;flex-direction:column;gap:14px;width:100%;max-width:960px;}",
			".sp-progress-head{align-items:flex-start;gap:12px;padding:16px 18px;border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:16px;background:var(--dsw-alias-bg-layer-2,#f7f7f7);}",
			".sp-progress-head .sp-back{flex:none;height:28px;padding:0 10px;border-radius:14px;border:1px solid var(--dsw-alias-border-l3,#c9c9c9);background:transparent;color:var(--dsw-alias-label-secondary,#666);font-size:12px;cursor:pointer;}",
			".sp-progress-head .sp-back:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-progress-title-block{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;}",
			".sp-progress-title-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0;}",
			".sp-progress-title-row .sp-task-title{font-size:17px;line-height:25px;font-weight:600;overflow-wrap:anywhere;}",
			".sp-progress-title-row .sp-task-status{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:999px;background:var(--dsw-alias-bg-layer-3,#fff);border:1px solid var(--dsw-alias-border-l2,#ddd);font-size:12px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-progress-title-row .sp-task-status::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-progress-title-row .sp-progress-status-failed::before,.sp-progress-title-row .sp-progress-status-cancelled::before{background:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-progress-title-row .sp-progress-status-completed::before{background:var(--dsw-alias-state-success-primary,#00b450);}",
			".sp-progress-meta{display:flex;gap:8px;flex-wrap:wrap;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-progress-hero{padding:16px 18px;border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:16px;background:var(--dsw-alias-bg-layer-3,#fff);display:flex;flex-direction:column;gap:10px;}",
			".sp-progress-hero-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;}",
			".sp-progress-kicker{font-size:11px;line-height:16px;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-progress-hero .sp-progress-line{font-size:15px;line-height:23px;font-weight:600;}",
			".sp-progress-percent{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#666);font-variant-numeric:tabular-nums;}",
			".sp-progress-bar{height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#f0f0f0);overflow:hidden;}",
			".sp-progress-bar > span{display:block;height:100%;border-radius:999px;background:var(--dsw-alias-state-business-primary,#4176e6);transition:width .3s ease;}",
			".sp-progress-hero .sp-progress-detail{font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-progress-section{padding:16px 18px;border:1px solid var(--dsw-alias-border-l2,#ddd);border-radius:16px;background:var(--dsw-alias-bg-layer-2,#f7f7f7);}",
			".sp-progress-section-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:14px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-progress-section-title{font-size:13px;line-height:20px;font-weight:600;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-progress-section .sp-steps{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:0;}",
			".sp-progress-section .sp-step{display:flex;flex-direction:column;align-items:flex-start;gap:7px;height:auto;padding:0 8px 0 0;border-radius:0;background:transparent;position:relative;min-width:0;text-align:left;}",
			".sp-progress-section .sp-step::after{content:'';position:absolute;top:11px;left:24px;right:0;height:2px;border-radius:999px;background:var(--dsw-alias-border-l3,#c9c9c9);}",
			".sp-progress-section .sp-step:last-child::after{display:none;}",
			".sp-progress-section .sp-step-done::after,.sp-progress-section .sp-step-active::after{background:var(--dsw-alias-state-business-primary,#4176e6);opacity:.35;}",
			".sp-progress-section .sp-step-idx{position:relative;z-index:1;width:22px;height:22px;border:1.5px solid var(--dsw-alias-border-l3,#c9c9c9);background:var(--dsw-alias-bg-layer-2,#f7f7f7);color:var(--dsw-alias-label-tertiary,#888);font-size:11px;font-weight:600;}",
			".sp-progress-section .sp-step-done .sp-step-idx{background:var(--dsw-alias-state-business-primary,#4176e6);border-color:var(--dsw-alias-state-business-primary,#4176e6);color:#fff;}",
			".sp-progress-section .sp-step-active .sp-step-idx{border-color:var(--dsw-alias-state-business-primary,#4176e6);color:var(--dsw-alias-state-business-primary,#4176e6);background:transparent;box-shadow:0 0 0 4px rgba(65,118,230,.14);}",
			".sp-progress-section .sp-step-active{color:var(--dsw-alias-state-business-primary,#4176e6);font-weight:600;}",
			".sp-progress-section .sp-step > span:last-child{font-size:12px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;}",
			".sp-progress-section .sp-progress-events{gap:0;}",
			".sp-progress-section .sp-event{display:flex;gap:10px;padding:9px 0;border-left:0;border-bottom:1px solid var(--dsw-alias-border-l2,#ddd);}",
			".sp-progress-section .sp-event:last-child{border-bottom:none;}",
			".sp-ev-dot{flex:none;width:6px;height:6px;margin-top:7px;border-radius:50%;background:var(--dsw-alias-label-tertiary,#888);}",
			".sp-progress-section .sp-event:first-child .sp-ev-dot{background:var(--dsw-alias-state-business-primary,#4176e6);box-shadow:0 0 0 3px rgba(65,118,230,.15);}",
			".sp-ev-body{min-width:0;display:flex;flex-direction:column;gap:2px;}",
			".sp-ev-text{font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary,#1a1a1a);overflow-wrap:anywhere;}",
			".sp-ev-time{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,#888);font-variant-numeric:tabular-nums;}",
			".sp-progress-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding-top:2px;}",
			".sp-progress-actions .sp-open-session{height:32px;padding:0 14px;border-radius:16px;border:1px solid var(--dsw-alias-state-business-primary,#4176e6);background:var(--dsw-alias-state-business-primary,#4176e6);color:#fff;font-size:13px;cursor:pointer;}",
			".sp-progress-actions .sp-open-session:hover{filter:brightness(1.06);}",
			".sp-progress-actions .sp-cancel{height:32px;padding:0 14px;border-radius:16px;border:1px solid var(--dsw-alias-border-l2,#ddd);background:transparent;color:var(--dsw-alias-label-secondary,#666);font-size:13px;cursor:pointer;}",
			".sp-progress-actions .sp-cancel:hover{border-color:var(--dsw-alias-state-error-primary,#e5484d);color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-launch-recovery,.sp-needs-input,.sp-error-recovery,.sp-terminal-note{padding:14px 16px;border-radius:12px;border:1px solid var(--dsw-alias-border-l2,#ddd);background:var(--dsw-alias-bg-layer-3,#fff);font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-needs-input .sp-input-answer{width:100%;box-sizing:border-box;margin:8px 0;}",
			"@media (max-width:640px){.sp-progress-section .sp-steps{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:16px;}.sp-progress-section .sp-step:nth-child(3)::after{display:none;}.sp-progress-head{flex-wrap:wrap;}}",

			".sp-launch-recovery,.sp-needs-input,.sp-error-recovery{display:flex;flex-direction:column;gap:8px;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;padding:12px 14px;font-size:13px;line-height:21px;}",
			".sp-launch-recovery{border-style:dashed;}",
			".sp-needs-input{border-style:dashed;}",
			".sp-error-recovery{border-color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-input-answer{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);padding:8px 12px;font-size:13px;line-height:21px;resize:vertical;min-height:52px;font-family:inherit;}",
			".sp-input-answer:hover{border-color:var(--dsw-alias-border-l2,#ddd);}",
			".sp-input-answer:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-launch-retry,.sp-launch-cancel,.sp-needs-input-send,.sp-fail-retry,.sp-fail-back-outline,.sp-cancel,.sp-open-session{align-self:flex-start;}",
			".sp-launch-retry:hover,.sp-open-session:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-cancel:hover,.sp-launch-cancel:hover{border-color:var(--dsw-alias-state-error-primary,#e5484d);color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-launch-retry[disabled],.sp-launch-cancel[disabled],.sp-needs-input-send[disabled],.sp-fail-retry[disabled],.sp-fail-back-outline[disabled],.sp-cancel[disabled],.sp-input-answer[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-terminal-note{font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#666);border-radius:10px;background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.08));padding:12px 14px;}",
			// 结果视图（Plan 2b Task 5）：产物条目（D3：无下载路由，操作是复制
			// 路径/重新生成）+ 继续修改区。契约类名各自独立成立（冒烟按 token
			// 全等筛条目、正则边界验样式），无视口单位 / 无 fixed，色与边框走宿主 token。
			".sp-view-result{display:flex;flex-direction:column;gap:12px;}",
			".sp-result-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;}",
			".sp-result-summary{font-size:14px;line-height:23px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-artifacts{display:flex;flex-direction:column;gap:2px;}",
			".sp-artifact{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-radius:12px;padding:8px;font-size:13px;line-height:21px;transition:background .15s;}",
			".sp-artifact:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-artifact-type{font-weight:500;font-size:12px;line-height:18px;letter-spacing:.04em;color:var(--dsw-alias-label-secondary,#666);background:var(--dsw-alias-interactive-bg-active,rgba(38,49,72,.1));border-radius:6px;padding:1px 6px;}",
			".sp-artifact-status{color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-artifact-path{flex:1;min-width:160px;overflow-wrap:anywhere;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-artifact-copy,.sp-artifact-regen{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);border-radius:8px;padding:4px 10px;font-size:12px;line-height:18px;cursor:pointer;}",
			".sp-artifact-copy:hover,.sp-artifact-regen:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));border-color:var(--dsw-alias-border-l2,#ddd);}",
			".sp-artifact-copy[disabled],.sp-artifact-regen[disabled]{opacity:.4;cursor:not-allowed;}",
			".sp-artifacts-empty{font-size:13px;line-height:21px;color:var(--dsw-alias-label-secondary,#666);border-radius:10px;background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.08));padding:12px 14px;}",
			".sp-result-continue{display:flex;flex-direction:column;gap:8px;border:0.5px dashed var(--dsw-alias-border-l2,#ddd);border-radius:12px;padding:12px;}",
			".sp-result-continue-text{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;background:transparent;color:var(--dsw-alias-label-primary,#1a1a1a);padding:8px 12px;font-size:13px;line-height:21px;resize:vertical;min-height:52px;font-family:inherit;}",
			".sp-result-continue-text:focus{outline:none;border-color:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-result-submit{align-self:flex-start;}",
			".sp-result-submit:hover{border-color:var(--dsw-alias-state-success-primary,#00b450);color:var(--dsw-alias-state-success-primary,#00b450);}",
			".sp-result-quick{display:flex;flex-wrap:wrap;gap:6px;}",
			".sp-result-quick-chip{border:0;height:28px;padding:0 10px;border-radius:14px;background:transparent;color:var(--dsw-alias-label-tertiary,#888);font-size:13px;line-height:21px;cursor:pointer;}",
			".sp-result-quick-chip:hover,.sp-result-quick-chip[disabled]{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-result-continue-text[disabled],.sp-result-submit[disabled],.sp-result-quick-chip[disabled]{opacity:.4;cursor:not-allowed;}",
			// 内置模板包 2.0：四维筛选 / 徽标 / 快速模式 / 版式预览脚注 / 生成报告
			".sp-tpl-dims{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:8px 0;}",
			".sp-tpl-dim{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-tpl-dim .sp-select{max-width:150px;}",
			".sp-tpl-dims-clear{font-size:12px;}",
			".sp-tpl-filter-empty{display:flex;flex-direction:column;gap:8px;align-items:flex-start;padding:16px;border:0.5px dashed var(--dsw-alias-border-l2,#ddd);border-radius:12px;}",
			".sp-tpl-badges{display:flex;gap:6px;flex-wrap:wrap;}",
			".sp-tpl-badge{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary,#666);background:var(--dsw-alias-interactive-bg-active,rgba(38,49,72,.1));border-radius:6px;padding:1px 6px;}",
			".sp-tpl-badge-engine{color:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-fast-mode{display:flex;flex-direction:column;gap:2px;padding:10px 14px;border:1px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:12px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;}",
			".sp-fast-mode:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-fast-mode-active{border-color:var(--dsw-alias-state-business-primary,#4176e6);background:var(--dsw-alias-interactive-bg-active,rgba(38,49,72,.1));}",
			".sp-fast-mode .sp-fmt-hint{color:var(--dsw-alias-label-tertiary,#888);font-size:12px;}",
			".sp-layout-caption{display:flex;justify-content:center;padding:6px 0;font-size:12px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-job-report{margin:4px 0 8px;}",
			".sp-report-group{display:flex;flex-direction:column;gap:6px;}",
			".sp-report-issues div,.sp-report-fatal div,.sp-report-warnings div{overflow-wrap:anywhere;}",
			".sp-report-fatal{color:var(--dsw-alias-state-error-primary,#e5484d);}",
			// 窄窗口：交付形态卡片与模板卡片改单列，条目按钮回到行首（保持单列可读）
			"@media (max-width:640px){.sp-formats{grid-template-columns:1fr;}.sp-tpl-picker .sp-tpl-grid{grid-template-columns:1fr;}"
				+ ".sp-task-item{align-items:flex-start;}.sp-task-open{margin-left:0;align-self:flex-start;}.sp-tabs{margin-left:0;}}",
			"@media (max-width:640px){.sp-tpl-grid{grid-template-columns:1fr;}}",
			"@media (max-width:640px){.sp-grid{grid-template-columns:1fr;}}",
			// 容器查询双保险：侧边栏开合改变的是**宿主列宽**（视口不变），
			// @container (max-width:640px) 让列式版式跟着 .sp-panels 实际宽度重排。
			"@container (max-width:640px){.sp-formats{grid-template-columns:1fr;}.sp-tpl-picker .sp-tpl-grid{grid-template-columns:1fr;}"
				+ ".sp-grid{grid-template-columns:1fr;}.sp-tpl-grid{grid-template-columns:1fr;}"
				+ ".sp-task-item{align-items:flex-start;}.sp-task-open{margin-left:0;align-self:flex-start;}.sp-tabs{margin-left:0;}}",
			// 设置页导航图标替换：老宿主（DSH 0.1.x / QiLin ≤3.1.7）的 settings.section
			// 契约只投影 id/order/label，壳层对外部分区一律渲染通用齿轮；新宿主
			// （QiLin 3.1.9+）改用 span.navIcon 包裹 settings.section.icon 插槽，齿轮不再
			// 是被标记按钮的直接子 svg。两条隐藏通道并存，再给被标记行画 ::before
			// 幕布字形——保证任何宿主上都只留一个图标。
			"[" + NAV_MARKER + "] > svg:first-child{display:none;}",
			"[" + NAV_ICON_MARKER + "]{display:none !important;}",
			"[" + NAV_MARKER + "]::before{content:'';flex:none;width:16px;height:16px;background:currentColor;"
				+ "-webkit-mask:url(\"" + NAV_ICON_SVG + "\") center / contain no-repeat;"
				+ "mask:url(\"" + NAV_ICON_SVG + "\") center / contain no-repeat;}",
			// ── 用户模板包（v2.3.1）：复制/转换按钮、设置页分组、审校视图 ──
			".sp-tpl-copy{height:28px;align-self:flex-start;}",
			".sp-tpl-copy-error{color:var(--dsw-alias-state-error-primary,#e5484d);font-size:12px;line-height:18px;margin:0;}",
			".sp-pack-kind{font-size:12px;line-height:18px;font-weight:500;color:var(--dsw-alias-state-business-primary,#4176e6);}",
			".sp-pack-meta{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-pack-review{border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:14px;margin-top:14px;}",
			".sp-pack-review-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;}",
			".sp-pack-review-title{font-size:14px;line-height:22px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-pack-badge{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary,#666);background:var(--dsw-alias-interactive-bg-active,rgba(38,49,72,.1));border-radius:6px;padding:1px 6px;}",
			".sp-pack-section{display:flex;flex-direction:column;gap:6px;}",
			".sp-pack-section-title{font-size:13px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary,#1a1a1a);}",
			".sp-pack-palette-row{display:flex;align-items:center;gap:8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-pack-color{width:28px;height:28px;padding:0;border:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);border-radius:6px;background:transparent;}",
			".sp-pack-hex{width:90px;height:28px;padding:0 8px;font-size:12px;}",
			".sp-pack-contrast-row{display:flex;justify-content:space-between;gap:8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-pack-contrast-pass{color:var(--dsw-alias-state-success-primary,#2f9e6e);}",
			".sp-pack-contrast-warn{color:var(--dsw-alias-state-error-primary,#e5484d);}",
			".sp-pack-font-row{display:flex;align-items:center;gap:8px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-pack-font-row input{flex:1;height:28px;padding:0 8px;font-size:12px;}",
			".sp-pack-lock{display:flex;align-items:center;gap:6px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-pack-frame{display:flex;flex-direction:column;gap:8px;border:0.5px dashed var(--dsw-alias-border-l2,#ddd);border-radius:12px;padding:10px;}",
			".sp-pack-frame-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}",
			".sp-pack-frame-img{width:160px;aspect-ratio:16/9;border-radius:8px;object-fit:cover;background:var(--dsw-alias-interactive-bg-hover,rgba(38,49,72,.06));}",
			".sp-pack-slot-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#666);}",
			".sp-pack-slot-row input[type=text],.sp-pack-slot-row input[type=number]{height:28px;padding:0 8px;font-size:12px;}",
			".sp-pack-slot-name{width:120px;}",
			".sp-pack-slot-max{width:64px;}",
			".sp-pack-slot-readonly{color:var(--dsw-alias-label-tertiary,#888);}",
			".sp-pack-review-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:0.5px solid var(--dsw-alias-border-l3,#c9c9c9);}",
			".sp-pack-review-msg-ok{color:var(--dsw-alias-state-success-primary,#2f9e6e);font-size:12px;line-height:18px;margin:0;}",
			".sp-pack-review-msg-err{color:var(--dsw-alias-state-error-primary,#e5484d);font-size:12px;line-height:18px;margin:0;}",
		].join("\n");
		__SP_CLIENT_CSS__ = CSS;

		/* ── 样式注入（1.4.1 加固）──────────────────────────────────────
		 * 真实宿主里发现单通道 <style> 注入可能被静默吞掉（面板渲染出无样式
		 * 裸控件）。三条独立通道 + 注入自检，任一生效即可、全失败必须可见：
		 *  A) adoptedStyleSheets（构造样式表）：Chromium 下不受 style-src
		 *     限制，是 CSP 严格宿主里唯一可靠的程序化注入方式；
		 *  B) <style id nonce>：复制宿主 csp-nonce meta 的 nonce（若存在）；
		 *  C) <style id>（无 nonce）：无 CSP / 允许 unsafe-inline 的宿主兜底。
		 * 自检：B/C 通道注入的标签若被 CSP 拦截，其 cssRules 为 0（Chromium
		 * 行为）；A 通道以 replaceSync 成功为准。全部失效 → STYLES_BLOCKED=true，
		 * 面板顶部渲染红条 + console.error——把静默故障变成可反馈的显性信息。 */
		var STYLES_MARKER = "dsh-super-ppts-styles";
		var STYLES_BLOCKED = false;

		function stylesBlocked() { return STYLES_BLOCKED; }

		/** DSH 0.3 renderer installs module-meta styles as <style data-plugin data-path>; reuse them and skip legacy injection. */
		function hostManagedStylesPresent() {
			try {
				if (typeof document === "undefined" || !document || typeof document.querySelector !== "function") return false;
				return document.querySelector('style[data-plugin="dsh-super-ppts"][data-path]') !== null;
			} catch (styleProbeError) { return false; }
		}

		function ensureStyles() {
			if (typeof document === "undefined" || !document) return null;
			if (hostManagedStylesPresent()) { STYLES_BLOCKED = false; return null; }
			var ownedSheet = null; // 本次调用新建的 adopted sheet（卸载时精确移除，不动他实例）
			var ownedTag = null;   // 本次调用新建的 <style> 标签（同上）
			var adoptedOk = false;
			try {
				if (typeof CSSStyleSheet === "function"
					&& typeof CSSStyleSheet.prototype.replaceSync === "function"
					&& Array.isArray(document.adoptedStyleSheets)) {
					var hadAdopted = document.adoptedStyleSheets.some(function (sheet) {
						return sheet && sheet.__dshSuperPpts === true;
					});
					if (!hadAdopted) {
						var sheet = new CSSStyleSheet();
						sheet.replaceSync(CSS);
						sheet.__dshSuperPpts = true;
						document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sheet]);
						ownedSheet = sheet;
						adoptedOk = true;
					} else adoptedOk = true;
				}
			} catch (adoptError) { /* 老宿主无构造式 API：走 B/C 标签通道 */ }
			var tag = typeof document.getElementById === "function" ? document.getElementById(STYLES_MARKER) : null;
			if (!tag && typeof document.createElement === "function" && document.head) {
				tag = document.createElement("style");
				tag.id = STYLES_MARKER;
				try {
					var nonceMeta = typeof document.querySelector === "function"
						? document.querySelector("meta[property=csp-nonce]") : null;
					var nonce = nonceMeta && (nonceMeta.nonce || nonceMeta.getAttribute("nonce"));
					if (nonce) tag.setAttribute("nonce", nonce);
				} catch (nonceError) { /* 读不到 nonce：交给 C 通道语义 */ }
				tag.textContent = CSS;
				document.head.appendChild(tag);
				ownedTag = tag;
			}
			// 自检：adopted 未成功时，检查标签通道的规则是否真的进了 CSSOM；
			// adopted 成功（或本次评估通过）即视为当前可用——flag 表达「现状」而非「曾经」。
			if (adoptedOk) {
				STYLES_BLOCKED = false;
			} else {
				try {
					var sheets = document.styleSheets || [];
					var ours = null;
					for (var i = 0; i < sheets.length; i += 1) {
						if (sheets[i] && (sheets[i].ownerNode === tag
							|| (tag && sheets[i] === tag.sheet)
							|| (sheets[i].ownerNode && sheets[i].ownerNode.id === STYLES_MARKER))) { ours = sheets[i]; }
					}
					if (ours && Array.prototype.slice.call(ours.cssRules || []).length === 0) {
						STYLES_BLOCKED = true;
						console.error("[dsh-super-ppts] 插件样式表被宿主拦截（cssRules=0，疑似 CSP style-src）——面板将以降级形态显示。");
					}
				} catch (readError) { /* cssRules 不可读按未拦截处理，避免误报 */ }
			}
			/* 卸载收口（运行时停用/HMR）：只移除本次调用新建的 sheet/标签；
			 * 既存（他实例或上次挂载留下）返回 null，避免误摘别人的样式。 */
			if (ownedSheet === null && ownedTag === null) return null;
			return function () {
				try {
					if (ownedSheet !== null && Array.isArray(document.adoptedStyleSheets)) {
						document.adoptedStyleSheets = document.adoptedStyleSheets.filter(function (s) {
							return s !== ownedSheet;
						});
					}
				} catch (dropError) { /* adopted 不可写：标签通道仍会被摘除 */ }
				try {
					if (ownedTag !== null && ownedTag.parentNode) ownedTag.parentNode.removeChild(ownedTag);
				} catch (tagError) { /* 已随宿主重渲染移除 */ }
			};
		}

		/* ── 设置页导航图标：给本插件的导航行打标记 ────────────
		 * 宿主 0.1.x 不支持分区级 icon，挂载后按本地化文案「演示文稿」
		 * 找到自己的导航按钮并打 NAV_MARKER，配合 CSS 把齿轮换成幕布字形。
		 * MutationObserver 跟随语言切换/弹窗重开；disposer 清除全部标记，
		 * HMR 与插件停用时无残留。环境缺 DOM/Observer 时返回空 disposer。 */
		function registerSettingsNavIcon(label) {
			if (typeof document === "undefined" || typeof MutationObserver === "undefined") {
				return function () {};
			}
			var disposed = false;
			function sync() {
				if (disposed) return;
				var current = "";
				try { current = String(label() || "").trim(); } catch (e) { current = ""; }
				var buttons = document.querySelectorAll('[role="dialog"] nav button');
				for (var i = 0; i < buttons.length; i++) {
					var button = buttons[i];
					var text = (button.textContent || "").trim();
					// 先清掉上一轮的图标标记：宿主可能复用按钮节点、只换掉子元素。
					var stale = button.querySelectorAll("[" + NAV_ICON_MARKER + "]");
					for (var j = 0; j < stale.length; j++) stale[j].removeAttribute(NAV_ICON_MARKER);
					if (!(current.length > 0 && text === current)) {
						button.removeAttribute(NAV_MARKER);
						continue;
					}
					button.setAttribute(NAV_MARKER, "");
					// 宿主图标容器：老宿主是 button 的直接 <svg>；新宿主是 <span class="navIcon">
					// 包裹的插槽。统一按「首个子元素 + 无文本 + 内部含 svg」识别（svg 元素自身
					// 的 querySelector 不含自身，故老宿主由上面的 CSS 通道兜底）。
					var glyph = button.firstElementChild;
					if (glyph !== null && (glyph.textContent || "").trim() === "" && glyph.querySelector("svg") !== null) {
						glyph.setAttribute(NAV_ICON_MARKER, "");
					}
				}
			}
			sync();
			var observer = new MutationObserver(sync);
			observer.observe(document.body, { childList: true, subtree: true, characterData: true });
			return function () {
				disposed = true;
				observer.disconnect();
				var marked = document.querySelectorAll("[" + NAV_MARKER + "]");
				for (var i = 0; i < marked.length; i++) marked[i].removeAttribute(NAV_MARKER);
				var icons = document.querySelectorAll("[" + NAV_ICON_MARKER + "]");
				for (var i = 0; i < icons.length; i++) icons[i].removeAttribute(NAV_ICON_MARKER);
			};
		}

		/* ── 工具 ───────────────────────────────────────────── */

		/** 字节数 → 可读体积（模板面板与素材行共用；未知/零值显示「—」）。 */
		function formatSize(bytes) {
			if (!Number.isFinite(bytes) || bytes <= 0) return "—";
			var mb = bytes / 1024 / 1024;
			if (mb >= 1) return mb.toFixed(2) + " MB";
			return Math.max(1, Math.round(bytes / 1024)) + " KB";
		}

		function formatDate(iso) {
			try { return new Date(iso).toLocaleString(); } catch (e) { return String(iso || ""); }
		}

		function Btn(props, text) {
			var className = "sp-btn" + (props.primary ? " sp-btn-primary" : "") + (props.danger ? " sp-btn-danger" : "");
			return React.createElement("button", {
				className: className,
				disabled: !!props.disabled,
				onClick: props.onClick,
			}, text);
		}

		/* ── 任务面板：视图常量与状态分组 ─────────────────── */

		var SP_VIEW_NEW = "new-task";
		var SP_VIEW_RECENT = "recent";
		var SP_VIEW_TASK = "task";
		var SP_VIEW_JOBS = "jobs";

		/**
		 * 任务状态 → 恢复落点视图（规格「状态 → 恢复落点」表，Plan 2b D1 修正）：
		 * - waiting-outline → 大纲确认视图；
		 * - creating / waiting-launch / analyzing / building / reviewing /
		 *   needs-input / failed / cancelled → 生成进度视图（启动恢复区 /
		 *   补充信息区 / 错误恢复区 / 只读详情是同一视图内的状态变体）；
		 * - completed → 结果视图；其余（未知）→ 新建任务。
		 */
		function viewForStatus(status) {
			switch (status) {
				case "waiting-outline":
					return "outline";
				case "creating":
				case "waiting-launch":
				case "analyzing":
				case "building":
				case "reviewing":
				case "needs-input":
				case "failed":
				case "cancelled":
					return "progress";
				case "completed":
					return "result";
				default:
					return SP_VIEW_NEW;
			}
		}

		/** 状态分组：待处理优先（与 host 的恢复优先级口径一致）。 */
		function statusGroupOf(status) {
			if (status === "waiting-outline" || status === "needs-input") return "attention";
			if (status === "creating" || status === "waiting-launch" || status === "analyzing"
				|| status === "building" || status === "reviewing") return "active";
			if (status === "failed") return "failed";
			if (status === "completed") return "done";
			return "other";
		}

		/* ── 活跃任务轮询（规格「面板侧刷新策略」：活跃态 3s 固定间隔，终态停止；
		 * 不新增事件流服务、不监听新端口；schedule 可注入供冒烟断言）── */

		/** 轮询白名单：仅这四个活跃态轮询；终态与等待用户输入（needs-input）不轮询。 */
		var SP_POLL_STATUSES = ["analyzing", "building", "reviewing", "waiting-outline"];
		var SP_POLL_MS = 3000;

		function isPollingStatus(status) {
			return SP_POLL_STATUSES.indexOf(String(status || "")) !== -1;
		}

		/**
		 * 单任务轮询循环：到点 → tasks.get → onTick(record) → 记录仍是活跃态则
		 * 按固定间隔续期，终态（或 cancel）即停。网络抖动（请求失败）按「继续
		 * 轮询」处理——一次失败不该杀死恢复观察；但 **not-found 类错误**
		 * （任务被删除：message 含 not-found / 不存在 / HTTP 404）即停——对
		 * 已不存在的记录空转没有意义（实现后审查修正）。onTick 拿不到记录时
		 * 收到 null，由调用方决定是否提示。返回 cancel（幂等，可重复调用）。
		 * schedule 语义 = 到点单发一次（循环自身续期）：默认实现用 setTimeout，
		 * 不用 setInterval——setInterval 的重复触发与循环续期叠加会倍增计时器，
		 * 且终态后 interval 仍会继续触发；loop 返回 promise 供注入方 await
		 * 完整一轮（取数 + 续期判定）。
		 */
		function startTaskPolling(taskId, onTick, options) {
			var opts = options || {};
			var apiFn = typeof opts.api === "function" ? opts.api : api;
			var schedule = typeof opts.schedule === "function"
				? opts.schedule
				: function defaultSchedule(fn, ms) {
					var timer = setTimeout(fn, ms);
					return function () { clearTimeout(timer); };
				};
			var stopped = false;
			var cancelTimer = function () {};
			function tick() {
				if (stopped) return Promise.resolve(false);
				return Promise.resolve()
					.then(function () { return apiFn("tasks.get", { id: taskId }); })
					.then(function (record) {
						if (stopped) return false;
						if (typeof onTick === "function") onTick(record || null);
						return isPollingStatus(record && record.status);
					})
					.catch(function (error) {
						// 被删任务不空转：not-found 类错误停轮询；其余（网络抖动）
						// 维持「一次失败不杀死轮询」。
						var message = String((error && error.message) || error);
						if (/not-found|不存在|HTTP 404/.test(message)) return false;
						return true;
					});
			}
			function loop() {
				if (stopped) return Promise.resolve(false);
				return tick().then(function (again) {
					if (again && !stopped) cancelTimer = schedule(loop, SP_POLL_MS);
					return again;
				});
			}
			cancelTimer = schedule(loop, SP_POLL_MS);
			return function cancel() {
				stopped = true;
				cancelTimer();
				cancelTimer = function () {};
			};
		}

		/* ── 壳层联动纯函数（Plan 2b Task 6：路由判定 / 待办抽取 / 打开任务）──
		 * stub React 不执行 effect、useState 不触发重渲染，壳层的联动逻辑一律
		 * 下沉到这里，冒烟直接断言（行为规格 1）。 */

		/**
		 * 组内排序：最近更新在前（缺失/非法时间按 0 处理，不抛）。
		 * Plan 2b Task 6 起为模块级共用（makeRecentView 分组排序 + attentionEntries）。
		 */
		function byUpdatedDesc(a, b) {
			var ta = Date.parse(String((a && a.updatedAt) || "")) || 0;
			var tb = Date.parse(String((b && b.updatedAt) || "")) || 0;
			return tb - ta;
		}

		/** 详情路由判定（壳层分发与冒烟共用）：TaskRecord → 子视图落点，= viewForStatus(status)。 */
		function routeSubView(record) {
			return viewForStatus(record && record.status);
		}

		/** forcedSub（「返回修改大纲」）是否该被一次刷新清除：仅当恢复落点真的变了。 */
		function shouldClearForced(prev, next) {
			return routeSubView(prev) !== routeSubView(next);
		}

		/** attention 组任务（waiting-outline / needs-input）按 updatedAt 倒序；非数组 → 空。 */
		function attentionEntries(tasks) {
			if (!Array.isArray(tasks)) return [];
			return tasks.filter(function (task) {
				return statusGroupOf(task && task.status) === "attention";
			}).sort(byUpdatedDesc);
		}

		/** 任务详情刷新后同步列表条目的索引字段（条目缺的字段不强造，见 patchTasks）。 */
		var SP_TASK_INDEX_KEYS = ["title", "status", "format", "workspaceName", "createdAt", "updatedAt"];

		/**
		 * 打开一条任务（Plan 2b Task 6，behavior 规格 1/3）：取完整记录
		 * （tasks.get）→ 成功且记录存在 → onReady(record)；请求失败 / 记录缺失
		 * → onMissing()。**绝不抛**——404 是正常业务态（任务被删除），不该冒到
		 * 渲染层。返回 promise 供壳层与冒烟 await 判定。
		 * deps = { api?, onReady?, onMissing? }（api 缺省用模块级 api）。
		 */
		function openTaskRecord(entry, deps) {
			var d = deps || {};
			var apiFn = typeof d.api === "function" ? d.api : api;
			var onReady = typeof d.onReady === "function" ? d.onReady : function () {};
			var onMissing = typeof d.onMissing === "function" ? d.onMissing : function () {};
			return Promise.resolve()
				.then(function () { return apiFn("tasks.get", { id: entry && entry.id }); })
				.then(function (record) {
					if (record) onReady(record); else onMissing();
				})
				.catch(function () { onMissing(); });
		}

		/** 详情视图组件缓存：key=(sub|taskId) 稳定则复用同一组件类型（防轮询
		 *  re-render 重建工厂产物导致真 React remount 丢视图内状态）。cacheRef 为
		 *  useRef 形态 {current}；make 是 (sub) => Component 惰性工厂。 */
		function ensureDetailView(cacheRef, sub, taskId, make) {
			var c = cacheRef.current;
			var key = sub + "|" + taskId;
			if (c && c.key === key) return c.Comp;
			var Comp = make(sub);
			cacheRef.current = { key: key, Comp: Comp };
			return Comp;
		}

		/**
		 * 面板壳：DSH 原生主面板内的**单列**任务工作区。
		 * 顶部只有两个轻量视图切换（不是第二套应用导航），其余全部是同一列内容。
		 * 严禁自建侧边栏 / 右侧栏 / 全屏容器——壳层宽度与滚动归宿主。
		 *
		 * 视图分发（Plan 2b Task 6 接线；实现后审查修正：组件类型经缓存）：
		 * - SP_VIEW_NEW → makeNewTaskView（不变）；
		 * - SP_VIEW_RECENT → makeRecentView（onOpen=openTask / onNewTask 回新建）；
		 * - SP_VIEW_TASK → 详情三落点：forcedSub（进度视图「返回修改大纲」）优先，
		 *   否则 routeSubView(active)（= viewForStatus(status)）分发
		 *   makeOutlineReviewView / makeProgressView / makeResultView——组件类型
		 *   按 (sub|taskId) 经 ensureDetailView 缓存（内联调工厂=每次新类型，
		 *   轮询 re-render 会 remount 丢视图内编辑）；live task 与回调经 props
		 *   流入（视图 props 优先 opts 兜底）。
		 *   activeErr 且无 active → 错误横幅 + 返回最近按钮（留在任务视图内）。
		 * 轮询：active 处于 isPollingStatus 白名单时注册 startTaskPolling（3s），
		 * tick 刷新 active、同步列表条目、落点变化时清 forcedSub；终态或卸载即停。
		 * attention 提示行：head 下方，列表存在 attention 组任务时渲染条数胶囊，
		 * 点击 openTask 打开最近更新的一条（AC 2）。
		 *
		 * 视图容器类名（sp-view-new-task / sp-view-recent / sp-view-outline /
		 * sp-view-progress / sp-view-result）由各视图根**自持**：
		 * 壳层只传 props（含 useWorkspaces），不下发 className，避免壳层与视图
		 * 争夺根节点；单独渲染视图工厂时类名同样成立。
		 */

		/* ── 流水线（Job）视图：阶段轨 / 闸门 / 工单 / 质检 ──
		 * 数据面全部走 host jobs.* / gates.* / workorders.* / qc.run；
		 * 机器门由宿主跑脚本，用户门只在这里批准/驳回。
		 */
		var SP_JOB_STAGES = ["brief", "plan", "build", "conformance", "visual", "delivery"];
		var SP_JOB_STAGE_LABEL = {
			brief: "jobStageBrief", plan: "jobStagePlan", build: "jobStageBuild",
			conformance: "jobStageConformance", visual: "jobStageVisual", delivery: "jobStageDelivery",
		};
		var SP_JOB_GATE_LABEL = { G0: "jobGateG0", G1: "jobGateG1", G2: "jobGateG2", G3: "jobGateG3", G4: "jobGateG4", G5: "jobGateG5" };
		var SP_JOB_STAGE_GATE = { brief: "G0", plan: "G1", build: "G2", conformance: "G3", visual: "G4", delivery: "G5" };
		var SP_JOB_GATE_STATUS = {
			pending: "jobGatePending", ready: "jobGateReady", passed: "jobGatePassed",
			approved: "jobGateApproved", rejected: "jobGateRejected", blocked: "jobGateBlocked",
		};

		function jobStatusText(t, status) {
			if (status === "delivered") return t("jobStatusDelivered");
			if (status === "blocked") return t("jobStatusBlocked");
			if (status === "waiting-user") return t("jobStatusWaiting");
			return t("jobStatusActive");
		}
		function jobGateText(t, status) {
			return t(SP_JOB_GATE_STATUS[status] || "jobGatePending");
		}
		function jobStageText(t, stage) {
			return t(SP_JOB_STAGE_LABEL[stage] || "jobStageBrief");
		}
		function jobGateLabel(t, gateId) {
			return t(SP_JOB_GATE_LABEL[gateId] || gateId);
		}
		function jobBtn(text, onClick, disabled) {
			return React.createElement("button", {
				type: "button", className: "sp-btn", disabled: !!disabled, onClick: onClick,
			}, text);
		}

		/* ── Job 闸门/轮询纯函数（视图与测试共用） ── */
		var SP_JOB_GATE_ORDER = ["G0", "G1", "G2", "G3", "G4", "G5"];
		function jobIsUserTemplate(job) {
			var brief = (job && job.brief) || {};
			var id = brief.templateId;
			return typeof id === "string" && id !== "" && brief.templateSource !== "builtin" && id.indexOf("builtin-") !== 0;
		}
		function jobGateDone(gate) {
			return !!gate && (gate.status === "passed" || gate.status === "approved");
		}
		function jobPriorGatesPassed(job, gateId) {
			if (!job || !job.gates) return false;
			var index = SP_JOB_GATE_ORDER.indexOf(gateId);
			if (index < 0) return false;
			for (var i = 0; i < index; i += 1) {
				if (!jobGateDone(job.gates[SP_JOB_GATE_ORDER[i]])) return false;
			}
			return true;
		}
		function jobCanHandleGate(job, gateId) {
			if (!job || !job.gates) return false;
			if (job.status === "delivered" || job.status === "cancelled") return false;
			var gate = job.gates[gateId];
			if (!gate || gate.kind !== "user" || gate.status === "approved") return false;
			return jobPriorGatesPassed(job, gateId);
		}
		function jobContractReady(job, contract) {
			if (job && !jobIsUserTemplate(job)) return true;
			return !!(contract && (contract.status === "parsed" || contract.status === "free"));
		}
		function jobVisualEvidenceReady(job) {
			var checks = (job && job.gates && job.gates.G4 && job.gates.G4.checks) || [];
			if (checks.length === 0) return false;
			for (var i = 0; i < checks.length; i += 1) {
				if (checks[i].status !== "PASS" && checks[i].status !== "WARN") return false;
			}
			return true;
		}
		function jobCanApprove(job, gateId, contract) {
			if (!jobCanHandleGate(job, gateId)) return false;
			if (gateId === "G1") {
				var hasPlan = !!(job.plan && Array.isArray(job.plan.outline) && job.plan.outline.length > 0);
				return hasPlan && jobContractReady(job, contract);
			}
			if (gateId === "G4") return jobVisualEvidenceReady(job);
			if (gateId === "G5") return jobVisualEvidenceReady(job) && !!(job.gates.G4 && job.gates.G4.status === "approved");
			return true;
		}
		function jobGateHintKey(job, gateId, contract) {
			if (!job || !job.gates) return "";
			if (!jobPriorGatesPassed(job, gateId)) return "jobGateWaitPrior";
			if (gateId === "G1") {
				var hasPlan = !!(job.plan && Array.isArray(job.plan.outline) && job.plan.outline.length > 0);
				if (!hasPlan) return "jobGateNeedPlan";
				if (!jobContractReady(job, contract)) return "jobGateNeedContract";
			}
			if (gateId === "G4" && !jobVisualEvidenceReady(job)) return "jobGateNeedVisual";
			if (gateId === "G5" && (!job.gates.G4 || job.gates.G4.status !== "approved")) return "jobGateNeedG4";
			return "";
		}
		function shouldPollJob(job) {
			if (!job) return false;
			return job.status === "active" || job.status === "waiting-user";
		}

		function makeJobsView(t, options) {
			var opts = options || {};
			function Jobs(props) {
				var jobsState = React.useState([]);
				var jobs = jobsState[0], setJobs = jobsState[1];
				var tasksState = React.useState([]);
				var tasks = tasksState[0], setTasks = tasksState[1];
				var errState = React.useState("");
				var err = errState[0], setErr = errState[1];
				function load() {
					return Promise.all([
						api("jobs.list", {}).then(function (value) { setJobs((value && value.jobs) || []); }).catch(function (error) { setErr(String((error && error.message) || error)); }),
						api("tasks.list", {}).then(function (value) { setTasks((value && value.tasks) || []); }).catch(function () { setTasks([]); }),
					]);
				}
				React.useEffect(function () { load(); }, []);
				var jobRows = jobs.map(function (job) {
					var gate = job.nextAction && job.nextAction.gateId ? job.nextAction.gateId : "";
					return React.createElement("button", {
						type: "button", className: "sp-job-row", key: job.id,
						onClick: function () { if (opts.onOpen) opts.onOpen(job); },
					},
						React.createElement("span", { className: "sp-job-row-main" },
							React.createElement("span", { className: "sp-job-row-title" }, String(job.title || "")),
							React.createElement("span", { className: "sp-job-row-meta" },
								jobStageText(t, job.stage) + " · " + jobStatusText(t, job.status) + (gate ? " · " + gate : "")),
						),
						React.createElement("span", { className: "sp-gate-status" }, t("jobOpen")),
					);
				});
				function removeLegacy(task) {
					if (!opts.onDeleteLegacy) return;
					Promise.resolve(opts.onDeleteLegacy(task)).then(function (done) {
						if (done) load();
					}).catch(function (error) {
						setErr(t("historyDeleteFailed") + "：" + String((error && error.message) || error));
					});
				}
				var historyRows = tasks.map(function (task) {
					var statusKey = SP_TASK_STATUS_KEYS[task.status];
					return React.createElement("div", {
						className: "sp-job-row sp-history-row", key: task.id,
					},
						React.createElement("button", {
							type: "button", className: "sp-history-open",
							onClick: function () { if (opts.onOpenLegacy) opts.onOpenLegacy(task); },
						},
							React.createElement("span", { className: "sp-job-row-main" },
								React.createElement("span", { className: "sp-job-row-title" }, String(task.title || "")),
								React.createElement("span", { className: "sp-job-row-meta" },
									(statusKey ? t(statusKey) : String(task.status || "")) + " · " + formatDate(task.updatedAt)),
							),
							React.createElement("span", { className: "sp-gate-status" }, t("historyBadge")),
						),
						React.createElement("button", {
							type: "button", className: "sp-history-delete", title: t("historyDelete"),
							"aria-label": t("historyDelete"),
							onClick: function (event) {
								if (event && typeof event.stopPropagation === "function") event.stopPropagation();
								removeLegacy(task);
							},
						}, t("historyDelete")),
					);
				});
				return React.createElement("div", { className: "sp-jobs sp-view-jobs" },
					React.createElement("div", { className: "sp-job-section-title" }, t("jobsTitle")),
					React.createElement("div", { className: "sp-job-list" },
						jobRows.length > 0 ? jobRows : React.createElement("div", { className: "sp-empty" }, t("jobEmpty")),
					),
					React.createElement("div", { className: "sp-job-section-title" }, t("historyTitle")),
					React.createElement("div", { className: "sp-job-list" },
						historyRows.length > 0 ? historyRows : React.createElement("div", { className: "sp-empty" }, t("historyEmpty")),
					),
					err ? React.createElement("div", { className: "sp-msg-err" }, err) : null,
				);
			}
			return Jobs;
		}

		function makeJobDetailView(t, options) {
			var opts = options || {};
			function Detail(props) {
				var p = props || {};
				var job = p.job !== undefined ? p.job : opts.job;
				var apiFn = typeof opts.api === "function" ? opts.api : api;
				var send = typeof opts.sendToSession === "function" ? opts.sendToSession : null;
				var onUpdated = typeof opts.onUpdated === "function" ? opts.onUpdated : function () {};
				var onBack = typeof opts.onBack === "function" ? opts.onBack : function () {};
				var busyState = React.useState("");
				var busy = busyState[0], setBusy = busyState[1];
				var msgState = React.useState("");
				var msg = msgState[0], setMsg = msgState[1];
				var errState = React.useState("");
				var err = errState[0], setErr = errState[1];
				var contractState = React.useState(null);
				var contract = contractState[0], setContract = contractState[1];
				var contractEditState = React.useState("");
				var contractEdit = contractEditState[0], setContractEdit = contractEditState[1];
				var contractEditOpenState = React.useState(false);
				var contractEditOpen = contractEditOpenState[0], setContractEditOpen = contractEditOpenState[1];
				var rejectState = React.useState(null);
				var rejecting = rejectState[0], setRejecting = rejectState[1];
				var fileRef = React.useRef(null);
				var templateId = job && job.brief && job.brief.templateId;
				var templateName = job && job.brief && job.brief.templateName;
				var templateSource = job && job.brief && job.brief.templateSource;
				var builtinTemplate = templateSource === "builtin"
					|| (typeof templateId === "string" && templateId.indexOf("builtin-") === 0);
				React.useEffect(function () {
					if (!templateId || builtinTemplate) { setContract(null); return; }
					apiFn("contracts.get", { id: templateId }).then(function (value) {
						setContract(value && value.contract ? value.contract : null);
					}).catch(function () { setContract(null); });
				}, [templateId, builtinTemplate]);
				if (!job) return null;

				function apply(value) {
					var next = value && value.job ? value.job : value;
					if (next && next.id) onUpdated(next);
				}
				function call(method, payload) {
					setBusy(method); setErr(""); setMsg("");
					return apiFn(method, payload).then(function (value) {
						setBusy("");
						apply(value);
						return value;
					}).catch(function (error) {
						setBusy(""); setErr(t("jobActionFailed") + "：" + String((error && error.message) || error));
					});
				}
				function refresh() {
					return apiFn("jobs.get", { id: job.id }).then(function (next) { onUpdated(next); }).catch(function (error) { setErr(String((error && error.message) || error)); });
				}
				function uploadCorrected(event) {
					var file = event && event.target && event.target.files && event.target.files[0];
					if (!file) return;
					setBusy("upload"); setErr(""); setMsg("");
					var kind = job.format === "html" ? "html" : "pptx";
					var url = "/super-ppts/jobs/artifact-upload?jobId=" + encodeURIComponent(job.id) + "&kind=" + kind;
					return fetch(url, {
						method: "POST",
						headers: { "content-type": "application/octet-stream" },
						body: file,
					}).then(function (response) { return response.json(); }).then(function (envelope) {
						setBusy("");
						if (!envelope || envelope.ok !== true) { setErr(t("jobUploadFailed")); return; }
						apply(envelope.value);
						setMsg(t("jobUploaded"));
					}).catch(function (error) {
						setBusy("");
						setErr(t("jobUploadFailed") + "：" + String((error && error.message) || error));
					});
				}
				function startWorkOrder(wo) {
					if (send === null) { setErr(t("jobSendFailed")); return; }
					setBusy("wo"); setErr(""); setMsg("");
					apiFn("workorders.claim", { jobId: job.id, workOrderId: wo.id }).then(function (next) {
						apply(next);
						var header = "【流水线工单】\nJob: " + job.id + "\nWorkOrder: " + wo.id
							+ "\n完成后调用 ppts_job action=complete（jobId/workOrderId）；产物先用 action=artifact 登记。\n\n";
						return Promise.resolve(send(header + wo.prompt, job.workspace && job.workspace.id, job.model)).then(function (phase) {
							setBusy("");
							if (phase === "submitted") { setMsg(t("jobSent")); return; }
							setErr(t("jobSendFailed"));
							return apiFn("workorders.fail", { jobId: job.id, workOrderId: wo.id, reason: "send-failed" }).then(apply);
						});
					}).catch(function (error) { setBusy(""); setErr(t("jobActionFailed") + "：" + String((error && error.message) || error)); });
				}

				var autoQcRef = React.useRef({});
				React.useEffect(function () {
					if (job.status === "delivered" || job.status === "cancelled" || job.status === "blocked") return;
					var action = job.nextAction || {};
					if (action.kind !== "gate" || (action.gateId !== "G2" && action.gateId !== "G3")) return;
					if (busy !== "") return;
					var signature = (job.artifacts || []).map(function (art) { return art.id + ":" + art.revision; }).join(",");
					var key = action.gateId + ":" + signature;
					if (autoQcRef.current[key]) return;
					autoQcRef.current[key] = true;
					call("qc.run", { jobId: job.id }).then(function (result) {
						// 失败保留 key，避免自动重试风暴；用户仍可手动点「运行质检」重试。
						if (!result) autoQcRef.current[key] = true;
					});
				}, [job.id, job.status, job.nextAction && job.nextAction.kind, job.nextAction && job.nextAction.gateId, (job.artifacts || []).map(function (art) { return art.id + ":" + art.revision; }).join(","), busy]);
				var autoRef = React.useRef({});
				React.useEffect(function () {
					var action = job.nextAction || {};
					if (job.status === "delivered" || job.status === "cancelled" || job.status === "blocked" || action.kind !== "workorder" || !action.workOrderId) return;
					if (autoRef.current[action.workOrderId]) return;
					var target = null;
					(job.workorders || []).forEach(function (wo) { if (wo.id === action.workOrderId) target = wo; });
					if (target === null || target.status !== "queued") return;
					autoRef.current[action.workOrderId] = true;
					startWorkOrder(target);
				}, [job.id, job.status, job.nextAction && job.nextAction.kind, job.nextAction && job.nextAction.workOrderId]);

				// Job 详情轮询（3s）：Agent 通过 ppts_job 写盘后，面板无需手动刷新即可推进下一步/自动质检。
				React.useEffect(function () {
					if (!shouldPollJob(job)) return undefined;
					var cancelled = false;
					var timer = null;
					function poll() {
						if (cancelled) return;
						Promise.resolve(apiFn("jobs.get", { id: job.id })).then(function (next) {
							if (!cancelled && next && next.id) onUpdated(next);
						}).catch(function () { /* 轮询失败静默，下一轮再试 */ }).then(function () {
							if (!cancelled) timer = setTimeout(poll, 3000);
						});
					}
					timer = setTimeout(poll, 3000);
					return function () { cancelled = true; if (timer !== null) clearTimeout(timer); };
				}, [job.id, job.status]);

				function reloadContract() {
					if (!templateId) return;
					return call("contracts.get", { id: templateId }).then(function (value) {
						if (value && value.contract) setContract(value.contract);
						return value;
					});
				}
				function applyContractSet(result) {
					if (!result) return;
					if (result.contract) setContract(result.contract);
					setMsg(t("jobContractSaved"));
					autoQcRef.current = {};
					return refresh();
				}
				function saveFreeDesign() {
					if (!templateId) return;
					call("contracts.set", { id: templateId, mode: "free" }).then(applyContractSet);
				}
				function openContractEditor() {
					var seed = contract && Array.isArray(contract.levels) && contract.levels.length > 0
						? contract.levels
						: [{ level: "正文", role: "body", font: "微软雅黑", sizePt: 12 }];
					setContractEdit(JSON.stringify(seed, null, 2));
					setContractEditOpen(true);
				}
				function saveContractEditor() {
					var parsed;
					try { parsed = JSON.parse(String(contractEdit || "")); }
					catch (error) { setErr(t("jobContractEditInvalid")); return; }
					if (!Array.isArray(parsed) || parsed.length === 0) { setErr(t("jobContractEditInvalid")); return; }
					call("contracts.set", { id: templateId, mode: "enforce", levels: parsed }).then(applyContractSet);
				}

				var rail = SP_JOB_STAGES.map(function (stage) {
					var gate = job.gates[SP_JOB_STAGE_GATE[stage]] || {};
					var cls = "sp-stage";
					if (gate.status === "approved" || gate.status === "passed") cls += " sp-stage-done";
					else if (gate.status === "rejected" || gate.status === "blocked" || (job.status === "blocked" && job.stage === "blocked")) cls += " sp-stage-blocked";
					else if (job.stage === stage) cls += " sp-stage-active";
					return React.createElement("span", { className: cls, key: stage }, jobStageText(t, stage));
				});

				function beginReject(gateId) {
					setRejecting({ gateId: gateId, note: "" });
					setErr(""); setMsg("");
				}
				function cancelReject() { setRejecting(null); }
				function updateRejectNote(value) {
					setRejecting(function (prev) {
						return prev === null ? null : { gateId: prev.gateId, note: value };
					});
				}
				function appendRejectSuggestion(text) {
					setRejecting(function (prev) {
						if (prev === null) return null;
						var before = String(prev.note || "").trim();
						return { gateId: prev.gateId, note: (before === "" ? "" : before + "；") + text };
					});
				}
				function dispatchRevision(nextJob, gateId, note) {
					var isPlan = gateId === "G1";
					var target = null;
					var action = nextJob && nextJob.nextAction ? nextJob.nextAction : {};
					if (action.kind === "workorder" && action.workOrderId) {
						(nextJob.workorders || []).forEach(function (wo) { if (wo.id === action.workOrderId) target = wo; });
					}
					if (target === null) {
						// 旧宿主兼容：reject 没生成工单时，客户端补一张修改工单，避免流程断在这里。
						var artifacts = (nextJob.artifacts || []).map(function (art) { return "- " + art.kind + " v" + art.revision + "：" + art.path; }).join("\n");
						var title = isPlan ? "按 G1 驳回意见修订规划" : "按 " + gateId + " 驳回意见修改";
						var prompt = [
							"【流水线工单】用户在 " + gateId + " 驳回了当前交付。",
							"",
							"驳回原因 / 修改要求：",
							note,
							"",
							"当前产物：",
							artifacts === "" ? "（暂无）" : artifacts,
							"",
							isPlan
								? "请按驳回意见修订页面规划/大纲，用 ppts_job action=plan 提交 pages 与 visualDirection 后再用 action=complete 回执，并停下等待用户确认；不要直接生成 PPTX。"
								: "请基于现有产物按意见修改，不要整份重做；修改后重新生成并登记新 revision（ppts_job action=artifact），再 action=complete。模板任务继续遵守 ppts_contract 与 sp:<role> 标签。",
						].join("\n");
						return apiFn("workorders.create", {
							jobId: nextJob.id,
							role: isPlan ? "planner" : "builder",
							stage: isPlan ? "plan" : "build",
							title: title,
							prompt: prompt,
							acceptance: isPlan ? ["规划修订已提交"] : ["按驳回意见修改完成", "新 revision 已登记"],
						}).then(function (created) {
							// workorders.create 返回 WorkOrder；兼容少数宿主返回 Job 的情况。
							var createdWo = created && created.workOrder ? created.workOrder : created;
							if (createdWo && createdWo.id && createdWo.status === "queued") {
								autoRef.current[createdWo.id] = true;
								startWorkOrder(createdWo);
								return;
							}
							var jobNext = created && created.job ? created.job : created;
							var nextAction = jobNext && jobNext.nextAction ? jobNext.nextAction : {};
							var createdTarget = null;
							(jobNext.workorders || []).forEach(function (wo) { if (wo.id === nextAction.workOrderId) createdTarget = wo; });
							if (createdTarget !== null) {
								autoRef.current[createdTarget.id] = true;
								startWorkOrder(createdTarget);
							}
						});
					}
					if (target.status === "queued") {
						autoRef.current[target.id] = true;
						startWorkOrder(target);
					}
					return undefined;
				}
				function submitReject() {
					if (rejecting === null) return;
					var note = String(rejecting.note || "").trim();
					if (note === "") { setErr(t("jobRejectReasonRequired")); return; }
					var gateId = rejecting.gateId;
					call("gates.reject", { jobId: job.id, gateId: gateId, note: note }).then(function (result) {
						if (!result) return;
						setRejecting(null); setMsg(t("jobRejectSent"));
						return dispatchRevision(result, gateId, note);
					}).catch(function (error) {
						setErr(t("jobActionFailed") + "：" + String((error && error.message) || error));
					});
				}
				var gateRows = ["G0", "G1", "G2", "G3", "G4", "G5"].map(function (gateId) {
					var gate = job.gates[gateId] || {};
					var userGate = gate.kind === "user";
					var actions = [];
					var handleable = userGate && jobCanHandleGate(job, gateId);
					var canApprove = userGate && jobCanApprove(job, gateId, contract);
					var hintKey = userGate ? jobGateHintKey(job, gateId, contract) : "";
					if (handleable) {
						actions.push(jobBtn(t("jobApprove"), function () { call("gates.approve", { jobId: job.id, gateId: gateId }).then(refresh); }, busy !== "" || !canApprove));
						actions.push(jobBtn(t("jobReject"), function () { beginReject(gateId); }, busy !== ""));
					}
					if (!userGate && (gateId === "G2" || gateId === "G3") && job.status !== "delivered" && job.status !== "cancelled" && job.status !== "blocked" && jobPriorGatesPassed(job, gateId)) {
						actions.push(jobBtn(t("jobRunQc"), function () { autoQcRef.current = {}; call("qc.run", { jobId: job.id }).then(refresh); }, busy !== ""));
					}
					var hint = handleable && hintKey
						? React.createElement("div", { className: "sp-job-meta sp-gate-hint" }, t(hintKey))
						: null;
					var editor = rejecting !== null && rejecting.gateId === gateId
						? React.createElement("div", { className: "sp-reject-panel" },
							React.createElement("div", { className: "sp-reject-head" }, t("jobRejectTitle") + " · " + jobGateLabel(t, gateId)),
							React.createElement("p", { className: "sp-reject-hint" }, t("jobRejectHint")),
							React.createElement("div", { className: "sp-reject-chips" },
								["jobRejectChipVisual", "jobRejectChipContent", "jobRejectChipTemplate", "jobRejectChipStructure"].map(function (key) {
									return React.createElement("button", {
										type: "button", className: "sp-reject-chip", key: key,
										onClick: function () { appendRejectSuggestion(t(key)); },
									}, t(key));
								}),
							),
							React.createElement("textarea", {
								className: "sp-textarea sp-reject-input", rows: 3,
								placeholder: t("jobRejectPlaceholder"),
								value: rejecting.note || "",
								onChange: function (event) { updateRejectNote(String((event && event.target && event.target.value) || "")); },
							}),
							React.createElement("div", { className: "sp-reject-actions" },
								jobBtn(t("jobRejectCancel"), cancelReject, busy !== ""),
								React.createElement("button", {
									type: "button", className: "sp-btn sp-btn-primary sp-reject-submit",
									disabled: String(rejecting.note || "").trim() === "" || busy !== "",
									onClick: submitReject,
								}, t("jobRejectSubmit")),
							),
						)
						: null;
					var note = gate.note
						? React.createElement("div", { className: "sp-gate-note" }, t("jobGateNoteLabel") + "：" + String(gate.note))
						: null;
					return React.createElement("div", { className: "sp-gate-block", key: gateId },
						React.createElement("div", { className: "sp-gate-row" },
							React.createElement("span", { className: "sp-gate-label" }, jobGateLabel(t, gateId)),
							React.createElement("span", { className: "sp-gate-status sp-gate-status-" + String(gate.status || "pending") }, jobGateText(t, gate.status)),
							React.createElement("span", { className: "sp-job-meta" }, (gate.checks || []).length + " checks"),
							React.createElement("span", { className: "sp-job-meta" }, (gate.blockers || []).length + " blockers"),
							actions,
						),
						note,
						hint,
						editor,
					);
				});

				var workorders = (job.workorders || []).map(function (wo) {
					var actions = [];
					if (wo.status === "queued") actions.push(jobBtn(t("jobClaim"), function () { startWorkOrder(wo); }, busy !== ""));
					if (wo.status === "running") {
						actions.push(jobBtn(t("jobComplete"), function () { call("workorders.complete", { jobId: job.id, workOrderId: wo.id }); }, busy !== ""));
						actions.push(jobBtn(t("jobFail"), function () { call("workorders.fail", { jobId: job.id, workOrderId: wo.id, reason: "user" }); }, busy !== ""));
					}
					if (wo.status === "failed") {
						actions.push(jobBtn(t("jobRetryWorkorder"), function () {
							delete autoRef.current[wo.id];
							call("workorders.retry", { jobId: job.id, workOrderId: wo.id }).then(refresh);
						}, busy !== ""));
					}
					return React.createElement("div", { className: "sp-wo-row", key: wo.id },
						React.createElement("span", { className: "sp-gate-label" }, String(wo.title || "")),
						React.createElement("span", { className: "sp-gate-status" }, t("jobWorkorder" + String(wo.status || "queued").charAt(0).toUpperCase() + String(wo.status || "queued").slice(1))),
						React.createElement("span", { className: "sp-job-meta" }, String(wo.role || "")),
						actions,
					);
				});
				if (workorders.length === 0) workorders.push(React.createElement("div", { className: "sp-job-meta", key: "empty" }, t("jobNoWorkorders")));

				var contractRows = [];
				if (contract && Array.isArray(contract.levels)) {
					contract.levels.forEach(function (level, i) {
						contractRows.push(React.createElement("div", { className: "sp-job-artifact-row", key: "c" + i },
							React.createElement("span", { className: "sp-gate-label" }, String(level.level || level.role || "")),
							React.createElement("span", { className: "sp-job-meta" }, String(level.font || "")),
							React.createElement("span", { className: "sp-job-meta" }, level.sizePt !== undefined ? level.sizePt + "pt" : ""),
							React.createElement("span", { className: "sp-gate-status" }, level.enforced ? "strict" : "advisory"),
						));
					});
				}
				var jobMaterials = (job.materials || []).map(function (mat) {
					return React.createElement("div", { className: "sp-job-artifact-row", key: mat.id },
						React.createElement("span", { className: "sp-gate-label" }, String(mat.name || "")),
						React.createElement("span", { className: "sp-gate-status" }, String(mat.status || "")),
						React.createElement("span", { className: "sp-job-meta" }, String(mat.size || 0) + " B"),
					);
				});
				var artifacts = (job.artifacts || []).map(function (art) {
					return React.createElement("div", { className: "sp-job-artifact-row", key: art.id },
						React.createElement("span", { className: "sp-gate-label" }, String(art.kind || "").toUpperCase()),
						React.createElement("span", { className: "sp-gate-status" }, String(art.status || "")),
						React.createElement("span", { className: "sp-job-meta" }, t("jobArtifactRevision", { n: art.revision })),
						React.createElement("span", { className: "sp-job-meta" }, String(art.path || "")),
					);
				});
				if (artifacts.length === 0) artifacts.push(React.createElement("div", { className: "sp-job-meta", key: "empty" }, t("jobNoArtifacts")));

				var plan = job.plan && Array.isArray(job.plan.outline) ? job.plan : null;
				var planBlock = plan !== null
					? React.createElement("div", { className: "sp-job-plan" },
						React.createElement("div", { className: "sp-job-section-title" }, t("jobPlanTitle") + " · " + t("jobPlanPages", { n: plan.outline.length })),
						plan.visualDirection ? React.createElement("div", { className: "sp-job-meta" }, t("jobPlanVisual") + "：" + String(plan.visualDirection)) : null,
						plan.summary ? React.createElement("div", { className: "sp-job-meta" }, t("jobPlanSummary") + "：" + String(plan.summary)) : null,
						React.createElement("div", { className: "sp-job-plan-pages" }, plan.outline.map(function (page, index) {
							var bullets = Array.isArray(page.bullets) ? page.bullets : [];
							return React.createElement("div", { className: "sp-job-plan-page", key: "p" + index },
								React.createElement("div", { className: "sp-job-plan-title" },
									String(index + 1) + ". " + String(page.title || "") + (page.pageType ? " · " + String(page.pageType) : "")),
								page.purpose ? React.createElement("div", { className: "sp-job-meta" }, String(page.purpose)) : null,
								bullets.length > 0 ? React.createElement("div", { className: "sp-job-meta" }, "• " + bullets.join(" • ")) : null,
							);
						})),
					)
					: null;

				// ── vi_build 生成报告（内置模板包 2.0）：形状按契约报告 JSON，字段
				// 缺失逐块降级（不报错）：report 缺失只给空态提示；pages /
				// budget_issues / structural 三块各自可缺席。报告数据由宿主随
				// job 落盘（p1-host 侧），客户端只读不写。 ──
				var buildReport = job && job.report && typeof job.report === "object" ? job.report : null;
				var reportPages = buildReport && Array.isArray(buildReport.pages) ? buildReport.pages : [];
				var reportBudget = buildReport && Array.isArray(buildReport.budget_issues) ? buildReport.budget_issues : [];
				var reportStructural = buildReport && buildReport.structural && typeof buildReport.structural === "object"
					? buildReport.structural : null;
				var reportBlock = React.createElement("div", { className: "sp-job-report sp-job-plan" },
					React.createElement("div", { className: "sp-job-section-title" }, t("jobReportTitle")
						+ (buildReport && buildReport.status ? " · " + String(buildReport.status) : "")),
					buildReport === null
						? React.createElement("div", { className: "sp-job-meta" }, t("jobReportEmpty"))
						: null,
					reportPages.length > 0
						? React.createElement("div", { className: "sp-report-group" },
							React.createElement("div", { className: "sp-job-meta" }, t("jobReportPages")),
							React.createElement("div", { className: "sp-job-plan-pages" }, reportPages.map(function (page, index) {
								var row = page && typeof page === "object" ? page : {};
								var issues = Array.isArray(row.issues) ? row.issues : [];
								return React.createElement("div", { className: "sp-job-plan-page sp-report-page", key: "rp" + index },
									React.createElement("div", { className: "sp-job-plan-title" },
										String(index + 1) + ". " + String(row.page_role || "")
											+ (row.layout_id ? " · " + String(row.layout_id) : "")
											+ (row.variant_id ? " · " + String(row.variant_id) : "")),
									row.reason ? React.createElement("div", { className: "sp-job-meta" }, String(row.reason)) : null,
									issues.length > 0 ? React.createElement("div", { className: "sp-job-meta sp-report-issues" },
										issues.map(function (issue, i) {
											var data = issue && typeof issue === "object" ? issue : { message: String(issue) };
											return React.createElement("div", { key: "ri" + i },
												"[" + String(data.code || "") + "] " + String(data.slot || "") + " "
													+ String(data.message || "") + (data.fix ? "（" + t("jobReportFix") + "：" + String(data.fix) + "）" : ""));
										}),
									) : null,
								);
							})),
						)
						: null,
					reportBudget.length > 0
						? React.createElement("div", { className: "sp-report-group" },
							React.createElement("div", { className: "sp-job-meta" }, t("jobReportBudget")),
							React.createElement("div", { className: "sp-job-plan-pages" }, reportBudget.map(function (issue, index) {
								var data = issue && typeof issue === "object" ? issue : { message: String(issue) };
								return React.createElement("div", { className: "sp-job-plan-page sp-report-budget-row", key: "rb" + index },
									React.createElement("div", { className: "sp-job-plan-title" },
										"[" + String(data.code || "") + "] " + String(data.slot || "")),
									data.page !== undefined ? React.createElement("div", { className: "sp-job-meta" }, String(data.page)) : null,
									data.message ? React.createElement("div", { className: "sp-job-meta" }, String(data.message)) : null,
									data.fix ? React.createElement("div", { className: "sp-job-meta" }, t("jobReportFix") + "：" + String(data.fix)) : null,
								);
							})),
						)
						: null,
					reportStructural
						? React.createElement("div", { className: "sp-report-group" },
							React.createElement("div", { className: "sp-job-meta" }, t("jobReportStructural")
								+ (reportStructural.status ? " · " + String(reportStructural.status) : "")),
							React.createElement("div", { className: "sp-job-meta" },
								t("jobReportSlideCount") + "：" + String(reportStructural.slide_count !== undefined ? reportStructural.slide_count : "—")
								+ " · " + t("jobReportEditable") + "：" + String(reportStructural.editable_ratio !== undefined ? reportStructural.editable_ratio : "—")),
							Array.isArray(reportStructural.fatal) && reportStructural.fatal.length > 0
								? React.createElement("div", { className: "sp-job-meta sp-report-fatal" },
									t("jobReportFatal") + "：" + reportStructural.fatal.length,
									reportStructural.fatal.map(function (item, i) {
										var data = item && typeof item === "object" ? item : { message: String(item) };
										return React.createElement("div", { key: "rf" + i },
											"[" + String(data.slide !== undefined ? data.slide : "") + "/" + String(data.kind || "") + "] "
												+ String(data.message || "") + (data.fix ? "（" + t("jobReportFix") + "：" + String(data.fix) + "）" : ""));
									}),
								)
								: null,
							Array.isArray(reportStructural.warnings) && reportStructural.warnings.length > 0
								? React.createElement("div", { className: "sp-job-meta sp-report-warnings" },
									t("jobReportWarnings") + "：" + reportStructural.warnings.length,
									reportStructural.warnings.map(function (item, i) {
										var data = item && typeof item === "object" ? item : { message: String(item) };
										return React.createElement("div", { key: "rw" + i },
											"[" + String(data.slide !== undefined ? data.slide : "") + "/" + String(data.kind || "") + "] "
												+ String(data.message || ""));
									}),
								)
								: null,
						)
						: null,
				);

				var contractActions = [];
				if (templateId && !builtinTemplate) {
					contractActions.push(jobBtn(t("jobContractReload"), reloadContract, busy !== ""));
					contractActions.push(jobBtn(t("jobContractEditToggle"), openContractEditor, busy !== ""));
					if (!(contract && contract.status === "free")) {
						contractActions.push(jobBtn(t("jobContractFreeBtn"), saveFreeDesign, busy !== ""));
					}
				}
				var contractEditorEl = contractEditOpen
					? React.createElement("div", { className: "sp-contract-editor" },
						React.createElement("div", { className: "sp-job-meta" }, t("jobContractEditHelp")),
						React.createElement("textarea", {
							className: "sp-textarea sp-contract-textarea", rows: 8,
							value: contractEdit,
							onChange: function (event) { setContractEdit(String((event && event.target && event.target.value) || "")); },
						}),
						React.createElement("div", { className: "sp-contract-actions" },
							jobBtn(t("jobRejectCancel"), function () { setContractEditOpen(false); }, busy !== ""),
							jobBtn(t("jobContractEditApply"), saveContractEditor, busy !== ""),
						),
					)
					: null;
				var contractSummary = contract
					? t("jobContractStatus") + "：" + String(contract.status || "") + (contract.status === "free" || contract.mode === "free" ? " · " + t("jobContractFreeHint") : "")
					: (templateId && !builtinTemplate ? t("jobTemplateUnavailable") : "");
				var contractBody = builtinTemplate
					? React.createElement("div", { className: "sp-job-artifact-row" },
						React.createElement("span", { className: "sp-gate-label" }, String(templateName || templateId || "")),
						React.createElement("span", { className: "sp-gate-status" }, t("jobTemplateBuiltinBadge")),
						React.createElement("span", { className: "sp-job-meta" }, t("jobTemplateBuiltinHint")),
					)
					: templateId
						? React.createElement("div", { className: "sp-contract-block" },
							React.createElement("div", { className: "sp-job-artifact-row" },
								React.createElement("span", { className: "sp-gate-label" }, String(templateName || templateId || "")),
								React.createElement("span", { className: "sp-gate-status" }, String((contract && contract.status) || "missing")),
								React.createElement("span", { className: "sp-job-meta" }, contractSummary),
							),
							contractRows.length > 0
								? React.createElement("div", { className: "sp-job-artifact-list" }, contractRows)
								: React.createElement("div", { className: "sp-job-meta" }, t("jobContractEmpty")),
							contractActions.length > 0 ? React.createElement("div", { className: "sp-contract-actions" }, contractActions) : null,
							contractEditorEl,
						)
						: React.createElement("div", { className: "sp-job-meta" }, t("jobContractEmpty"));

				var blockers = [];
				["G0", "G1", "G2", "G3", "G4", "G5"].forEach(function (gateId) {
					var gate = job.gates[gateId] || {};
					(gate.blockers || []).forEach(function (item) { blockers.push(item); });
				});

				var next = job.nextAction || { kind: "none" };
				var nextText = t("jobNoNext");
				if (next.kind === "gate") nextText = t("jobNextGate") + " " + (next.gateId || "");
				else if (next.kind === "workorder") {
					var found = null;
					(job.workorders || []).forEach(function (wo) { if (wo.id === next.workOrderId) found = wo; });
					nextText = t("jobNextWork") + (found ? "：" + found.title : "");
				} else if (next.kind === "blocked") nextText = t("jobStatusBlocked");
				else if (next.kind === "manual") nextText = t("jobNextManual") + (next.reason === "contract" ? "：" + t("jobManualContract") : next.reason === "environment" ? "：" + t("jobManualEnvironment") : "");
				else if (job.status === "delivered") nextText = t("jobDeliveredHint");

				return React.createElement("div", { className: "sp-jobs sp-view-job" },
					React.createElement("div", { className: "sp-job-head" },
						jobBtn(t("jobBack"), onBack, false),
						React.createElement("span", { className: "sp-job-title" }, String(job.title || "")),
						React.createElement("span", { className: "sp-gate-status" }, jobStatusText(t, job.status)),
						React.createElement("span", { className: "sp-job-meta" }, jobStageText(t, job.stage)),
						job.model ? React.createElement("span", { className: "sp-job-meta sp-job-model" }, String(job.model.label || (job.model.provider + " · " + job.model.model))) : null,
						jobBtn(t("jobRefresh"), refresh, busy !== ""),
					),
					React.createElement("div", { className: "sp-stage-rail" }, rail),
					React.createElement("div", { className: "sp-job-next" },
						React.createElement("span", { className: "sp-job-next-text" }, nextText),
						job.status === "blocked" ? jobBtn(t("jobResetRepair"), function () {
							autoQcRef.current = {};
							call("repairs.reset", { jobId: job.id }).then(refresh);
						}, busy !== "") : null,
						busy !== "" ? React.createElement("span", { className: "sp-job-meta" }, busy) : null,
					),
					planBlock,
					reportBlock,
					React.createElement("div", { className: "sp-job-section-title" }, t("jobWorkorders")),
					React.createElement("div", { className: "sp-wo-list" }, workorders),
					React.createElement("div", { className: "sp-job-section-title" }, t("jobArtifacts")),
					React.createElement("div", { className: "sp-job-artifact-list" }, artifacts),
					job.delivery && job.delivery.manifestPath
						? React.createElement("div", { className: "sp-job-artifact-row sp-job-delivery" },
							React.createElement("span", { className: "sp-gate-status" }, t("jobDeliveryManifest")),
							React.createElement("span", { className: "sp-job-meta" }, String(job.delivery.manifestPath)))
						: null,
					React.createElement("input", {
						type: "file", accept: ".pptx,.html", style: { display: "none" }, ref: fileRef,
						onChange: uploadCorrected,
					}),
					jobBtn(t("jobUploadCorrected"), function () { if (fileRef.current) fileRef.current.click(); }, busy !== ""),
					React.createElement("div", { className: "sp-job-section-title" }, t("jobContract")),
					contractBody,
					React.createElement("div", { className: "sp-job-section-title" }, t("jobGates")),
					React.createElement("div", { className: "sp-gate-list" }, gateRows),
					blockers.length > 0 ? React.createElement("div", null,
						React.createElement("div", { className: "sp-job-section-title" }, t("jobBlockers")),
						React.createElement("div", { className: "sp-job-artifact-list" }, blockers.slice(0, 20).map(function (item, i) {
							var data = item && typeof item === "object" ? item : { detail: String(item) };
							return React.createElement("div", { className: "sp-job-artifact-row", key: "b" + i },
								React.createElement("span", { className: "sp-job-meta" }, t("jobBlockerPage") + " " + String(data.page ?? "")),
								React.createElement("span", { className: "sp-gate-label" }, String(data.shape || data.check || "")),
								React.createElement("span", { className: "sp-job-meta" }, String(data.role || "")),
								React.createElement("span", { className: "sp-job-meta" }, t("jobBlockerExpected") + " " + String(data.expected ?? "")),
								React.createElement("span", { className: "sp-gate-status sp-gate-status-rejected" }, t("jobBlockerActual") + " " + String(data.actual ?? "")),
							);
						})),
					) : null,
					React.createElement("div", { className: "sp-msg-ok", style: { display: msg ? "block" : "none" } }, msg),
					React.createElement("div", { className: "sp-msg-err", style: { display: err ? "block" : "none" } }, err),
				);
			}
			return Detail;
		}

		function makePanelsView(t, bridges) {
			var b = bridges || {};
			// 数据面优先用 apply 注入的 bridges.api（与模块级 api 同实现；冒烟注 stub）
			var apiFn = typeof b.api === "function" ? b.api : api;

			function Panels(props) {
				var viewState = React.useState(SP_VIEW_JOBS);
				var view = viewState[0], setView = viewState[1];
				// 任务列表状态由「最近任务」视图与创建流程共用（创建成功后要立刻出现在列表里）
				var tasksState = React.useState(null);
				var tasks = tasksState[0], setTasks = tasksState[1];
				var loadErrState = React.useState("");
				var loadErr = loadErrState[0], setLoadErr = loadErrState[1];
				// 任务详情态（Plan 2b Task 6）：活跃记录 / 打开失败文案 / 强制子视图 / 防重入
				var activeState = React.useState(null);
				var active = activeState[0], setActive = activeState[1];
				var activeJobState = React.useState(null);
				var activeJob = activeJobState[0], setActiveJob = activeJobState[1];
				var activeErrState = React.useState("");
				var activeErr = activeErrState[0], setActiveErr = activeErrState[1];
				var forcedState = React.useState(null);
				var forcedSub = forcedState[0], setForcedSub = forcedState[1];
				var busyOpenState = React.useState(false);
				var busyOpen = busyOpenState[0], setBusyOpen = busyOpenState[1];
				// 详情视图组件类型缓存槽（实现后审查修正）：{key: "sub|id", Comp}
				var detailRef = React.useRef(null);

				var refreshTasks = React.useCallback(function () {
					return apiFn("tasks.list", {}).then(function (value) {
						setTasks((value && value.tasks) || []);
						setLoadErr("");
						return value;
					}).catch(function (error) {
						setLoadErr(String((error && error.message) || error));
						setTasks([]);
					});
				}, []);

				React.useEffect(function () { refreshTasks(); }, [refreshTasks]);

				/**
				 * 详情记录刷新后同步 tasks 列表条目：按 id 命中后只替换**条目已有**
				 * 的索引字段（status/title/updatedAt…，SP_TASK_INDEX_KEYS），条目缺的
				 * 字段不强造——保持列表行形状稳定。
				 */
				function patchTasks(next) {
					if (!next || !next.id) return;
					setTasks(function (list) {
						if (!Array.isArray(list)) return list;
						return list.map(function (entry) {
							if (!entry || entry.id !== next.id) return entry;
							var copy = {};
							Object.keys(entry).forEach(function (key) { copy[key] = entry[key]; });
							SP_TASK_INDEX_KEYS.forEach(function (key) {
								if (key in copy && next[key] !== undefined) copy[key] = next[key];
							});
							return copy;
						});
					});
				}

				/**
				 * 打开任务（最近条目 / attention 提示行共用）：busyOpen 防重入；
				 * 成功 → setActive + 清 forcedSub/activeErr + 进任务视图；
				 * 失败 → 留在任务视图渲染错误横幅（spec 3+6 组合语义：onMissing 同步
				 * 清掉可能残留的旧 active，否则「activeErr 且无 active」的横幅条件在
				 * 二次打开失败时永远不成立）。
				 */
				function openTask(entry) {
					if (busyOpen) return;
					setBusyOpen(true);
					openTaskRecord(entry, {
						api: apiFn,
						onReady: function (record) {
							setBusyOpen(false);
							setActive(record);
							setForcedSub(null);
							setActiveErr("");
							setView(SP_VIEW_TASK);
						},
						onMissing: function () {
							setBusyOpen(false);
							setActive(null);
							setActiveErr(t("taskOpenFailed"));
							setView(SP_VIEW_TASK);
						},
					});
				}

				/** 详情视图回调（确认/保存/重试/取消等**用户动作**的返回值）：换 active、清 forcedSub、同步列表。 */
				function onTaskUpdated(next) {
					if (!next) return;
					setActive(next);
					setForcedSub(null);
					patchTasks(next);
				}

				/** 离开任务详情视图：清活跃态（轮询随 active 卸载）。防「带着活跃
				 *  任务切到 new/recent 标签」时轮询 tick 每 3s re-render 壳层——
				 *  new/recent 仍是内联工厂（视图零/低频 state），re-render 会重建
				 *  组件类型 remount，丢新建任务视图的用户输入。 */
				function leaveTaskView() {
					setActive(null);
					setForcedSub(null);
					setActiveErr("");
				}

				/** 离开详情回工作区列表：清活跃态 + 刷新列表。 */
				function backToRecent() {
					goWorkspace();
				}
				function goWorkspace() {
					leaveTaskView();
					setActiveJob(null);
					setView(SP_VIEW_JOBS);
					refreshTasks();
				}
				function goNew() {
					leaveTaskView();
					setActiveJob(null);
					setView(SP_VIEW_NEW);
				}
				function openLegacy(task) {
					setActiveJob(null);
					openTask(task);
				}
				function deleteLegacy(task) {
					var name = String(task && task.title || "");
					var confirmed = true;
					try {
						if (typeof window !== "undefined" && typeof window.confirm === "function") {
							confirmed = window.confirm(String(t("historyDeleteConfirm")).replace("{name}", name));
						}
					} catch (error) { confirmed = true; }
					if (!confirmed) return Promise.resolve(false);
					return apiFn("tasks.delete", { id: task.id }).then(function () {
						return true;
					}).catch(function (error) {
						setLoadErr(t("historyDeleteFailed") + "：" + String((error && error.message) || error));
						throw error;
					});
				}
				/** 表单创建 → Job → 立项 G0（用户点「开始制作」即确认 Brief）。 */
				function startJob(input) {
					var payload = input || {};
					return apiFn("jobs.create", {
						title: payload.title,
						brief: payload.brief,
						workspace: payload.workspace,
						model: payload.model,
					}).then(function (job) {
						var materials = Array.isArray(payload.materials) ? payload.materials : [];
						var uploads = materials.filter(function (item) { return item && item.file; }).map(function (item) {
							var url = "/super-ppts/jobs/material-upload?jobId=" + encodeURIComponent(job.id)
								+ "&name=" + encodeURIComponent(String(item.name || "material"));
							return fetch(url, {
								method: "POST",
								headers: { "content-type": "application/octet-stream" },
								body: item.file,
							}).then(function (response) { return response.json(); }).catch(function () { return null; });
						});
						return Promise.all(uploads).then(function () {
							return apiFn("gates.approve", { jobId: job.id, gateId: "G0" }).then(function (next) {
								return { phase: "started", task: next, message: "" };
							});
						});
					});
				}

				/** 轮询 tick（**被动刷新**）：只换 active/同步列表；落点视图真的变了才清 forcedSub（同视图刷新保留「返回修改大纲」覆盖）。 */
				function onPollTick(next) {
					if (!next) return;
					setActive(next);
					patchTasks(next);
					if (shouldClearForced(active, next)) setForcedSub(null);
				}

				// 活跃任务轮询：仅在详情视图在场时注册（view 参与 deps——离开即
				// cancel）；deps 认 id+status——status 未变不重启循环（循环自身已按
				// 终态停），换任务/落点变化即重挂；effect 卸载（cancel）自动停。
				React.useEffect(function () {
					if (view !== SP_VIEW_TASK) return undefined;
					if (!active || !isPollingStatus(active.status)) return undefined;
					return startTaskPolling(active.id, onPollTick, { api: apiFn });
				}, [view, active && active.id, active && active.status]);

				// 单一工作区头：不再有三个平级 tab；新建是主按钮，详情/表单用返回。
				var workspaceHead = React.createElement("div", { className: "sp-panels-head sp-workspace-head" },
					React.createElement("div", { className: "sp-workspace-heading" },
						React.createElement("h2", { className: "sp-panels-title" }, view === SP_VIEW_NEW ? t("jobNewTitle") : t("panelTitle")),
						React.createElement("p", { className: "sp-workspace-sub" }, view === SP_VIEW_NEW ? t("jobsIntro") : t("workspaceSub")),
					),
					React.createElement("div", { className: "sp-workspace-actions" },
						view === SP_VIEW_NEW || view === SP_VIEW_TASK ? React.createElement("button", { type: "button", className: "sp-btn", onClick: goWorkspace }, t("backToWorkspace")) : null,
						view === SP_VIEW_JOBS && activeJob === null ? React.createElement("button", { type: "button", className: "sp-btn sp-btn-primary", onClick: goNew }, t("newProduction")) : null,
					),
				);

				var viewProps = { useWorkspaces: props && props.useWorkspaces };
				var body;
				if (view === SP_VIEW_JOBS) {
					body = activeJob !== null
						? React.createElement(makeJobDetailView(t, {
							api: apiFn,
							sendToSession: b.sendToSession,
							job: activeJob,
							onUpdated: function (next) { setActiveJob(next); },
							onBack: function () { setActiveJob(null); },
						}), viewProps)
						: React.createElement(makeJobsView(t, {
							api: apiFn,
							onOpen: function (job) { setActiveJob(job); },
							onOpenLegacy: openLegacy,
							onDeleteLegacy: deleteLegacy,
							onNew: goNew,
						}), viewProps);
				} else if (view === SP_VIEW_TASK) {
					if (activeErr && !active) {
						// 打开失败：错误横幅 + 返回最近（不静默弹回列表，用户要看清失败原因）
						body = React.createElement("div", { className: "sp-task-error" },
							React.createElement("p", { className: "sp-state" }, activeErr),
							React.createElement("button", {
								type: "button", className: "sp-btn",
								onClick: backToRecent,
							}, t("backToRecent")),
						);
					} else if (active) {
						var sub = forcedSub || routeSubView(active);
						if (sub === "outline" || sub === "progress" || sub === "result") {
							// 组件类型按 (sub|active.id) 缓存：轮询 setActive 触发的
							// re-render 复用同一类型（不缓存则每次新工厂产物=新类型，
							// 真 React unmount/remount，用户编辑每 3s 被静默重置）。
							// live task/回调走 props 流入（缓存组件内 props 优先）。
							var Comp = ensureDetailView(detailRef, sub, active.id, function (which) {
								var statics = { api: apiFn, sendToSession: b.sendToSession };
								if (which === "outline") return makeOutlineReviewView(t, statics);
								if (which === "progress") return makeProgressView(t, statics);
								return makeResultView(t, statics);
							});
							body = React.createElement(Comp, {
								task: active,
								useWorkspaces: viewProps.useWorkspaces,
								onUpdated: onTaskUpdated,
								onBack: backToRecent,
								// 仅 progress 传这两个回调；outline/result 传 undefined
								// （视图 props 优先 opts 兜底判定视为未传 → 默认 noop）。
								onBackToOutline: sub === "progress" ? function () { setForcedSub("outline"); } : undefined,
								// 视图契约是无参 openSession()；壳层桥接任务工作区 id
								//（apply 的 openSession(workspaceId) 先跳工作区再回会话）。
								// 每渲染新建闭包读当前 active——无陈旧闭包。
								openSession: sub === "progress" ? function () {
									if (typeof b.openSession === "function") {
										b.openSession(active.workspace && active.workspace.id);
									}
								} : undefined,
							});
						} else {
							body = null; // 状态路由不到三落点（active 数据异常）：留空列，回列表可恢复
						}
					} else {
						body = null; // view=task 但既无 active 也无错误（openTask 在途的瞬时态）
					}
				} else if (view === SP_VIEW_NEW) {
					var jobBridges = Object.assign({}, b, { createTask: startJob });
					body = React.createElement(makeNewTaskView(t, {
						onCreated: function (job) { setActiveJob(job); setView(SP_VIEW_JOBS); refreshTasks(); },
						tasks: tasks,
						bridges: jobBridges,
					}), viewProps);
				}

				// attention 提示行：只依赖列表数据（tasks=null → 不渲染），不恒在场。
				var attention = attentionEntries(tasks);
				var hint = attention.length > 0 ? React.createElement("button", {
					type: "button", className: "sp-attention-hint",
					onClick: function () { openTask(attention[0]); },
				}, t("attentionHint", { count: attention.length })) : null;

				// 样式注入自检失败的显性警告（详见 ensureStyles：静默降级不可接受）
				var warn = stylesBlocked() ? React.createElement("div", { className: "sp-styles-warning" }, t("stylesBlockedWarning")) : null;

				// 滚动兜底（真实 React 挂载后执行）：规格假设「滚动归宿主」，实测
				// 宿主 main 容器裁剪内容且自身不可滚——展开卡片后面板变长就再也
				// 看不到下方内容。检测父容器 overflowY 为 visible/clip（不滚）时，
				// 面板根按父容器可视高度自管滚动；父容器本可滚则不动。
				// 侧边栏开合等宿主布局变化**不触发 window resize**——必须观察
				// 父容器尺寸（ResizeObserver）才能自动重排避让；老宿主无 RO 时
				// 回退 window resize 监听。
				var rootRef = React.useRef(null);
				React.useEffect(function () {
					var root = rootRef.current;
					if (!root || !root.parentElement) return undefined;
					if (typeof window === "undefined" || !window.getComputedStyle) return undefined;
					var parent = root.parentElement;
					function fitToParent() {
						try {
							var cs = window.getComputedStyle(parent);
							var oy = cs && cs.overflowY;
							if (oy === "auto" || oy === "scroll" || oy === "overlay") return;
							var h = parent.clientHeight;
							if (h > 0) { root.style.maxHeight = h + "px"; root.style.overflowY = "auto"; }
						} catch (measureError) { /* 度量失败：保持 CSS 默认行为 */ }
					}
					fitToParent();
					window.addEventListener("resize", fitToParent);
					var observer = null;
					if (typeof ResizeObserver === "function") {
						observer = new ResizeObserver(fitToParent);
						observer.observe(parent);
					}
					return function () {
						window.removeEventListener("resize", fitToParent);
						if (observer) { try { observer.disconnect(); } catch (disconnectError) { /* 已卸载 */ } }
					};
				}, []);

				return React.createElement("div", { className: "sp-panels", ref: rootRef },
					warn,
					workspaceHead,
					hint,
					body,
				);
			}
			return Panels;
		}

		/* ── 新建任务视图（Brief + 交付形态 + 快速开始 + 配置摘要）──
		 * 默认极简：一句话主题 + 两张形态卡 + 「开始制作」；「更多选项」
		 * 展开后才是受众 / 场景 / 页数 / 风格 / 备注。
		 * 后续任务的接入点（视图接口不变）：
		 * - Task 4：`sp-tpl-open` 占位入口换成真实模板选择器 makeTemplatePicker；
		 * - Task 5：素材只做本地登记，真实上传（uploadMaterial + materialStatus）由它接管；
		 * - Task 6（已接入）：apply 注入的桥是绑定 ctx 的完整编排 createTaskAndStart
		 *   （落盘 → 素材上传 → 会话桥 v4 提交 → 状态推进），调用形状
		 *   bridges.createTask(input) 与 { task, phase } 语义不变，本视图无需改动。 */

		// 快速开始 chip 的键位（文案在 zh/en 字典 q1..q8：Label 为 chip 文案，Text 为填入的主题）
		var SP_QUICK_KEYS = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"];

		/** prefs.defaultFormat → 视图形态值：仅 html 取 html，其余（ask / pptx / 缺失）默认 PPTX。 */
		function normalizeFormat(value) {
			return value === "html" ? "html" : "pptx";
		}

		/**
		 * 组装 host 接受的 brief；templateId 的三态语义必须保真：
		 * - templateChoice 为空 → **不写 templateId 键**（跟随设置页默认模板）；
		 * - templateChoice === "none" → brief.templateId = null（明确不使用模板）；
		 * - templateChoice 为模板对象 → 写 id / name / source。
		 */
		function buildBriefFrom(state) {
			var src = state || {};
			var brief = {
				topic: String(src.topic || "").trim(),
				format: src.format === "html" ? "html" : "pptx",
			};
			if (src.audience) brief.audience = src.audience;
			if (src.scenario) brief.scenario = src.scenario;
			if (src.pageCount) brief.pageCount = src.pageCount;
			if (src.style) brief.style = src.style;
			if (src.styleNotes) brief.styleNotes = src.styleNotes;
			// 快速模式（内置模板包 2.0）：只在显式打开时写键，缺省不带 fastMode。
			if (src.fastMode) brief.fastMode = true;
			if (src.templateChoice === "none") brief.templateId = null;
			else if (src.templateChoice) {
				brief.templateId = src.templateChoice.id;
				brief.templateName = src.templateChoice.name;
				brief.templateSource = src.templateChoice.source;
			}
			return brief;
		}

		/**
		 * 任务落盘（Task 3 引入的桥；Task 6 起成为 createTaskAndStart 的**第 1 步**，
		 * 不再单独注入给视图）：
		 * api("tasks.create", {title, brief, workspace})，成功后返回
		 * { task, phase: "waiting-launch" } —— 如实反映「已落盘但尚未启动」，
		 * 不假装已经启动（自动启动是 createTaskAndStart 的后续步骤）。
		 *   input  = { title, brief, workspace: {id,name,path}, materials }
		 *   output = Promise<{ task, phase: "started" | "waiting-launch", message? }>
		 */
		function createTask(input) {
			var payload = input || {};
			var brief = payload.brief && typeof payload.brief === "object" ? payload.brief : {};
			var workspace = payload.workspace && typeof payload.workspace === "object"
				? payload.workspace : { id: "", name: "", path: "" };
			var title = String(payload.title || brief.topic || "").slice(0, 40);
			return api("tasks.create", {
				title: title,
				brief: brief,
				workspace: workspace,
			}).then(function (task) {
				return { task: task, phase: "waiting-launch", message: "" };
			});
		}

		/**
		 * 创建并启动一个演示任务（Task 6）：apply 把本函数按 ctx 绑定后作为
		 * `bridges.createTask(input)` 注入面板壳，**视图层的调用形状与返回语义
		 * （{ task, phase }）保持不变**，phase 现在可能是 "started"。
		 *
		 * 1) 先在 host 落盘任务记录（失败即中止，绝不产生「启动了但没有记录」的
		 *    孤儿任务——所以落盘必须在会话提交之前）；
		 * 2) 逐个上传素材（失败的素材只记错误，不阻塞启动）；
		 * 3) 组装 Brief（内嵌「任务 ID：<id>」让 Agent 知道该用 ppts_task 上报）；
		 * 4) 经 sendToChatV4 写入并提交（自动启动，无需用户回车）；
		 * 5) 提交失败 → 把任务置为 waiting-launch（可恢复），而不是 failed；
		 *    提交成功 → 置 analyzing，phase 返回 "started"。
		 */
		function createTaskAndStart(ctx, input) {
			// createTask 的返回是 { task, phase, message } 包装（Task 3 契约），落盘
			// 记录在 .task 上——编排只复用它的**请求**，下面按裸记录继续。
			return createTask(input).then(function (created) {
				var task = created.task;
				var uploaded = [];
				// 素材条目来自视图本地队列：{ name, size, status, file, upload }
				// ——真实字节在 file，上传通道在 upload（apply 注入的
				// bridges.uploadMaterial，缺省回落到模块级同实现）。
				var chain = Promise.resolve();
				(input && input.materials ? input.materials : []).forEach(function (entry) {
					chain = chain.then(function () {
						var raw = entry && entry.file ? entry.file : entry;
						var uploader = entry && typeof entry.upload === "function" ? entry.upload : uploadMaterial;
						return Promise.resolve(uploader(task.id, raw)).then(function (info) {
							if (info) uploaded.push(info);
						}).catch(function () { /* 单素材失败不阻塞启动 */ });
					});
				});
				return chain.then(function () {
					// 上传回执（{name,size,path}）才是**已登记进任务记录**的素材
					// （host 的 writeMaterial 已把它们追加进记录）；tasks.create 的
					// 返回是上传前的旧快照，直接用它组 Brief 会漏掉素材路径。
					var withMaterials = uploaded.length > 0
						? Object.assign({}, task, { materials: uploaded })
						: task;
					var prompt = buildTaskPrompt(withMaterials);
					return sendToChatV4(ctx, prompt, input && input.workspace && input.workspace.id)
						.then(function (phase) {
							if (phase === "submitted") {
								return api("tasks.update", { id: task.id, patch: { status: "analyzing" } })
									.then(function (updated) {
										return { task: updated, phase: "started" };
									});
							}
							// 提交不可达：任务已落盘但未启动，用户可重试
							return api("tasks.update", { id: task.id, patch: { status: "waiting-launch" } })
								.then(function (updated) {
									return { task: updated, phase: "waiting-launch" };
								});
						});
				});
			});
		}

		/** 组装投递给 Agent 的 Brief 文本（含任务 id，Agent 据此调用 ppts_task）。 */
		function buildTaskPrompt(task) {
			var brief = (task && task.brief) || {};
			var lines = ["请制作一份演示文稿。", "任务 ID：" + (task && task.id)];
			if (brief.topic) lines.push("主题：" + brief.topic);
			if (brief.audience) lines.push("目标受众：" + brief.audience);
			if (brief.scenario) lines.push("使用场景：" + brief.scenario);
			if (brief.pageCount) lines.push("预计页数：" + brief.pageCount);
			lines.push("交付形态：" + (brief.format === "html" ? "HTML 在线演示" : "可编辑 PPTX"));
			if (brief.fastMode) lines.push("交付模式：快速模式——大纲确认后全自动交付，机器门全 PASS 才会自动过 G4，否则仍回到人工验收");
			if (brief.templateId === null) lines.push("模板：不使用模板，按内容自由设计");
			else if (brief.templateId) lines.push("模板：" + brief.templateName + "（" + brief.templateSource + "）");
			if (brief.styleNotes) lines.push("风格要求：" + brief.styleNotes);
			var materials = (task && task.materials) || [];
			if (materials.length > 0) {
				lines.push("素材文件（请先读取）：");
				for (var i = 0; i < materials.length; i += 1) lines.push("- " + materials[i].path);
			}
			lines.push("");
			lines.push("请先用 ppts_task 汇报「分析内容」阶段，完成内容分析与页面规划后，用 ppts_task 的 outline 动作提交页面大纲，然后**停下等待用户在工作台确认**，不要先生成 PPTX/HTML。");
			return lines.join("\n");
		}

		/* ── 任务消息构建器（Plan 2b）：大纲确认后的会话续指令族 ──
		 * 全部是纯字符串组装（不触 ctx / React）；视图经壳层 sendToSession 桥
		 * 投递。Agent 侧的对应动作：修改指令 → ppts_task outline（新版本后停）；
		 * 继续生成 / 继续修改 / 重新生成 → 按已确认大纲推进并登记产物。 */

		/** 确认大纲后的继续生成指令（确认流程第 3 步投递）。 */
		function buildContinuePrompt(task) {
			var outline = (task && task.outline) || {};
			var pages = Array.isArray(outline.pages) ? outline.pages : [];
			var version = (task && task.confirmedOutlineVersion) || outline.version || 0;
			return [
				"大纲已确认，请继续制作演示文稿。",
				"任务 ID：" + (task && task.id),
				"已确认大纲版本：v" + version + "（" + pages.length + " 页）",
				"请按已确认大纲逐页生成内容与视觉；完成后用 ppts_task 的 artifact 动作登记产物文件，并用 done 动作将任务标记为 completed。",
			].join("\n");
		}

		/** 自然语言修改大纲指令：Agent 提交新版本大纲后必须停下等再次确认。 */
		function buildOutlineRevisePrompt(task, instruction) {
			var text = String(instruction || "").trim();
			if (text === "") throw new Error("缺少修改指令");
			var outline = (task && task.outline) || {};
			var pages = Array.isArray(outline.pages) ? outline.pages : [];
			return [
				"请根据用户指令修改演示大纲。",
				"任务 ID：" + (task && task.id),
				"当前大纲版本：v" + ((task && task.outlineVersion) || 0) + "（" + pages.length + " 页）",
				"用户指令：" + text,
				"请调用 ppts_task 的 outline 动作提交修改后的完整大纲（生成新版本），然后停下等待用户在工作台再次确认，不要直接生成 PPTX/HTML。",
			].join("\n");
		}

		/** needs-input 的补充信息投递（问题文本来自面板展示的同一条事件）。 */
		function buildNeedsInputPrompt(task, question, answer) {
			var q = String(question || "").trim();
			var a = String(answer || "").trim();
			if (a === "") throw new Error("缺少补充内容");
			return [
				"补充信息（演示任务）。",
				"任务 ID：" + (task && task.id),
				q ? "待补充问题：" + q : "",
				"用户补充：" + a,
				"请基于以上信息继续任务。",
			].filter(function (line) { return line !== ""; }).join("\n");
		}

		/** 已完成任务的自然语言继续修改（默认只重做相关部分）。 */
		function buildContinueEditPrompt(task, instruction) {
			var text = String(instruction || "").trim();
			if (text === "") throw new Error("缺少修改指令");
			var artifacts = (task && task.artifacts) || [];
			var lines = [
				"继续修改已完成的演示文稿。",
				"任务 ID：" + (task && task.id),
			];
			if (artifacts.length > 0) {
				var paths = [];
				for (var i = 0; i < artifacts.length; i++) paths.push("- " + artifacts[i].path);
				lines.push("现有产物：");
				lines = lines.concat(paths);
			}
			lines.push("修改要求：" + text);
			lines.push("只重做与要求相关的部分，不要整份重新生成；完成后重新登记产物并推进任务状态。");
			return lines.join("\n");
		}

		/** 产物丢失后的重新生成指令（结果页「重新生成」按钮）。 */
		function buildRegeneratePrompt(task, artifact) {
			return [
				"演示任务的产物文件已丢失，请重新生成。",
				"任务 ID：" + (task && task.id),
				"丢失产物：" + (artifact && artifact.type) + "（原路径：" + (artifact && artifact.path) + "）",
				"请基于已确认大纲重新生成该产物，并用 ppts_task 的 artifact 动作重新登记新路径。",
			].join("\n");
		}

		/** useWorkspaces 条目 → host 的 TaskWorkspace{id,name,path}（缺失一律空串，不用 null）。 */
		function workspaceRef(item) {
			if (!item) return { id: "", name: "", path: "" };
			return {
				id: String(item.workspaceId || ""),
				name: String(item.title || ""),
				path: String(item.path || ""),
			};
		}

		/**
		 * 视图工厂：返回新建任务视图组件（视图根自持 `sp-view-new-task`）。
		 * options.bridges 是 apply 注入的桥：api（数据面）+ createTask（Task 6 起是
		 * 绑定 ctx 的 createTaskAndStart，单参调用形状与 { task, phase } 返回语义不变）
		 * + uploadMaterial（素材原始流式上传）。
		 */
		/** 引擎模型目录 → 扁平选项（provider::model）；目录不可用返回空数组（选择器隐藏）。 */
		function buildModelOptions(catalog) {
			var groups = catalog && Array.isArray(catalog.groups) ? catalog.groups : [];
			var out = [];
			for (var g = 0; g < groups.length; g += 1) {
				var group = groups[g] || {};
				var provider = typeof group.id === "string" ? group.id : "";
				var providerName = typeof group.name === "string" && group.name ? group.name : provider;
				var models = Array.isArray(group.models) ? group.models : [];
				for (var m = 0; m < models.length; m += 1) {
					var model = models[m] || {};
					var id = typeof model.id === "string" ? model.id : "";
					if (provider === "" || id === "") continue;
					out.push({
						value: provider + "::" + id,
						provider: provider,
						model: id,
						label: providerName + " · " + (typeof model.name === "string" && model.name ? model.name : id),
					});
				}
			}
			return out;
		}

		function modelChoiceValue(choice) {
			return choice && choice.provider && choice.model ? choice.provider + "::" + choice.model : "";
		}

		function makeNewTaskView(t, options) {
			var opts = options || {};
			var bridges = opts.bridges || {};

			function NewTaskView(props) {
				// ── 主题 / 交付形态 ──
				var topicState = React.useState("");
				var topicDraft = topicState[0], setTopicDraft = topicState[1];
				var formatState = React.useState(normalizeFormat(null));
				var formatDraft = formatState[0], setFormatDraft = formatState[1];
				// 用户一旦手动点过形态卡，就不再被 prefs.defaultFormat 回改
				var formatTouched = React.useRef(false);
				// ── 更多选项（默认折叠） ──
				var advancedState = React.useState(false);
				var advanced = advancedState[0], setAdvanced = advancedState[1];
				var audienceState = React.useState("");
				var audience = audienceState[0], setAudience = audienceState[1];
				var scenarioState = React.useState("");
				var scenario = scenarioState[0], setScenario = scenarioState[1];
				var pagesState = React.useState("");
				var pageCountDraft = pagesState[0], setPageCountDraft = pagesState[1];
				var styleState = React.useState("");
				var styleDraft = styleState[0], setStyleDraft = styleState[1];
				var notesState = React.useState("");
				var styleNotesDraft = notesState[0], setStyleNotesDraft = notesState[1];
				// ── 快速模式（内置模板包 2.0）：开 → brief.fastMode = true ──
				var fastModeState = React.useState(false);
				var fastMode = fastModeState[0], setFastMode = fastModeState[1];
				// ── 模板（"" 跟随默认 / "none" 不使用 / 模板对象；Task 4 已接真实选择器）──
				var tplState = React.useState("");
				var templateChoice = tplState[0], setTemplateChoice = tplState[1];
				var tplOpenState = React.useState(false);
				var tplOpen = tplOpenState[0], setTplOpen = tplOpenState[1];
				var tplDataState = React.useState(null);
				var tplData = tplDataState[0], setTplData = tplDataState[1];
				// ── 模型（引擎 modelDirectories 目录；不可用则隐藏选择器）──
				var modelDataState = React.useState(opts.modelCatalogData || null);
				var modelData = modelDataState[0], setModelData = modelDataState[1];
				var modelChoiceState = React.useState(opts.modelChoice || null);
				var modelChoice = modelChoiceState[0], setModelChoice = modelChoiceState[1];
				// ── 素材（Task 5：本地登记 + 待上传队列；真实上传在任务落盘后由 Task 6 编排） ──
				var matState = React.useState([]);
				var materials = matState[0], setMaterials = matState[1];
				var fileRef = React.useRef(null);
				// 素材区的上传通道：优先用 apply 注入的 bridges.uploadMaterial（Task 6 的
				// 编排会用到），未注入时回落到模块级同实现 uploadMaterial —— 素材区到
				// 上传函数的调用路径恒可达。**不在本任务发起上传**：素材上传只登记到
				// 已有任务，任务尚未创建时原始 File 先留在本地待上传队列（materials
				// 条目里的 file 字段），随 createTask 的 materials 一并交给 Task 6 的编排。
				var uploader = (bridges && typeof bridges.uploadMaterial === "function")
					? bridges.uploadMaterial : uploadMaterial;
				// ── 工作区 ──
				var wsState = React.useState("");
				var ws = wsState[0], setWs = wsState[1];
				var useWorkspaces = props && props.useWorkspaces;
				var wsItems = typeof useWorkspaces === "function"
					? useWorkspaces(function (s) { return s.items; }) : null;
				var wsPhase = typeof useWorkspaces === "function"
					? useWorkspaces(function (s) { return s.phase; }) : null;
				// ── 提交态 ──
				var busyState = React.useState(false);
				var busy = busyState[0], setBusy = busyState[1];
				var msgState = React.useState("");
				var msg = msgState[0], setMsg = msgState[1];

				// 模板库 + 生成偏好：形态默认值取 prefs.defaultFormat（ask → PPTX）。
				// 库不可达不阻塞创建（降级为「跟随默认模板」，形态保持 PPTX）。
				var loadTemplates = React.useCallback(function () {
					return api("templates.list").then(function (value) {
						setTplData(value);
						return value;
					}).catch(function () { setTplData(null); });
				}, []);
				React.useEffect(function () { loadTemplates(); }, [loadTemplates]);
				React.useEffect(function () {
					if (typeof bridges.modelCatalog !== "function") return;
					bridges.modelCatalog().then(function (value) { setModelData(value); }).catch(function () { setModelData(null); });
				}, []);
				React.useEffect(function () {
					if (formatTouched.current) return;
					var prefs = tplData && tplData.prefs;
					var next = normalizeFormat(prefs && prefs.defaultFormat);
					if (next !== formatDraft) setFormatDraft(next);
				}, [tplData, formatDraft]);

				var topicText = String(topicDraft || "");
				var topicReady = topicText.trim() !== "";

				// 模板选择器的两组数据源（Task 4）：内置来自 host 的 builtinTemplates，
				// 用户模板来自 templates；库不可达时两组皆空（选择器仍可用「不使用/跟随默认」）。
				var tplBuiltinTemplates = (tplData && tplData.builtinTemplates) || [];
				var tplUserTemplates = (tplData && tplData.templates) || [];

				/** 选中工作区 → TaskWorkspace；跟随当前（""）留空对象，由 Task 6 按会话落点补齐。 */
				var selectedWorkspace = function () {
					if (ws === "") return { id: "", name: "", path: "" };
					var items = wsItems || [];
					for (var i = 0; i < items.length; i += 1) {
						if (items[i].workspaceId === ws) return workspaceRef(items[i]);
					}
					return { id: "", name: "", path: "" };
				};

				var currentBrief = function () {
					return buildBriefFrom({
						topic: topicText,
						format: formatDraft,
						audience: String(audience || "").trim(),
						scenario: String(scenario || "").trim(),
						pageCount: String(pageCountDraft || "").trim(),
						style: String(styleDraft || "").trim(),
						styleNotes: String(styleNotesDraft || "").trim(),
						fastMode: fastMode,
						templateChoice: templateChoice,
					});
				};

				// 「开始制作」：落盘 → 自动启动（Task 6：会话桥 v4 的 setDraft + submit，
				// 用户无需回聊天窗口回车）。
				// phase === "started" 才算真的启动；"waiting-launch" 只落盘，如实告知。
				var onStart = function () {
					var topic = topicText.trim();
					if (topic === "") return;
					var start = bridges && typeof bridges.createTask === "function" ? bridges.createTask : null;
					if (start === null) { setMsg(t("taskCreateFailed")); return; }
					setBusy(true); setMsg("");
					Promise.resolve(start({
						title: topic.slice(0, 40),
						brief: currentBrief(),
						workspace: selectedWorkspace(),
						materials: materials,
						model: modelChoice,
					})).then(function (result) {
						// result: { task, phase: "started" | "waiting-launch", message }
						if (result && result.phase === "started") {
							setMsg(t("taskStarted"));
							if (opts.onCreated) opts.onCreated(result.task);
						} else {
							setMsg(t("taskWaitingLaunch"));
						}
					}).catch(function (error) {
						setMsg(t("taskCreateFailed") + "：" + String((error && error.message) || error));
					}).then(function () { setBusy(false); });
				};

				var onPickFiles = function () {
					try {
						var input = fileRef.current;
						if (input && typeof input.click === "function") input.click();
					} catch (error) { /* 无 DOM（测试）/ 宿主限制：忽略 */ }
				};
				var onFilesChosen = function (event) {
					var files = (event && event.target && event.target.files) || [];
					var added = [];
					for (var i = 0; i < files.length; i += 1) {
						added.push({
							name: String(files[i].name || "material"),
							size: typeof files[i].size === "number" ? files[i].size : 0,
							status: "pending",
							// 本地待上传队列：任务尚未创建，原始 File 随素材条目留存，
							// 由 Task 6 的编排用 uploader（bridges.uploadMaterial / 模块级
							// uploadMaterial）按 taskId 逐个上传，并把 status 推进到
							// ready / failed（materialStatus）。
							file: files[i],
							upload: uploader,
						});
					}
					if (added.length === 0) return;
					setMaterials(function (prev) { return (prev || []).concat(added); });
				};
				var onRemoveMaterial = function (index) {
					setMaterials(function (prev) {
						return (prev || []).filter(function (item, i) { return i !== index; });
					});
				};

				// ── 快速开始：点一条填入主题（保留可编辑） ──
				var quickChips = SP_QUICK_KEYS.map(function (key) {
					return React.createElement("button", {
						key: key,
						type: "button",
						className: "sp-quick-chip",
						title: t(key + "Text"),
						onClick: function () { setTopicDraft(t(key + "Text")); },
					}, t(key + "Label"));
				});

				// ── 交付形态：两张卡片（不是下拉框） ──
				var formatCards = [
					{ value: "pptx", label: t("formatPptxCard"), hint: t("formatPptxHint") },
					{ value: "html", label: t("formatHtmlCard"), hint: t("formatHtmlHint") },
				].map(function (item) {
					var active = formatDraft === item.value;
					return React.createElement("button", {
						key: item.value,
						type: "button",
						className: "sp-format-card" + (active ? " sp-format-card-active" : ""),
						"aria-pressed": active,
						onClick: function () {
							formatTouched.current = true;
							setFormatDraft(item.value);
						},
					},
						React.createElement("span", { className: "sp-fmt-title" }, item.label),
						React.createElement("span", { className: "sp-fmt-hint" }, item.hint),
					);
				});

				// ── 模板：Task 4 起是真实选择器（入口按钮 + 打开态渲染；Task 3 的占位已移除） ──
				var tplLabel = templateChoice === "none"
					? t("templateNone")
					: (templateChoice && templateChoice.name ? templateChoice.name : t("tplFollow"));
				// 用户模板的默认标记按库的 defaultTemplate 现算（宿主 templates.list 的 defaultTemplate 是 id）
				var tplDefaultId = (tplData && tplData.defaultTemplate) || null;
				var tplUserItems = tplUserTemplates.map(function (item) {
					return Object.assign({}, item, { isDefault: tplDefaultId !== null && item.id === tplDefaultId });
				});
				var onPickTemplate = function (choice) {
					setTemplateChoice(choice);
					setTplOpen(false);
				};
				var tplRow = React.createElement("div", { className: "sp-field" },
					React.createElement("label", null, t("templateLabel")),
					React.createElement("button", {
						type: "button",
						className: "sp-tpl-open",
						title: t("tplChoose"),
						"aria-expanded": tplOpen,
						onClick: function () {
							// 打开即重取模板库（真机回归修复 2026-09-25）：tplData 只在
							// 视图挂载时取一次，设置页（portal 覆盖层）上传/改默认后面板
							// 不重挂 → 选择器拿旧快照，「我的模板」看不到新上传的模板。
							// 打开时刷新，数据到达即重渲染列表；收起不重取（下次打开会刷）。
							if (!tplOpen) loadTemplates();
							setTplOpen(!tplOpen);
						},
					}, tplLabel),
				);
				var tplPicker = tplOpen
					? React.createElement(makeTemplatePicker(t, {
						builtin: tplBuiltinTemplates,
						user: tplUserItems,
						userPacks: (tplData && tplData.userPacks) || [],
						onPick: onPickTemplate,
						onClose: function () { setTplOpen(false); },
					}), null)
					: null;

				// ── 更多选项：默认折叠，展开才出现字段与明细 ──
				var textField = function (label, value, onChange, placeholder) {
					return React.createElement("div", { className: "sp-field" },
						React.createElement("label", null, label),
						React.createElement("input", {
							className: "sp-input", type: "text", value: value, placeholder: placeholder,
							onChange: function (event) { onChange(event.target.value); },
						}),
					);
				};
				var extraLine = function (key, value) {
					return React.createElement("div", { className: "sp-config-summary-line", key: key },
						key + "：" + (String(value || "").trim() || t("none")));
				};
				var advancedBody = null;
				if (advanced) {
					var wsRef = selectedWorkspace();
					advancedBody = React.createElement("div", { className: "sp-advanced-body" },
						React.createElement("div", { className: "sp-grid" },
							textField(t("audienceLabel"), audience, setAudience, t("audiencePlaceholder")),
							textField(t("scenarioLabel"), scenario, setScenario, t("scenarioPlaceholder")),
							textField(t("pageCountLabel"), pageCountDraft, setPageCountDraft, t("pageCountPlaceholder")),
							textField(t("styleLabel"), styleDraft, setStyleDraft, t("stylePlaceholder")),
						),
						React.createElement("div", { className: "sp-field" },
							React.createElement("label", null, t("styleNotes")),
							React.createElement("textarea", {
								className: "sp-textarea", rows: 2, placeholder: t("styleNotesPlaceholder"),
								value: styleNotesDraft,
								onChange: function (event) { setStyleNotesDraft(event.target.value); },
							}),
						),
						// 展开明细：逐项回显将要提交的内容（只读）
						React.createElement("div", { className: "sp-config-summary-extra" },
							extraLine(t("audienceLabel"), audience),
							extraLine(t("scenarioLabel"), scenario),
							extraLine(t("pageCountLabel"), pageCountDraft),
							extraLine(t("styleLabel"), styleDraft),
							extraLine(t("styleNotes"), styleNotesDraft),
							extraLine(t("wsLabel"), ws === "" ? t("wsFollow") : (wsRef.name || wsRef.path)),
							extraLine(t("materialList"), String(materials.length)),
						),
					);
				}
				var advancedToggle = React.createElement("button", {
					type: "button",
					className: "sp-advanced-toggle",
					"aria-expanded": advanced,
					onClick: function () { setAdvanced(!advanced); },
				}, t("advancedOptions") + (advanced ? " ▾" : " ▸"));

				// ── 配置摘要：主题 / 形态 / 模板 / 素材数 / 预计页数（一行五项） ──
				var summaryItems = [
					t("topicLabel") + "：" + (topicReady ? topicText.trim().slice(0, 24) : t("topicRequired")),
					t("formatLabel") + "：" + (formatDraft === "html" ? t("formatHtmlCard") : t("formatPptxCard")),
					t("templateLabel") + "：" + tplLabel,
					t("materialList") + "：" + String(materials.length),
					t("pageCountLabel") + "：" + (String(pageCountDraft || "").trim() || t("none")),
				];
				var summary = React.createElement("div", { className: "sp-config-summary" },
					React.createElement("span", { className: "sp-summary-title" }, t("configSummary")),
					summaryItems.map(function (text, index) {
						return React.createElement("span", {
							key: "summary-" + index, className: "sp-summary-item",
						}, text);
					}),
				);

				// ── 工作区（宿主未注入 useWorkspaces 时整块不渲染，软探测） ──
				var wsField = null;
				if (wsItems !== null) {
					wsField = React.createElement("div", { className: "sp-field" },
						React.createElement("label", null, t("wsLabel")),
						wsPhase !== "ready"
							? React.createElement("span", { className: "sp-state" }, t("wsLoading"))
							: (wsItems.length === 0
								? React.createElement("span", { className: "sp-state" }, t("wsEmpty"))
								: React.createElement("select", {
									className: "sp-select", value: ws,
									onChange: function (event) { setWs(event.target.value); },
								},
									React.createElement("option", { value: "" }, t("wsFollow")),
									wsItems.map(function (item) {
										return React.createElement("option", {
											key: item.workspaceId, value: item.workspaceId,
										}, item.title + " — " + item.path);
									}))),
					);
				}

				// ── 素材：入口 + 隐藏多选文件输入 + 列表（Task 5 接真实上传） ──
				var materialItems = materials.map(function (item, index) {
					return React.createElement("li", {
						key: item.name + "-" + index, className: "sp-material-item",
					},
						React.createElement("span", { className: "sp-material-name" }, item.name),
						React.createElement("span", { className: "sp-material-meta" },
							formatSize(item.size) + " · " + item.status),
						React.createElement("button", {
							type: "button", className: "sp-btn sp-material-remove",
							onClick: function () { onRemoveMaterial(index); },
						}, t("materialRemove")),
					);
				});
				var materialsBlock = React.createElement("div", { className: "sp-field" },
					React.createElement("div", { className: "sp-row" },
						React.createElement("label", null, t("materialList")),
						React.createElement("button", {
							type: "button", className: "sp-btn sp-material-add",
							onClick: onPickFiles,
						}, t("materialAdd")),
					),
					React.createElement("input", {
						ref: fileRef, className: "sp-material-input", type: "file", multiple: true,
						style: { display: "none" }, onChange: onFilesChosen,
					}),
					React.createElement("ul", { className: "sp-material-list" }, materialItems),
					materials.length === 0
						? React.createElement("p", { className: "sp-hint" }, t("materialEmpty"))
						: null,
				);

				var modelOptions = buildModelOptions(modelData);
				var modelValue = modelChoiceValue(modelChoice);
				var modelField = modelOptions.length > 0
					? React.createElement("div", { className: "sp-field" },
						React.createElement("label", null, t("modelLabel")),
						React.createElement("select", {
							className: "sp-select sp-model-select", value: modelValue,
							onChange: function (event) {
								var value = String((event && event.target && event.target.value) || "");
								var found = null;
								for (var i = 0; i < modelOptions.length; i += 1) {
									if (modelOptions[i].value === value) { found = modelOptions[i]; break; }
								}
								setModelChoice(found === null ? null : { provider: found.provider, model: found.model, label: found.label });
							},
						},
							React.createElement("option", { value: "" }, t("modelDefault")),
							modelOptions.map(function (option) {
								return React.createElement("option", { key: option.value, value: option.value }, option.label);
							}),
						),
					)
					: null;
				var startButton = React.createElement("button", {
					type: "button",
					className: "sp-btn sp-btn-primary sp-start",
					disabled: !topicReady || busy,
					onClick: onStart,
				}, t("startTask"));

				return React.createElement("div", { className: "sp-view-new-task sp-create" },
					React.createElement("div", { className: "sp-create-main" },
						React.createElement("div", { className: "sp-field" },
							React.createElement("label", null, t("topicLabel")),
							React.createElement("textarea", {
								className: "sp-textarea sp-topic-input", rows: 4,
								placeholder: t("topicPlaceholder"), value: topicDraft,
								onChange: function (event) { setTopicDraft(event.target.value); },
							}),
						),
						React.createElement("div", { className: "sp-quick-row" }, quickChips),
						React.createElement("div", { className: "sp-formats" }, formatCards),
						React.createElement("button", {
							type: "button",
							className: "sp-fast-mode" + (fastMode ? " sp-fast-mode-active" : ""),
							"aria-pressed": fastMode,
							onClick: function () { setFastMode(!fastMode); },
						},
							React.createElement("span", { className: "sp-fmt-title" }, t("fastModeLabel")),
							React.createElement("span", { className: "sp-fmt-hint" }, t("fastModeHint")),
						),
						React.createElement("div", { className: "sp-create-grid" }, wsField, tplRow, modelField),
						tplPicker,
						advancedToggle,
						advancedBody,
						materialsBlock,
					),
					React.createElement("aside", { className: "sp-create-side" },
						React.createElement("div", { className: "sp-create-card" },
							summary,
							modelChoice
								? React.createElement("p", { className: "sp-create-model" }, t("modelLabel") + "：" + String(modelChoice.label || (modelChoice.provider + " · " + modelChoice.model)))
								: null,
							startButton,
							msg ? React.createElement("p", { className: "sp-state" }, msg) : null,
						),
					),
				);
			}
			return NewTaskView;
		}

		/* ── 最近任务视图（Task 7）：按状态分组、待处理优先 ─────────────
		 * 视图根类名由视图**自持**（不读壳层下发的 props.className）：壳层只按
		 * view 分发，单独渲染该工厂时类名同样成立。
		 *
		 * 分组取 statusGroupOf 的四档，容器类名固定为 sp-group-attention /
		 * sp-group-active / sp-group-failed / sp-group-done，**空分组不渲染**
		 * （没有任务时只剩空态引导，不出现空壳分组）。未归类状态
		 * （cancelled / 未知）并入 active 容器：条目不丢，且状态徽标
		 * sp-task-status 仍显示真实状态，用户不会被分组误判。
		 * 组内按 updatedAt 倒序（最近更新在前）；条目「打开任务」
		 * （sp-task-open）调 onOpen(task)——默认实现返回 viewForStatus(status)
		 * 作为恢复落点判定，Plan 2b 把它接到视图状态机的 outline / progress /
		 * result 三个落点（本任务不新增这三个视图）。
		 */

		/** 最近任务分组表：数组顺序即渲染顺序（待处理优先）。 */
		var SP_RECENT_GROUPS = [
			{ key: "attention", className: "sp-group-attention", label: "groupAttention" },
			{ key: "active", className: "sp-group-active", label: "groupActive" },
			{ key: "failed", className: "sp-group-failed", label: "groupFailed" },
			{ key: "done", className: "sp-group-done", label: "groupDone" },
		];

		/** 任务状态 → 徽标文案键（未知状态回落成状态原文，不渲染空白徽标）。 */
		var SP_TASK_STATUS_KEYS = {
			"creating": "taskStatusCreating",
			"waiting-launch": "taskStatusWaitingLaunch",
			"analyzing": "taskStatusAnalyzing",
			"waiting-outline": "taskStatusWaitingOutline",
			"needs-input": "taskStatusNeedsInput",
			"building": "taskStatusBuilding",
			"reviewing": "taskStatusReviewing",
			"completed": "taskStatusCompleted",
			"failed": "taskStatusFailed",
			"cancelled": "taskStatusCancelled",
		};

		/* ── 大纲页操作纯函数（Plan 2b Task 3a；冒烟直接断言，视图只做 setState 接线）── */

		function clonePages(pages) {
			var source = Array.isArray(pages) ? pages : [];
			return source.map(function (page) {
				return {
					id: String((page && page.id) || ""),
					title: String((page && page.title) || ""),
					purpose: page && page.purpose !== undefined ? String(page.purpose) : "",
					bullets: Array.isArray(page && page.bullets) ? page.bullets.map(function (item) { return String(item); }) : [],
					pageType: page && page.pageType !== undefined ? String(page.pageType) : "",
				};
			});
		}

		function uniquePageId(pages) {
			var used = {};
			for (var i = 0; i < pages.length; i++) used[pages[i].id] = true;
			var n = pages.length + 1;
			while (used["p" + n]) n += 1;
			return "p" + n;
		}

		function movePage(pages, index, delta) {
			var target = index + delta;
			if (index < 0 || index >= pages.length || target < 0 || target >= pages.length) return pages;
			var next = pages.slice();
			var tmp = next[index];
			next[index] = next[target];
			next[target] = tmp;
			return next;
		}

		function copyPage(pages, index) {
			var source = pages[index];
			if (!source) return pages;
			var next = pages.slice();
			next.splice(index + 1, 0, Object.assign({}, clonePages([source])[0], { id: uniquePageId(pages) }));
			return next;
		}

		function addPage(pages, title) {
			return pages.concat([{ id: uniquePageId(pages), title: String(title || ""), purpose: "", bullets: [], pageType: "" }]);
		}

		function removePage(pages, index) {
			if (index < 0 || index >= pages.length) return pages;
			return pages.slice(0, index).concat(pages.slice(index + 1));
		}

		/** 要点文本 → 数组：丢弃空行（空行不是合法要点），内容不 trim 尾随空格原样保留。 */
		function parseBullets(text) {
			return String(text || "").split("\n").filter(function (line) { return line.trim() !== ""; });
		}

		/** 归一化单页（undefined purpose/pageType 与空串等价），供 dirty 比较。 */
		function normalizePage(page) {
			return {
				id: String((page && page.id) || ""),
				title: String((page && page.title) || "").replace(/^\s+|\s+$/g, ""),
				purpose: page && page.purpose !== undefined ? String(page.purpose).replace(/^\s+|\s+$/g, "") : "",
				bullets: (Array.isArray(page && page.bullets) ? page.bullets : []).map(function (item) { return String(item); })
					.filter(function (line) { return line.replace(/^\s+|\s+$/g, "") !== ""; }).join("\n"),
				pageType: page && page.pageType !== undefined ? String(page.pageType).replace(/^\s+|\s+$/g, "") : "",
			};
		}

		/** 本地页数组 vs 已保存页数组是否发生了有效修改（dirty 判定）。 */
		function outlineDiffers(localPages, savedPages) {
			var norm = function (list) { return clonePages(list).map(normalizePage); };
			return JSON.stringify(norm(localPages)) !== JSON.stringify(norm(savedPages));
		}

		/**
		 * 大纲确认视图（Plan 2b Task 3）：任务面板的核心控制点——大纲必须经用户
		 * 确认才会继续生成。直接编辑与自然语言修改都只改「未确认」的本地副本，
		 * 真正落盘经 tasks.outline（新版本），确认经 tasks.confirmOutline（版本
		 * 匹配校验），确认成功后投递继续指令（会话桥）；版本不匹配（Agent 抢先
		 * 提交了新版本）则重取记录、载入新版本并提示再次确认，**不自动确认**。
		 * 类名契约（冒烟断言按此遍历）：
		 * sp-view-outline > sp-outline-head(sp-back/sp-task-title/sp-task-status)
		 * + sp-outline-hint + sp-outline-pages > sp-outline-page(sp-page-index /
		 * sp-page-title / sp-page-purpose / sp-page-bullets / sp-page-type +
		 * sp-page-ops: sp-page-up|sp-page-down|sp-page-copy|sp-page-delete)
		 * + sp-outline-add + sp-outline-dirty-banner(sp-outline-save)
		 * + sp-outline-revise-text + sp-outline-revise + sp-revise-dirty-confirm
		 * > sp-discard-confirm(sp-revise-save / sp-revise-discard)
		 * + sp-outline-confirm + sp-msg-ok / sp-msg-err + sp-outline-resync
		 * + sp-outline-empty（无大纲兜底）。
		 * stub-React 约束：dirty 在渲染期由 outlineDiffers 直算（不落 state）；
		 * 点击后才出现的错误/提示/确认行一律**常驻渲染、按状态切换 display**
		 * ——否则冒烟在首渲染树里观察不到（真实 React 行为不变）。修改区因
		 * sp-outline-revise 的容器与按钮同名，不建同名容器包裹（否则精确类名
		 * 断言会先命中容器拿不到 onClick），textarea 与按钮并列挂在视图根下。
		 * 优先级契约（实现后审查修正）：task/onUpdated/onBack 支持经组件 **props**
		 * 传入且优先于工厂 options（宿主轮询 re-render 传 live props；冒烟与独立
		 * 渲染以工厂 options 传参——props 未传即 `undefined` 时回落 opts）。
		 * api/sendToSession 保持工厂级（壳层传稳定引用）。组件类型由壳层
		 * ensureDetailView 按 (sub|taskId) 缓存，保证 re-render 不 remount。
		 * options/props: { task, api, sendToSession, onUpdated, onBack,
		 *   initialPages?(仅测试), reviseText?(仅测试) }
		 */
		function makeOutlineReviewView(t, options) {
			var opts = options || {};
			var apiFn = typeof opts.api === "function" ? opts.api : api;
			var send = typeof opts.sendToSession === "function" ? opts.sendToSession : null;
			var PAGE_TYPE_KEYS = ["pageTypeTitle", "pageTypeSummary", "pageTypeKpi", "pageTypeTrend",
				"pageTypeCompare", "pageTypeTimeline", "pageTypeFlow", "pageTypeCase", "pageTypePlan", "pageTypeEnd"];

			function OutlineReview(props) {
				// props 优先、opts 兜底：live task 与回调每渲染从 props 读（宿主
				// 轮询只换 props 不换组件类型）；savedPages 是 task 的派生值——
				// dirty 基线随宿主记录前移，不再 useRef 手管。
				var p = props || {};
				var task = (p.task !== undefined) ? p.task : opts.task || null;
				var updatedCb = (p.onUpdated !== undefined) ? p.onUpdated : opts.onUpdated;
				var backCb = (p.onBack !== undefined) ? p.onBack : opts.onBack;
				var onUpdated = typeof updatedCb === "function" ? updatedCb : function () {};
				var onBack = typeof backCb === "function" ? backCb : function () {};
				var savedPages = task && task.outline && Array.isArray(task.outline.pages) ? task.outline.pages : [];
				var pagesState = React.useState(typeof opts.initialPages === "function" ? opts.initialPages() : (opts.initialPages ? clonePages(opts.initialPages) : clonePages(savedPages)));
				var pages = pagesState[0], setPages = pagesState[1];
				var busyState = React.useState("");
				var busy = busyState[0], setBusy = busyState[1];
				var errorState = React.useState("");
				var error = errorState[0], setError = errorState[1];
				var reviseState = React.useState(typeof opts.reviseText === "string" ? opts.reviseText : "");
				var reviseText = reviseState[0], setReviseText = reviseState[1];
				var discardState = React.useState(""); // "" | "back" | "revise"：未保存确认行的模式
				var discard = discardState[0], setDiscard = discardState[1];
				var resyncState = React.useState(false); // 「已有新版本，已重新载入」独立态
				var resync = resyncState[0], setResync = resyncState[1];
				var noticeState = React.useState(""); // 保存成功等非错误提示
				var notice = noticeState[0], setNotice = noticeState[1];
				// dirty 的真实来源：渲染期直接对比 pages 与「已保存基线」savedPages。
				// 基线即当前渲染 task 的 outline.pages（props 优先）——保存/重取成功
				// 经 onUpdated(record) 让宿主换 active，下一渲染 savedPages 即新版本。

				function dirtyNow() { return outlineDiffers(pages, savedPages); }
				function applyPages(next) { setPages(next); /* dirty 由下一渲染重算 */ }
				function editPage(index, patch) {
					setPages(pages.map(function (page, i) { return i === index ? Object.assign({}, page, patch) : page; }));
				}
				function wsId() { return task && task.workspace && task.workspace.id; }
				function statusText(status) {
					var raw = String(status || "");
					return SP_TASK_STATUS_KEYS[raw] ? t(SP_TASK_STATUS_KEYS[raw]) : raw;
				}

				function saveOutlineEdits() {
					return apiFn("tasks.outline", { id: task.id, pages: pages });
				}
				function saveOnly() {
					setBusy("save"); setError(""); setNotice("");
					return saveOutlineEdits().then(function (saved) {
						setBusy(""); setNotice(t("saved"));
						// dirty 基线前移交给宿主：saved（tasks.outline 返回记录，含新
						// outlineVersion/归一化 outline）→ setActive → props 更新。
						onUpdated(saved);
					}).catch(function (error) {
						setBusy(""); setError(String((error && error.message) || error));
					});
				}

				function confirmOutlineEdits() {
					setBusy("confirm"); setError(""); setNotice(""); setResync(false); setDiscard("");
					var prepare = dirtyNow() ? saveOutlineEdits() : Promise.resolve(task);
					return prepare.then(function (current) {
						return apiFn("tasks.confirmOutline", { id: task.id, version: (current && current.outlineVersion) || 0 });
					}).then(function (confirmed) {
						var delivery = send ? Promise.resolve(send(buildContinuePrompt(confirmed), wsId())) : Promise.resolve("none");
						return Promise.resolve(delivery).then(function (phase) {
							if (phase === "submitted") { onUpdated(confirmed); return; }
							setBusy("");
							setError(t(phase === "copied" ? "outlineCopiedHint" : "outlineSendFailed"));
						});
					}).catch(function (error) {
						setBusy("");
						var message = String((error && error.message) || error);
						if (message.indexOf("版本不匹配") !== -1) {
							// Agent 可能已提交新版本：重取记录、载入新版本、回确认态（不自动确认）
							apiFn("tasks.get", { id: task.id }).then(function (next) {
								if (next && next.outline && Array.isArray(next.outline.pages)) {
									setPages(clonePages(next.outline.pages));
									setResync(true);
									// 基线前移经宿主：onUpdated(next) 换 active → props
									// task 更新，savedPages 即新版本（本地编辑副本已被
									// setPages 载入 Agent 版本，dirty 归零）。
									onUpdated(next);
								}
							}).catch(function () {});
							return;
						}
						setError(message);
					});
				}

				function reviseOutline() {
					if (String(reviseText).replace(/^\s+|\s+$/g, "") === "") { setError(t("outlineReviseEmpty")); return; }
					if (dirtyNow()) { setDiscard("revise"); return; }
					return deliverRevise(false);
				}
				/** saveFirst=true：保存并修改；false：先丢弃本地改动再让 Agent 修改。 */
				function deliverRevise(saveFirst) {
					setBusy("revise"); setError(""); setNotice(""); setDiscard(""); setResync(false);
					var prepared = saveFirst ? saveOutlineEdits() : Promise.resolve(null);
					return Promise.resolve(prepared).then(function () {
						if (!saveFirst) { setPages(clonePages(savedPages)); }
						var delivery = send ? Promise.resolve(send(buildOutlineRevisePrompt(task, reviseText), wsId())) : Promise.resolve("none");
						return Promise.resolve(delivery).then(function (phase) {
							if (phase !== "submitted") { setBusy(""); setError(t(phase === "copied" ? "outlineCopiedHint" : "outlineSendFailed")); return; }
							return apiFn("tasks.update", { id: task.id, patch: { status: "analyzing" } }).then(function (next) {
								onUpdated(next);
							});
						});
					}).catch(function (error) { setBusy(""); setError(String((error && error.message) || error)); });
				}
				function discardAndRevise() {
					setPages(clonePages(savedPages)); // 「丢弃修改」：回到已保存基线
					return deliverRevise(false);
				}
				function requestBack() {
					if (dirtyNow()) { setDiscard("back"); return; }
					onBack();
				}

				function pageCard(page, index) {
					var num = ("0" + (index + 1)).slice(-2);
					function textInput(cls, field) {
						return React.createElement("input", {
							className: cls, type: "text", value: page[field], disabled: busy !== "",
							onChange: function (e) {
								var patch = {};
								patch[field] = String((e && e.target && e.target.value) || "");
								editPage(index, patch);
							},
						});
					}
					return React.createElement("div", { className: "sp-outline-page", key: String(page.id || "page-" + index) },
						React.createElement("span", { className: "sp-page-index" }, String(t("outlinePageNoFmt")).replace("{n}", num)),
						textInput("sp-page-title", "title"),
						textInput("sp-page-purpose", "purpose"),
						React.createElement("textarea", {
							className: "sp-page-bullets", rows: 3, disabled: busy !== "",
							value: (page.bullets || []).join("\n"),
							onChange: function (e) { editPage(index, { bullets: parseBullets((e && e.target && e.target.value) || "") }); },
						}),
						React.createElement("select", {
							className: "sp-page-type", value: page.pageType, disabled: busy !== "",
							onChange: function (e) { editPage(index, { pageType: String((e && e.target && e.target.value) || "") }); },
						}, PAGE_TYPE_KEYS.map(function (key) {
							return React.createElement("option", { key: key, value: t(key) }, t(key));
						})),
						React.createElement("div", { className: "sp-page-ops" },
							React.createElement("button", { type: "button", className: "sp-page-up", disabled: index === 0 || busy !== "", onClick: function () { applyPages(movePage(pages, index, -1)); } }, "↑"),
							React.createElement("button", { type: "button", className: "sp-page-down", disabled: index >= pages.length - 1 || busy !== "", onClick: function () { applyPages(movePage(pages, index, 1)); } }, "↓"),
							React.createElement("button", { type: "button", className: "sp-page-copy", disabled: busy !== "", onClick: function () { applyPages(copyPage(pages, index)); } }, "⧉"),
							React.createElement("button", { type: "button", className: "sp-page-delete", disabled: busy !== "" || pages.length === 1, onClick: function () { applyPages(removePage(pages, index)); } }, t("delete")),
						),
					);
				}

				var head = React.createElement("div", { className: "sp-outline-head" },
					React.createElement("button", { type: "button", className: "sp-back", onClick: function () { requestBack(); } }, t("backToRecent")),
					React.createElement("span", { className: "sp-task-title" }, String((task && task.title) || "")),
					React.createElement("span", { className: "sp-task-status" }, statusText(task && task.status)),
				);
				// 兜底空态：无大纲记录（Agent 还没提交）——不渲染编辑面与确认按钮
				if (savedPages.length === 0) {
					return React.createElement("div", { className: "sp-view-outline" }, head,
						React.createElement("div", { className: "sp-outline-empty" }, t("outlineEmpty")));
				}
				var dirty = dirtyNow();
				return React.createElement("div", { className: "sp-view-outline" },
					head,
					React.createElement("div", { className: "sp-outline-hint" }, String(t("outlineHint")).replace("{n}", String(pages.length))),
					React.createElement("div", { className: "sp-outline-pages" }, pages.map(pageCard)),
					React.createElement("button", { type: "button", className: "sp-outline-add", disabled: busy !== "", onClick: function () { applyPages(addPage(pages, t("pageNew"))); } }, t("outlineAdd")),
					dirty ? React.createElement("div", { className: "sp-outline-dirty-banner" },
						React.createElement("span", null, t("outlineDirty")),
						React.createElement("button", {
							type: "button", className: "sp-outline-save", disabled: busy !== "",
							onClick: function () { return saveOnly(); },
						}, busy === "save" ? t("outlineSaving") : t("outlineSave")),
					) : null,
					React.createElement("textarea", {
						className: "sp-outline-revise-text", rows: 2, disabled: busy !== "",
						placeholder: t("outlineRevise"), value: reviseText,
						onChange: function (e) { setReviseText(String((e && e.target && e.target.value) || "")); },
					}),
					React.createElement("button", {
						type: "button", className: "sp-outline-revise", disabled: busy !== "",
						onClick: function () { return reviseOutline(); },
					}, busy === "revise" ? t("outlineSaving") : t("outlineRevise")),
					React.createElement("div", { className: "sp-revise-dirty-confirm", style: { display: discard === "" ? "none" : "flex" } },
						React.createElement("div", { className: "sp-discard-confirm" },
							discard === "back"
								? [
									React.createElement("span", { key: "hint" }, t("outlineBackDirty")),
									React.createElement("button", { key: "go", type: "button", className: "sp-btn", disabled: busy !== "", onClick: function () { onBack(); } }, t("outlineStillBack")),
									React.createElement("button", { key: "stay", type: "button", className: "sp-btn", disabled: busy !== "", onClick: function () { setDiscard(""); } }, t("outlineStayEditing")),
								]
								: [
									React.createElement("span", { key: "hint" }, t("outlineReviseDirty")),
									React.createElement("button", { key: "save", type: "button", className: "sp-revise-save", disabled: busy !== "", onClick: function () { return deliverRevise(true); } }, t("outlineSaveAndRevise")),
									React.createElement("button", { key: "discard", type: "button", className: "sp-revise-discard", disabled: busy !== "", onClick: function () { return discardAndRevise(); } }, t("outlineDiscard")),
								],
						),
					),
					React.createElement("button", {
						type: "button", className: "sp-outline-confirm", disabled: busy !== "" || pages.length === 0,
						onClick: function () { return confirmOutlineEdits(); },
					}, busy === "confirm" ? t("outlineSaving") : t("outlineConfirm")),
					React.createElement("div", { className: "sp-msg-ok", style: { display: notice ? "block" : "none" } }, notice),
					React.createElement("div", { className: "sp-outline-resync", style: { display: resync ? "block" : "none" } }, t("outlineResync")),
					React.createElement("div", { className: "sp-msg-err", style: { display: error ? "block" : "none" } }, error),
				);
			}
			return OutlineReview;
		}

		/* ── 生成进度视图纯函数（Plan 2b Task 4；冒烟直接断言）── */

		/** 最近一条指定 kind 的事件（无 → null）。fail 原因 / needs-input 问题都用它。
		 *  events 按 host 追加序（旧→新）排列，从尾向前扫。 */
		function lastEventOfKind(task, kind) {
			var events = (task && task.events) || [];
			for (var i = events.length - 1; i >= 0; i--) {
				if (events[i] && events[i].kind === kind) return events[i];
			}
			return null;
		}

		/** 固定六阶段 → 步进列表（agent 汇报的 index/total 线性映射到六步）。 */
		var SP_STAGES = ["stageReceive", "stageAnalyze", "stageOutline", "stageBuild", "stagePackage", "stageReview"];

		function progressSteps(stage) {
			// 计划骨架此处写 active = SP_STAGES.length——与断言判定式（全 pending）及
			// 骨架注释「无汇报：全部 pending（尾步不算进行中）」矛盾，按语义取 0。
			var active = 0; // 无汇报：全部 pending
			var index = stage && Number(stage.index), total = stage && Number(stage.total);
			if (index > 0 && total > 0) {
				active = Math.min(SP_STAGES.length, Math.max(1, Math.ceil((index / total) * SP_STAGES.length)));
			}
			return SP_STAGES.map(function (key, i) {
				return { key: key, state: i + 1 < active ? "done" : i + 1 === active ? "active" : "pending" };
			});
		}

		/** agent 上报的阶段键（analyzing/planning/building/reviewing）→ 六阶段标签键。 */
		var SP_STAGE_KEY_LABELS = {
			analyzing: "stageAnalyze", planning: "stageAnalyze",
			building: "stageBuild", reviewing: "stageReview",
		};

		/**
		 * 生成进度视图（Plan 2b Task 4）：六阶段时间线 + 阶段详情 + 事件流，
		 * 四个状态变体按 task.status 条件渲染——启动恢复区（waiting-launch）/
		 * 补充信息区（needs-input）/ 错误恢复区（failed）/ 只读终态（cancelled）；
		 * D1 把 creating/waiting-launch/analyzing/building/reviewing/needs-input/
		 * failed/cancelled 全部落在这里。D2 硬约束：取消 = tasks.update
		 * status:'cancelled'（仅活跃态渲染按钮），**不做 paused**。
		 * 重试启动 = 重投完整 Brief（buildTaskPrompt），submitted 后推 analyzing；
		 * 发送补充 = buildNeedsInputPrompt（问题取最后一条 needs-input 事件），
		 * submitted 后回 building；重试当前阶段 = buildContinuePrompt，**不自动
		 * 改状态**（Agent 自己经 ppts_task 推进）。打开会话走壳层注入的
		 * openSession（Task 6 接桥；本任务冒烟传 stub）。
		 * 类名契约（冒烟按 token 精确匹配，不与 sp-btn 复合拼接；sp-event 行内
		 * 时间/文本不再设类名，避免子串误计）：
		 * sp-view-progress > sp-progress-head(sp-back/sp-task-title/sp-task-status)
		 * + sp-progress-line + sp-steps > sp-step(sp-step-done|sp-step-active|
		 * sp-step-pending)×6 + sp-progress-detail + sp-progress-events > sp-event
		 * + sp-launch-recovery(sp-launch-retry/sp-launch-cancel) + sp-needs-input
		 * (sp-input-answer/sp-needs-input-send) + sp-error-recovery(sp-fail-retry/
		 * sp-fail-back-outline) + sp-cancel + sp-open-session + sp-terminal-note
		 * + sp-msg-ok / sp-msg-err。
		 * stub-React 约束：点击后出现的提示/错误行常驻渲染、display 切换；
		 * answerText 仅测试注入初值（真实 React 受控输入）。
		 * 优先级契约（实现后审查修正）：task 与 onUpdated/onBack/onBackToOutline/
		 * openSession 支持经组件 **props** 传入且优先于工厂 options（宿主每渲染传
		 * live props；props 值为 `undefined` 视为未传 → 回落 opts/默认 noop）；
		 * api/sendToSession 保持工厂级（壳层传稳定引用）。组件类型由壳层
		 * ensureDetailView 缓存，轮询 re-render 不 remount。
		 * options/props: { task, api, sendToSession, onUpdated, onBack,
		 *   onBackToOutline, openSession, answerText?(仅测试) }
		 */
		function makeProgressView(t, options) {
			var opts = options || {};
			var apiFn = typeof opts.api === "function" ? opts.api : api;
			var send = typeof opts.sendToSession === "function" ? opts.sendToSession : null;
			var savedAnswer = typeof opts.answerText === "string" ? opts.answerText : "";

			function Progress(props) {
				// props 优先、opts 兜底（同大纲视图）：状态变体按**本次渲染的 task**
				// 判定——轮询把 building→reviewing→…推到哪里，视图就渲染哪里。
				var p = props || {};
				var task = (p.task !== undefined) ? p.task : opts.task || null;
				var updatedCb = (p.onUpdated !== undefined) ? p.onUpdated : opts.onUpdated;
				var backCb = (p.onBack !== undefined) ? p.onBack : opts.onBack;
				var backOutlineCb = (p.onBackToOutline !== undefined) ? p.onBackToOutline : opts.onBackToOutline;
				var openSessionCb = (p.openSession !== undefined) ? p.openSession : opts.openSession;
				var onUpdated = typeof updatedCb === "function" ? updatedCb : function () {};
				var onBack = typeof backCb === "function" ? backCb : function () {};
				var onBackToOutline = typeof backOutlineCb === "function" ? backOutlineCb : function () {};
				var openSession = typeof openSessionCb === "function" ? openSessionCb : function () {};
				var status = String((task && task.status) || "");
				// D2：取消按钮仅活跃态在场（creating/waiting-launch 也在进度视图落点内）
				var cancelable = status === "creating" || status === "waiting-launch" || status === "analyzing"
					|| status === "building" || status === "reviewing";
				var failEvent = status === "failed" ? lastEventOfKind(task, "fail") : null;
				var questionEvent = status === "needs-input" ? lastEventOfKind(task, "needs-input") : null;
				var answerState = React.useState(savedAnswer);
				var answer = answerState[0], setAnswer = answerState[1];
				var busyState = React.useState("");
				var busy = busyState[0], setBusy = busyState[1];
				var errorState = React.useState("");
				var error = errorState[0], setError = errorState[1];
				var noticeState = React.useState("");
				var notice = noticeState[0], setNotice = noticeState[1];

				function wsId() { return task && task.workspace && task.workspace.id; }
				function statusText(s) {
					var raw = String(s || "");
					return SP_TASK_STATUS_KEYS[raw] ? t(SP_TASK_STATUS_KEYS[raw]) : raw;
				}
				function deliveryText(text) {
					return Promise.resolve(send ? send(text, wsId()) : "none");
				}
				function deliveryError(phase) {
					return t(phase === "copied" ? "outlineCopiedHint" : "outlineSendFailed");
				}
				function failLike(errorValue) {
					setBusy("");
					setError(String((errorValue && errorValue.message) || errorValue));
				}

				/** 重试启动：重投完整 Brief → submitted 才推 analyzing（copied/none 停留待重试）。 */
				function retryLaunch() {
					if (!task) return Promise.resolve();
					setBusy("launch"); setError(""); setNotice("");
					return deliveryText(buildTaskPrompt(task)).then(function (phase) {
						if (phase !== "submitted") { setBusy(""); setError(deliveryError(phase)); return; }
						return apiFn("tasks.update", { id: task.id, patch: { status: "analyzing" } }).then(function (next) {
							setBusy(""); onUpdated(next);
						});
					}).catch(failLike);
				}
				/** 发送补充信息：问题取面板展示的同一条事件 → submitted 后回 building。 */
				function sendAnswer() {
					if (!task) return Promise.resolve();
					setBusy("answer"); setError(""); setNotice("");
					var text;
					try {
						text = buildNeedsInputPrompt(task, questionEvent ? questionEvent.text : "", answer);
					} catch (inputError) { setBusy(""); setError(String((inputError && inputError.message) || inputError)); return Promise.resolve(); }
					return deliveryText(text).then(function (phase) {
						if (phase !== "submitted") { setBusy(""); setError(deliveryError(phase)); return; }
						return apiFn("tasks.update", { id: task.id, patch: { status: "building" } }).then(function (next) {
							setBusy(""); onUpdated(next);
						});
					}).catch(failLike);
				}
				/** 重试当前阶段：只重投继续指令，**不自动改状态**（Agent 经 ppts_task 推进）。 */
				function retryStage() {
					if (!task) return Promise.resolve();
					setBusy("retry"); setError(""); setNotice("");
					return deliveryText(buildContinuePrompt(task)).then(function (phase) {
						setBusy("");
						if (phase === "submitted") { setNotice(t("continueSent")); return; }
						setError(deliveryError(phase));
					}).catch(failLike);
				}
				/** 取消任务（D2）：标 cancelled，仅停面板轮询与推进，不碰 Agent 会话。 */
				function requestCancel() {
					if (!task) return Promise.resolve();
					setBusy("cancel"); setError(""); setNotice("");
					return apiFn("tasks.update", { id: task.id, patch: { status: "cancelled" } }).then(function (next) {
						setBusy(""); onUpdated(next);
					}).catch(failLike);
				}

				var stage = task && task.stage;
				var steps = progressSteps(stage);
				var events = ((task && task.events) || []).slice(-5).reverse();
				var stageLabel = stage && stage.key
					? (SP_STAGE_KEY_LABELS[stage.key] ? t(SP_STAGE_KEY_LABELS[stage.key]) : String(stage.key))
					: "";
				var line = stage && Number(stage.index) > 0 && stageLabel
					? String(t("progressStageLine")).replace("{i}", String(Number(stage.index))).replace("{n}", String(Number(stage.total) || 0)).replace("{label}", stageLabel)
					: t("waitingStage");

				var completedSteps = 0;
				steps.forEach(function (step) { if (step.state === "done") completedSteps += 1; });
				var stageIndex = stage && Number(stage.index) > 0 ? Number(stage.index) : 0;
				var percentBase = stage && Number(stage.total) > 0 ? Number(stage.total) : steps.length;
				var percent = percentBase > 0 ? Math.min(100, Math.max(0, Math.round((stageIndex / percentBase) * 100))) : 0;
				var formatLabel = task && task.format ? String(task.format).toUpperCase() : "";
				var head = React.createElement("div", { className: "sp-progress-head" },
					React.createElement("button", { type: "button", className: "sp-back", onClick: function () { onBack(); } }, t("backToRecent")),
					React.createElement("div", { className: "sp-progress-title-block" },
						React.createElement("div", { className: "sp-progress-title-row" },
							React.createElement("span", { className: "sp-task-title" }, String((task && task.title) || "")),
							React.createElement("span", { className: "sp-task-status sp-progress-status-" + status }, statusText(status)),
						),
						React.createElement("div", { className: "sp-progress-meta" },
							formatLabel ? React.createElement("span", null, formatLabel) : null,
							stageLabel ? React.createElement("span", null, stageLabel) : null,
						),
					),
				);
				var hero = React.createElement("div", { className: "sp-progress-hero" },
					React.createElement("div", { className: "sp-progress-hero-top" },
						React.createElement("div", null,
							React.createElement("div", { className: "sp-progress-kicker" }, t("progressCurrentStage")),
							React.createElement("div", { className: "sp-progress-line" }, line),
						),
						React.createElement("span", { className: "sp-progress-percent" }, String(percent) + "%"),
					),
					React.createElement("div", { className: "sp-progress-bar" }, React.createElement("span", { style: { width: String(percent) + "%" } })),
					stage && stage.detail ? React.createElement("div", { className: "sp-progress-detail" }, String(stage.detail)) : null,
				);
				var stepsSection = React.createElement("div", { className: "sp-progress-section" },
					React.createElement("div", { className: "sp-progress-section-head" },
						React.createElement("span", { className: "sp-progress-section-title" }, t("progressStages")),
						React.createElement("span", null, String(completedSteps) + " / " + String(steps.length)),
					),
					React.createElement("div", { className: "sp-steps" }, steps.map(function (step, i) {
						return React.createElement("div", { className: "sp-step sp-step-" + step.state, key: step.key },
							React.createElement("span", { className: "sp-step-idx" }, String(i + 1)),
							React.createElement("span", null, t(step.key)));
					})),
				);
				var eventsSection = React.createElement("div", { className: "sp-progress-section" },
					React.createElement("div", { className: "sp-progress-section-head" },
						React.createElement("span", { className: "sp-progress-section-title" }, t("progressActivity")),
						React.createElement("span", null, t("progressLatest")),
					),
					React.createElement("div", { className: "sp-progress-events" }, events.map(function (event, i) {
						return React.createElement("div", { className: "sp-event", key: String(i) },
							React.createElement("span", { className: "sp-ev-dot" }),
							React.createElement("div", { className: "sp-ev-body" },
								React.createElement("div", { className: "sp-ev-text" }, String((event && event.text) || "")),
								React.createElement("div", { className: "sp-ev-time" }, formatDate(event && event.at)),
							),
						);
					})),
				);
				var children = [head, hero, stepsSection, eventsSection];
				if (status === "waiting-launch") {
					children.push(React.createElement("div", { className: "sp-launch-recovery" },
						React.createElement("span", null, t("launchRecovery")),
						React.createElement("button", { type: "button", className: "sp-launch-retry", disabled: busy !== "", onClick: function () { return retryLaunch(); } }, t("launchRetry")),
						React.createElement("button", { type: "button", className: "sp-launch-cancel", disabled: busy !== "", onClick: function () { return requestCancel(); } }, t("cancelTask")),
					));
				}
				if (status === "needs-input") {
					children.push(React.createElement("div", { className: "sp-needs-input" },
						React.createElement("span", null, t("needsInput")),
						React.createElement("span", null, questionEvent ? String(questionEvent.text || "") : ""),
						React.createElement("textarea", {
							className: "sp-input-answer", rows: 3, disabled: busy !== "",
							placeholder: t("inputAnswer"), value: answer,
							onChange: function (e) { setAnswer(String((e && e.target && e.target.value) || "")); },
						}),
						React.createElement("button", { type: "button", className: "sp-needs-input-send", disabled: busy !== "", onClick: function () { return sendAnswer(); } }, t("inputSend")),
					));
				}
				if (status === "failed") {
					children.push(React.createElement("div", { className: "sp-error-recovery" },
						React.createElement("span", null, t("errorRecovery")),
						React.createElement("span", null, failEvent ? String(failEvent.text || "") : ""),
						React.createElement("button", { type: "button", className: "sp-fail-retry", disabled: busy !== "", onClick: function () { return retryStage(); } }, t("failRetry")),
						React.createElement("button", { type: "button", className: "sp-fail-back-outline", disabled: busy !== "", onClick: function () { onBackToOutline(); } }, t("failBackOutline")),
					));
				}
				var actions = [];
				if (cancelable) actions.push(React.createElement("button", { type: "button", className: "sp-cancel", disabled: busy !== "", onClick: function () { return requestCancel(); } }, t("cancelTask")));
				actions.push(React.createElement("button", { type: "button", className: "sp-open-session", onClick: function () { openSession(); } }, t("openSession")));
				children.push(React.createElement("div", { className: "sp-progress-actions" }, actions));
				if (status === "cancelled") children.push(React.createElement("div", { className: "sp-terminal-note" }, t("terminalNote")));
				children.push(React.createElement("div", { className: "sp-msg-err", style: { display: error ? "block" : "none" } }, error));
				return React.createElement("div", { className: "sp-view-progress" }, children);
			}
			return Progress;
		}

		/**
		 * 复制一段路径/文案到剪贴板（结果视图产物条目的「复制路径」）。
		 * navigator.clipboard 优先（真实浏览器），其次显式 impl 注入
		 * （{ writeText } 形状，供冒烟替换）；两者皆缺静默 resolve——
		 * 复制失败绝不抛错打断任务流。返回 Promise。
		 */
		function copyText(text, impl) {
			var value = String(text == null ? "" : text);
			try {
				if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
					return Promise.resolve(navigator.clipboard.writeText(value)).catch(function () {});
				}
				if (impl && typeof impl.writeText === "function") {
					return Promise.resolve(impl.writeText(value)).catch(function () {});
				}
			} catch (error) { /* 剪贴板拒绝：静默降级 */ }
			return Promise.resolve();
		}

		/**
		 * 结果视图（Plan 2b Task 5）：已完成任务的产物清单 + 自然语言继续修改。
		 * D3 硬约束：产物**无下载路由**——条目操作是「复制路径」（copyText，
		 * 路径是工作区绝对路径，用户拿去文件管理器/终端）与丢失时的「重新生成」
		 * （buildRegeneratePrompt 经会话桥重投，不改状态——Agent 经 ppts_task
		 * 推进）。继续修改 = buildContinueEditPrompt 投递会话桥，submitted 后
		 * tasks.update status:'building' → onUpdated（壳层路由自动进进度视图）；
		 * copied/none → sp-msg-err，不发 tasks.update。
		 * 摘要行：页数取 task.outline.pages.length、交付形态取 task.brief.format；
		 * 措辞按形态选键（实现后审查修正）——html → resultSummaryHtml，其余 →
		 * resultSummaryPptx（均为 {pages} 占位模板，locale 未命中（t 原样回
		 * key）时回退内置 zh 同名模板——与 bundle 兜底 t 的 zh 优先语义一致）。
		 * 快捷 chip 四个：onClick 只把模板文案填进文本框（setContinueText），
		 * **不直接发送**。missing 条目渲染 sp-artifact-regen。
		 * stub-React 约束：continueText 仅测试注入初值（真实 React 受控输入，
		 * Task 3/4 reviseText/answerText 同法）；sp-msg-ok / sp-msg-err 常驻
		 * 渲染、display 切换。
		 * 类名契约（冒烟 token 全等筛选条目，子元素类名含 sp-artifact 前缀
		 * 不参与计数；不与 sp-btn 复合拼接）：
		 * sp-view-result > sp-result-head(sp-back/sp-task-title/sp-task-status)
		 * + sp-result-summary + sp-artifacts > sp-artifact(sp-artifact-type/
		 * sp-artifact-status/sp-artifact-path/sp-artifact-copy/sp-artifact-regen)
		 * | sp-artifacts-empty + sp-result-continue(sp-result-continue-text/
		 * sp-result-submit/sp-result-quick > sp-result-quick-chip×4)
		 * + sp-msg-ok / sp-msg-err。
		 * 优先级契约（实现后审查修正）：task 与 onUpdated/onBack 支持经组件
		 * **props** 传入且优先于工厂 options（props 值为 `undefined` 视为未传 →
		 * 回落 opts/默认 noop）；api/sendToSession 保持工厂级（壳层传稳定引用）。
		 * 组件类型由壳层 ensureDetailView 缓存，轮询 re-render 不 remount。
		 * options/props: { task, api, sendToSession, onUpdated, onBack, continueText?(仅测试) }
		 */
		function makeResultView(t, options) {
			var opts = options || {};
			var apiFn = typeof opts.api === "function" ? opts.api : api;
			var send = typeof opts.sendToSession === "function" ? opts.sendToSession : null;
			var savedContinue = typeof opts.continueText === "string" ? opts.continueText : "";
			// 快捷 chip：label 即填入文案（双语走字典；填入不发送）
			var QUICK_KEYS = ["quickRedoPage", "quickRestyle", "quickShrink", "quickRerender"];

			function Result(props) {
				// props 优先、opts 兜底（同大纲/进度视图）：产物清单与摘要按
				// **本次渲染的 task** 计算——继续修改回 building 后轮询推到这里，
				// 渲染的是最新 artifacts 投影。
				var p = props || {};
				var task = (p.task !== undefined) ? p.task : opts.task || null;
				var updatedCb = (p.onUpdated !== undefined) ? p.onUpdated : opts.onUpdated;
				var backCb = (p.onBack !== undefined) ? p.onBack : opts.onBack;
				var onUpdated = typeof updatedCb === "function" ? updatedCb : function () {};
				var onBack = typeof backCb === "function" ? backCb : function () {};
				var artifacts = task && Array.isArray(task.artifacts) ? task.artifacts : [];
				var busyState = React.useState("");
				var busy = busyState[0], setBusy = busyState[1];
				var errorState = React.useState("");
				var error = errorState[0], setError = errorState[1];
				var noticeState = React.useState("");
				var notice = noticeState[0], setNotice = noticeState[1];
				var continueState = React.useState(savedContinue);
				var continueDraft = continueState[0], setContinueText = continueState[1];

				function wsId() { return task && task.workspace && task.workspace.id; }
				function statusText(s) {
					var raw = String(s || "");
					return SP_TASK_STATUS_KEYS[raw] ? t(SP_TASK_STATUS_KEYS[raw]) : raw;
				}
				function deliveryText(text) {
					return Promise.resolve(send ? send(text, wsId()) : "none");
				}
				function deliveryError(phase) {
					return t(phase === "copied" ? "outlineCopiedHint" : "outlineSendFailed");
				}
				function failLike(errorValue) {
					setBusy("");
					setError(String((errorValue && errorValue.message) || errorValue));
				}

				/** 复制路径：copyText 内部已静默降级，这里只给成功反馈。 */
				function copyArtifactPath(artifact) {
					setBusy("copy"); setError(""); setNotice("");
					return copyText(artifact && artifact.path).then(function () {
						setBusy(""); setNotice(t("pathCopied"));
					}).catch(failLike);
				}
				/** 重新生成丢失产物：只投递指令，不改状态（Agent 经 ppts_task 推进）。 */
				function regenerateArtifact(artifact) {
					if (!task) return Promise.resolve();
					setBusy("regen"); setError(""); setNotice("");
					return deliveryText(buildRegeneratePrompt(task, artifact)).then(function (phase) {
						setBusy("");
						if (phase !== "submitted") { setError(deliveryError(phase)); return; }
						setNotice(t("resultRegenSent"));
					}).catch(failLike);
				}
				/** 提交修改：buildContinueEditPrompt → submitted 才推 building。 */
				function submitContinueEdit() {
					if (!task) return Promise.resolve();
					var text;
					try {
						text = buildContinueEditPrompt(task, continueDraft);
					} catch (inputError) {
						setError(String((inputError && inputError.message) || inputError));
						return Promise.resolve();
					}
					setBusy("continue"); setError(""); setNotice("");
					return deliveryText(text).then(function (phase) {
						if (phase !== "submitted") { setBusy(""); setError(deliveryError(phase)); return; }
						return apiFn("tasks.update", { id: task.id, patch: { status: "building" } }).then(function (next) {
							setBusy(""); onUpdated(next);
						});
					}).catch(failLike);
				}

				var pageCount = task && task.outline && Array.isArray(task.outline.pages) ? task.outline.pages.length : 0;
				var deliverableFormat = task && task.brief && task.brief.format ? String(task.brief.format) : "";
				// 摘要措辞按交付形态分流（实现后审查修正）：html → resultSummaryHtml
				// （在线演示），其余 → resultSummaryPptx（可编辑 PPTX）；不再填
				// {format} 原值。locale 未命中（t 原样回 key）时回退内置 zh 同名模板。
				var summaryKey = deliverableFormat === "html" ? "resultSummaryHtml" : "resultSummaryPptx";
				var summaryTpl = String(t(summaryKey));
				var summaryText = fill(summaryTpl.indexOf("{pages}") !== -1 ? summaryTpl : String(zh[summaryKey]), {
					pages: pageCount,
				});

				var head = React.createElement("div", { className: "sp-result-head" },
					React.createElement("button", { type: "button", className: "sp-back", onClick: function () { onBack(); } }, t("backToRecent")),
					React.createElement("span", { className: "sp-task-title" }, String((task && task.title) || "")),
					React.createElement("span", { className: "sp-task-status" }, statusText(task && task.status)),
				);
				var children = [
					head,
					React.createElement("div", { className: "sp-result-summary" }, summaryText),
				];
				if (artifacts.length > 0) {
					children.push(React.createElement("div", { className: "sp-artifacts" }, artifacts.map(function (artifact, i) {
						// 状态徽标：ready→可用 / missing→丢失提示 / 其它（error）→原文
						var st = String((artifact && artifact.status) || "ready");
						var statusLabel = st === "ready" ? t("artifactReady") : st === "missing" ? t("artifactMissing") : st;
						return React.createElement("div", { className: "sp-artifact", key: "artifact-" + String(i) },
							React.createElement("span", { className: "sp-artifact-type" }, String((artifact && artifact.type) || "").toUpperCase()),
							React.createElement("span", { className: "sp-artifact-status" }, statusLabel),
							React.createElement("span", { className: "sp-artifact-path" }, String((artifact && artifact.path) || "")),
							React.createElement("button", {
								type: "button", className: "sp-artifact-copy", disabled: busy !== "",
								onClick: function () { return copyArtifactPath(artifact); },
							}, t("copyPath")),
							st === "missing" ? React.createElement("button", {
								type: "button", className: "sp-artifact-regen", disabled: busy !== "",
								onClick: function () { return regenerateArtifact(artifact); },
							}, t("artifactRegen")) : null,
						);
					})));
				} else {
					children.push(React.createElement("div", { className: "sp-artifacts-empty" }, t("artifactsEmpty")));
				}
				children.push(React.createElement("div", { className: "sp-result-continue" },
					React.createElement("span", null, t("continueEdit")),
					React.createElement("textarea", {
						className: "sp-result-continue-text", rows: 3, disabled: busy !== "",
						placeholder: t("continueEdit"), value: continueDraft,
						onChange: function (e) { setContinueText(String((e && e.target && e.target.value) || "")); },
					}),
					React.createElement("button", {
						type: "button", className: "sp-result-submit", disabled: busy !== "",
						onClick: function () { return submitContinueEdit(); },
					}, t("continueSubmit")),
					React.createElement("div", { className: "sp-result-quick" }, QUICK_KEYS.map(function (key) {
						return React.createElement("button", {
							type: "button", className: "sp-result-quick-chip", key: key, disabled: busy !== "",
							onClick: function () { setContinueText(String(t(key))); },
						}, t(key));
					})),
				));
				children.push(React.createElement("div", { className: "sp-msg-ok", style: { display: notice ? "block" : "none" } }, notice));
				children.push(React.createElement("div", { className: "sp-msg-err", style: { display: error ? "block" : "none" } }, error));
				return React.createElement("div", { className: "sp-view-result" }, children);
			}
			return Result;
		}

		function makeRecentView(t, options) {
			var opts = options || {};
			var tasks = Array.isArray(opts.tasks) ? opts.tasks : [];
			var loadErr = opts.loadErr ? String(opts.loadErr) : "";
			var refresh = typeof opts.refresh === "function" ? opts.refresh : function () {};
			// 打开任务的落点：默认只做「状态 → 视图」判定（Plan 2b 接视图状态机）
			var onOpen = typeof opts.onOpen === "function" ? opts.onOpen : function (task) {
				return viewForStatus(task && task.status);
			};
			// 空态引导的去向：默认回「新建任务」（同 viewForStatus 的兜底落点）
			var onNewTask = typeof opts.onNewTask === "function" ? opts.onNewTask : function () {
				return SP_VIEW_NEW;
			};

			/** 状态徽标文案：有键取本地化文案，未知状态回落状态原文。 */
			function statusText(status) {
				var raw = String(status || "");
				return SP_TASK_STATUS_KEYS[raw] ? t(SP_TASK_STATUS_KEYS[raw]) : raw;
			}

			// 组内排序（byUpdatedDesc）Plan 2b Task 6 起提升为模块级共用（attention 提示行同用）。

			/** 一条任务：标题 + 状态徽标 + 工作区名 + 更新时间 + 打开按钮。 */
			function itemOf(task) {
				var title = String((task && task.title) || (task && task.id) || "");
				var workName = String((task && task.workspaceName) || "");
				var updatedAt = task && task.updatedAt ? formatDate(task.updatedAt) : "";
				return React.createElement("div", { className: "sp-task-item", key: "task-" + String(task && task.id) },
					React.createElement("div", { className: "sp-task-head" },
						React.createElement("span", { className: "sp-task-title" }, title),
						React.createElement("span", { className: "sp-task-status" }, statusText(task && task.status)),
					),
					React.createElement("div", { className: "sp-task-meta" },
						workName ? React.createElement("span", { className: "sp-work-name" }, workName) : null,
						updatedAt ? React.createElement("span", { className: "sp-task-time" }, updatedAt) : null,
					),
					React.createElement("button", {
						type: "button",
						className: "sp-task-open",
						onClick: function () { onOpen(task); },
					}, t("openTask")),
				);
			}

			/** 一个非空分组：标题 + 条目列表。 */
			function blockOf(group, items) {
				return React.createElement("section", { className: group.className, key: group.key },
					React.createElement("h3", { className: "sp-task-group-title" }, t(group.label)),
					React.createElement("div", { className: "sp-task-list" }, items.map(itemOf)),
				);
			}

			/** 分桶后按 SP_RECENT_GROUPS 顺序输出，空分组直接跳过。 */
			function groupBlocks(list) {
				var buckets = { attention: [], active: [], failed: [], done: [] };
				for (var i = 0; i < list.length; i++) {
					var key = statusGroupOf(list[i] && list[i].status);
					if (!buckets[key]) key = "active"; // 未归类（cancelled / 未知）并入进行中
					buckets[key].push(list[i]);
				}
				var blocks = [];
				for (var g = 0; g < SP_RECENT_GROUPS.length; g++) {
					var group = SP_RECENT_GROUPS[g];
					var items = buckets[group.key].slice().sort(byUpdatedDesc);
					if (items.length > 0) blocks.push(blockOf(group, items));
				}
				return blocks;
			}

			function RecentView() {
				var body;
				if (loadErr) {
					// 错误态：说明失败 + 原始原因 + 重试（不静默显示空列表）
					body = React.createElement("div", { className: "sp-recent-error" },
						React.createElement("p", { className: "sp-state" }, t("recentError")),
						React.createElement("p", { className: "sp-hint" }, loadErr),
						React.createElement("button", {
							type: "button",
							className: "sp-btn sp-recent-retry",
							onClick: function () { refresh(); },
						}, t("retry")),
					);
				} else if (tasks.length === 0) {
					// 空态：给可执行引导（回「新建任务」的路由由 Plan 2b 的视图状态机接管）
					body = React.createElement("div", { className: "sp-recent-empty" },
						React.createElement("p", { className: "sp-state" }, t("recentEmpty")),
						React.createElement("div", { className: "sp-actions" },
							React.createElement("button", {
								type: "button",
								className: "sp-btn sp-btn-primary",
								onClick: function () { onNewTask(); },
							}, t("startTask")),
						),
					);
				} else {
					body = groupBlocks(tasks);
				}
				return React.createElement("div", { className: "sp-view-recent" }, body);
			}
			return RecentView;
		}

		/* ── 模板选择器（Task 4）：插件内置 + 用户上传，分组展示且来源可辨 ──
		 * 数据全部由调用方注入（builtin = host templates.list 的 builtinTemplates，
		 * user = templates；用户侧的 isDefault 由视图按 defaultTemplate 标注），
		 * 纯内存筛选（来源三档 + 名称/描述/场景搜索），不发请求。
		 * 四态语义靠**文本标签**区分（不依赖颜色，灰度截图/色觉障碍下同样可辨）：
		 * - 内置卡片：来源标签 t("tplBuiltin")，缩略占位取 item.accent；
		 * - 用户卡片：来源标签 t("tplUser")，缩略图走上传时生成的 <id>.thumb.*
		 *   （无图走主题化占位底），默认项带 t("defaultBadge")；
		 * - t("tplNone")（不使用模板 → onPick("none")）与 t("tplFollow")（跟随默认模板
		 *   → onPick("")）是**两个并列选项**，各带一行 hint 说明与另一者的差异。
		 * onPick 的载荷与 buildBriefFrom 的三态同构：模板对象 / "none" / ""。
		 */

		/** 用户模板缩略占位已移除：无图时由 .sp-tpl-thumb 的主题变量出底
		 *  （2026-09-25 真机反馈：写死的浅色渐变在暗色主题下是一块「白板」）。 */

		/* ── 内置模板包 2.0：四维筛选原语（纯函数，冒烟/浏览器测试直测）──
		 * 维度：行业（tags 里的行业词）× 风格（tags 里的风格词）× 颜色（accent
		 * 色相桶：blue/red/green/orange/purple/neutral）× 场景（scenario 子串）。
		 * 行业/风格的切分没有硬规范（host 侧 tags 是自由词表），这里用风格词表
		 * SP_STYLE_TAG_WORDS 判定：命中词表 → 风格词，否则 → 行业词。字段名若
		 * 与宿主最终落地不一致，由 lead 对齐后只改这三处纯函数与 cardOf。 */

		/** 风格词表（子串命中即视为风格 tag；其余 tag 归入行业维度）。 */
		var SP_STYLE_TAG_WORDS = ["暗", "黑", "深", "浅", "简约", "极简", "科技", "商务", "清爽", "暖",
			"手绘", "手写", "期刊", "报纸", "渐变", "学术", "复古", "清新", "活力", "国风", "水墨", "手账"];

		/** 四维筛选的会话内记忆：选择器重挂（每次打开）后由它带回上次的筛选态；
		 *  生命周期 = 面板模块实例（整面板会话），不落盘。 */
		var SP_TPL_FILTER_MEMORY = null;

		/** tag → 风格 / 行业归类（不进词表的归行业，双向兜底）。 */
		function isStyleTag(tag) {
			var text = String(tag || "");
			for (var i = 0; i < SP_STYLE_TAG_WORDS.length; i += 1) {
				if (text.indexOf(SP_STYLE_TAG_WORDS[i]) !== -1) return true;
			}
			return false;
		}

		/** accent（#rgb/#rrggbb/#rrggbbaa）→ 色相桶；解析失败/灰阶 → "neutral"。 */
		function builtinAccentBucket(accent) {
			var hex = String(accent || "").replace("#", "").trim();
			if (hex.length === 3) hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
			if (hex.length < 6 || /[^0-9a-fA-F]/.test(hex.slice(0, 6))) return "neutral";
			var r = parseInt(hex.slice(0, 2), 16) / 255;
			var g = parseInt(hex.slice(2, 4), 16) / 255;
			var b = parseInt(hex.slice(4, 6), 16) / 255;
			var max = Math.max(r, g, b);
			var min = Math.min(r, g, b);
			if (max <= 0) return "neutral";
			var saturation = (max - min) / max;
			if (saturation < 0.15 || max < 0.08) return "neutral";
			var hue = 0;
			var delta = max - min;
			if (max === r) hue = 60 * (((g - b) / delta) % 6);
			else if (max === g) hue = 60 * ((b - r) / delta + 2);
			else hue = 60 * ((r - g) / delta + 4);
			if (hue < 0) hue += 360;
			if (hue < 20 || hue >= 330) return "red";
			if (hue < 65) return "orange";
			if (hue < 170) return "green";
			if (hue < 260) return "blue";
			return "purple";
		}

		/** 色相桶 → 文案键（tplColor*）。 */
		var SP_COLOR_KEYS = { blue: "tplColorBlue", red: "tplColorRed", green: "tplColorGreen",
			orange: "tplColorOrange", purple: "tplColorPurple", neutral: "tplColorNeutral" };

		/** 单个内置 pack 是否命中四维筛选（全空 = 命中全部）。 */
		/** 显式筛选字段（宿主 index meta 投影的 industries/styles/colorBucket/tone，item 或
		 *  item.pack 任一层）；旧包无字段时各维度为空，由 builtinDimensions 回落推导。 */
		function builtinExplicitFields(item) {
			var pack = item && item.pack && typeof item.pack === "object" ? item.pack : {};
			var src = item && (Array.isArray(item.industries) || Array.isArray(item.styles)) ? item
				: (Array.isArray(pack.industries) || Array.isArray(pack.styles)) ? pack : null;
			if (!src) return { industries: [], styles: [], colorBucket: "", tone: "" };
			return {
				industries: Array.isArray(src.industries) ? src.industries.map(String) : [],
				styles: Array.isArray(src.styles) ? src.styles.map(String) : [],
				colorBucket: String(src.colorBucket || ""),
				tone: String(src.tone || ""),
			};
		}

		/** 主场景：行业变体的 scenario 形如「<行业> · <基包 scenario>」，筛选按基包场景归并。 */
		function builtinMainScenario(item) {
			var text = String((item && item.scenario) || "");
			var sep = text.indexOf(" · ");
			if (item && item.variantOf && sep !== -1) return text.slice(sep + 3);
			return text;
		}

		/** 旧包回落：tags 按风格词表切分 + accent 色相桶 + darkMode/dark_mode 明暗。 */
		function builtinFallbackDimensions(item) {
			var tags = Array.isArray(item && item.tags) ? item.tags.map(String) : [];
			var industries = [];
			var styles = [];
			tags.forEach(function (tag) { (isStyleTag(tag) ? styles : industries).push(tag); });
			return {
				industries: industries,
				styles: styles,
				colorBucket: builtinAccentBucket(item && item.accent),
				tone: item && (item.darkMode || item.dark_mode) ? "dark" : "light",
			};
		}

		/** 四维归并：显式字段优先，缺失的维度逐个回落推导（v2.3.3：21 基包/231 外观带字段，旧包兼容）。 */
		function builtinDimensions(item) {
			var explicit = builtinExplicitFields(item);
			var fallback = builtinFallbackDimensions(item);
			return {
				industries: explicit.industries.length > 0 ? explicit.industries : fallback.industries,
				styles: explicit.styles.length > 0 ? explicit.styles : fallback.styles,
				colorBucket: explicit.colorBucket !== "" ? explicit.colorBucket : fallback.colorBucket,
				tone: explicit.tone !== "" ? explicit.tone : fallback.tone,
			};
		}

		function builtinFilterMatches(item, dims) {
			var filter = dims && typeof dims === "object" ? dims : {};
			if (!item || typeof item !== "object") return false;
			var d = builtinDimensions(item);
			if (filter.industry && d.industries.indexOf(String(filter.industry)) === -1) return false;
			if (filter.style && d.styles.indexOf(String(filter.style)) === -1) return false;
			if (filter.color && d.colorBucket !== filter.color) return false;
			if (filter.scenario && builtinMainScenario(item).indexOf(String(filter.scenario)) === -1) return false;
			return true;
		}

		/** 从内置 pack 集合推导四维筛选选项（保序去重；colors 用固定桶序）。 */
		function builtinFilterOptions(builtin) {
			var packs = Array.isArray(builtin) ? builtin : [];
			var industries = [];
			var styles = [];
			var scenarios = [];
			var colors = [];
			var push = function (list, value) {
				var text = String(value || "");
				if (text !== "" && list.indexOf(text) === -1) list.push(text);
			};
			packs.forEach(function (item) {
				var d = builtinDimensions(item);
				d.industries.forEach(function (tag) { push(industries, tag); });
				d.styles.forEach(function (tag) { push(styles, tag); });
				push(scenarios, builtinMainScenario(item));
				var bucket = d.colorBucket;
				if (bucket !== "" && colors.indexOf(bucket) === -1) colors.push(bucket);
			});
			return { industries: industries, styles: styles, scenarios: scenarios, colors: colors };
		}

		/** 内置 pack → 版式预览页序列：3 张框架页 + 每个版式的 <layout-id>。 */
		function builtinLayoutSheets(item) {
			var framework = [
				{ id: "framework-cover", family: "framework" },
				{ id: "framework-section", family: "framework" },
				{ id: "framework-closing", family: "framework" },
			];
			// 字段形状兼容：宿主最终把版式放在 item.pack.layouts（p1-host 接线），
			// 旧的 item.layouts（无 pack 包裹）作为回落，字段名差异由 lead 对齐。
			var pack = item && item.pack && typeof item.pack === "object" ? item.pack : {};
			var layouts = Array.isArray(pack.layouts) && pack.layouts.length > 0
				? pack.layouts : (item && Array.isArray(item.layouts) ? item.layouts : []);
			return framework.concat(layouts.map(function (layout) {
				var row = layout && typeof layout === "object" ? layout : {};
				return { id: String(row.id || ""), family: String(row.family || "layout"), title: String(row.title || "") };
			})).filter(function (sheet) { return sheet.id !== ""; });
		}

		/** 样例 deck 翻页浏览器（点开看完整样例，2026-10-04）。
		 * options = {item, page, total, onBack, onPage}——onPage 收目标页码；
		 * 图源 = 内置真缩略图路由 ?page=N（build-builtin-decks.py 渲染的全页截图）。 */
		function makeSampleView(t, options) {
			return function SampleView() {
				var item = options.item || {};
				var page = Math.max(1, Number(options.page) || 1);
				var total = Math.max(1, Number(options.total) || 1);
				var src = BUILTIN_THUMB_BASE + "/" + encodeURIComponent(String(item.id || "")) + "?page=" + page;
				return React.createElement("div", { className: "sp-sample-view" },
				React.createElement("div", { className: "sp-sample-head" },
					React.createElement("button", {
						type: "button", className: "sp-sample-back",
						onClick: function () { if (typeof options.onBack === "function") options.onBack(); },
					}, t("sampleBack")),
					React.createElement("span", { className: "sp-sample-title" }, String(item.name || "")),
					React.createElement("span", { className: "sp-sample-pager" },
						String(t("samplePageOf")).replace("{n}", String(page)).replace("{total}", String(total))),
					React.createElement("button", {
						type: "button", className: "sp-sample-prev", disabled: page <= 1,
						onClick: function () { if (page > 1 && typeof options.onPage === "function") options.onPage(page - 1); },
					}, "\u2039"),
					React.createElement("button", {
						type: "button", className: "sp-sample-next", disabled: page >= total,
						onClick: function () { if (page < total && typeof options.onPage === "function") options.onPage(page + 1); },
					}, "\u203a"),
				),
				React.createElement("div", { className: "sp-sample-stage" },
					React.createElement("img", { className: "sp-sample-img", src: src, alt: "" }),
				),
				);
			};
		}

		/** 版式翻页浏览器（内置模板包 2.0）：翻阅 thumbs 下的框架页与每个版式
		 *  （framework-cover/section/closing.jpg + <layout-id>.jpg，640 宽 jpg）。
		 * options = {item, index, total, onBack, onIndex}；页脚显示版式 title/family。 */
		function makeLayoutView(t, options) {
			return function LayoutView() {
				var item = options.item || {};
				var sheets = builtinLayoutSheets(item);
				var index = Math.min(Math.max(0, Number(options.index) || 0), Math.max(0, sheets.length - 1));
				var total = Math.max(1, sheets.length);
				var sheet = sheets[index] || {};
				var src = BUILTIN_THUMB_BASE + "/" + encodeURIComponent(String(item.id || ""))
					+ "/thumbs/" + encodeURIComponent(String(sheet.id)) + ".jpg";
				var label = sheet.family === "framework"
					? t("layoutFamilyFramework") + " · " + sheet.id
					: (sheet.title || sheet.id) + (sheet.family ? " · " + sheet.family : "");
				return React.createElement("div", { className: "sp-sample-view sp-layout-view" },
				React.createElement("div", { className: "sp-sample-head" },
					React.createElement("button", {
						type: "button", className: "sp-layout-back",
						onClick: function () { if (typeof options.onBack === "function") options.onBack(); },
					}, t("layoutBack")),
					React.createElement("span", { className: "sp-sample-title" }, String(item.name || "")),
					React.createElement("span", { className: "sp-sample-pager" },
						String(t("layoutPageOf")).replace("{n}", String(index + 1)).replace("{total}", String(total))),
					React.createElement("button", {
						type: "button", className: "sp-layout-prev", disabled: index <= 0,
						onClick: function () { if (index > 0 && typeof options.onIndex === "function") options.onIndex(index - 1); },
					}, "\u2039"),
					React.createElement("button", {
						type: "button", className: "sp-layout-next", disabled: index >= total - 1,
						onClick: function () { if (index < total - 1 && typeof options.onIndex === "function") options.onIndex(index + 1); },
					}, "\u203a"),
				),
				React.createElement("div", { className: "sp-sample-stage" },
					React.createElement("img", { className: "sp-sample-img", src: src, alt: label }),
				),
				React.createElement("div", { className: "sp-layout-caption" },
					React.createElement("span", { className: "sp-layout-family" }, label),
				),
				);
			};
		}

		function makeTemplatePicker(t, options) {
			var opts = options || {};
			var builtin = Array.isArray(opts.builtin) ? opts.builtin : [];
			var user = Array.isArray(opts.user) ? opts.user : [];
			var userPacksOpt = Array.isArray(opts.userPacks) ? opts.userPacks : [];
			var onPick = typeof opts.onPick === "function" ? opts.onPick : function () {};
			var onClose = typeof opts.onClose === "function" ? opts.onClose : function () {};

			/** 搜索匹配：名称 / 描述 / 场景 / 标签（大小写不敏感）。 */
			var matches = function (item, needle) {
				if (needle === "") return true;
				var haystack = [item.name, item.description, item.scenario,
					Array.isArray(item.tags) ? item.tags.join(" ") : ""].join(" ").toLowerCase();
				return haystack.indexOf(needle) !== -1;
			};

			/** 一张模板卡片（className 是断言契约：sp-tpl-card / sp-tpl-thumb / sp-tpl-source / sp-tpl-use）。 */
			var cardOf = function (item, source, onPreview, copyId, onCopy) {
				var isBuiltin = source === "builtin";
				var isPack = source === "custom";
				var tags = isBuiltin && Array.isArray(item.tags) ? item.tags : [];
				// 真实缩略图双层（2026-10-04：内置模板升级为「真 deck 首页截图」）：
				// 底层 = 内置 thumbSvg（16:9 设计示意，data URI，零网络）；
				// 顶层 = 内置真图路由（assets/builtin-thumbs/<id>.jpg，样例 deck 首页
				// 截图，随包分发）——404 时 onError 自隐藏露出底层示意，不闪占位。
				// 用户模板带 item.thumb（上传时生成的 <id>.thumb.*）→ 走缩略图路由，
				// 失败隐藏露容器底；无图走**主题化**占位底（不写死浅色渐变）。
				var thumbSvg = isBuiltin && typeof item.thumbSvg === "string" && item.thumbSvg.indexOf("<svg") !== -1
					? item.thumbSvg : null;
				// 模板包 2.0：宿主条目自带 item.thumb（/super-ppts/templates/builtin-thumb/<id>/thumbs/framework-cover.jpg，
				// 真实封面截图；160 个包含变体都有）。旧形状（无 item.thumb，如硬编码兜底条目）才回落旧样例路由。
				var hostPackThumb = isBuiltin && typeof item.thumb === "string"
					&& item.thumb.indexOf(BUILTIN_THUMB_BASE + "/") === 0 ? item.thumb : null;
				var builtinThumbUrl = isBuiltin
					? (hostPackThumb || (BUILTIN_THUMB_BASE + "/" + encodeURIComponent(String(item.id)))) : null;
				var packThumbUrl = isPack
					? "/super-ppts/user-packs/thumb/" + encodeURIComponent(String(item.id)) + "/framework-cover.jpg" : null;
				var thumbUrl = !isBuiltin && !isPack && item.thumb
					? THUMB_BASE + "/" + encodeURIComponent(String(item.id)) : null;
				var hideOnError = function (event) {
					var img = event && event.currentTarget;
					if (img && img.style) img.style.display = "none";
				};
				return React.createElement("div", { className: "sp-tpl-card", key: source + "-" + String(item.id) },
					React.createElement("div", {
						className: "sp-tpl-thumb", "aria-hidden": "true",
						style: { background: isBuiltin && item.accent ? String(item.accent) : undefined },
					},
						thumbSvg ? React.createElement("img", {
							className: "sp-tpl-thumb-img",
							src: "data:image/svg+xml," + encodeURIComponent(thumbSvg),
							alt: "",
							onError: hideOnError,
						}) : null,
						builtinThumbUrl ? React.createElement("img", {
							className: "sp-tpl-thumb-img",
							src: builtinThumbUrl,
							alt: "",
							onError: hideOnError,
						}) : (packThumbUrl ? React.createElement("img", {
							className: "sp-tpl-thumb-img",
							src: packThumbUrl,
							alt: "",
							onError: hideOnError,
						}) : (thumbUrl ? React.createElement("img", {
							className: "sp-tpl-thumb-img",
							src: thumbUrl,
							alt: "",
							onError: hideOnError,
						}) : null)),
					),
					React.createElement("div", { className: "sp-tpl-body" },
						React.createElement("div", { className: "sp-tpl-head" },
							React.createElement("span", { className: "sp-tpl-name" }, String(item.name || item.id || "")),
							!isBuiltin && !isPack && item.isDefault
								? React.createElement("span", { className: "sp-tpl-default" }, t("defaultBadge"))
								: null,
						),
						// 来源标签：文本可辨（内置 / 我的模板），不依赖颜色
						React.createElement("span", { className: "sp-tpl-source" },
							isBuiltin ? t("tplBuiltin") : (isPack ? t("packSourceCustom") : t("tplUser"))),
						(isBuiltin || isPack) ? (function () {
							// 宿主形状 pack.{darkMode,engineMin,layouts}；简形 item.{dark_mode,engine.min,layouts} 回落
							var pack = item.pack && typeof item.pack === "object" ? item.pack : {};
							var darkMode = item.dark_mode !== undefined ? item.dark_mode
								: (pack.darkMode !== undefined ? pack.darkMode : item.darkMode);
							var engineMin = item.engine && item.engine.min !== undefined && item.engine.min !== null && item.engine.min !== ""
								? item.engine.min : pack.engineMin;
							var layoutCount = Array.isArray(pack.layouts) ? pack.layouts.length
								: (Array.isArray(item.layouts) ? item.layouts.length : (Number(item.layoutCount) || 0));
							return React.createElement("div", { className: "sp-tpl-badges" },
								// 深浅色 / 引擎版本要求 / 版式数量：文本徽标（不依赖颜色）
								React.createElement("span", { className: "sp-tpl-badge" }, t(darkMode ? "tplDark" : "tplLight")),
								isBuiltin && engineMin !== undefined && engineMin !== null && engineMin !== ""
									? React.createElement("span", { className: "sp-tpl-badge sp-tpl-badge-engine" }, t("tplEngineMin", { v: engineMin }))
									: null,
								layoutCount > 0
									? React.createElement("span", { className: "sp-tpl-badge" }, t("tplLayoutCount", { n: layoutCount }))
									: null,
							);
						})() : null,
						item.description ? React.createElement("p", { className: "sp-tpl-desc" }, String(item.description)) : null,
						isBuiltin && item.scenario ? React.createElement("p", { className: "sp-tpl-scenario" }, String(item.scenario)) : null,
						tags.length > 0
							? React.createElement("div", { className: "sp-tpl-tags" },
								tags.map(function (tag) {
									return React.createElement("span", { className: "sp-tpl-tag", key: String(tag) }, String(tag));
								}))
							: null,
					),
					React.createElement("div", { className: "sp-actions" },
						isBuiltin ? React.createElement("button", {
							type: "button", className: "sp-tpl-preview",
							onClick: function () { if (typeof onPreview === "function") onPreview(item); },
						}, t("previewLayouts")) : null,
						isBuiltin ? React.createElement("button", {
							type: "button", className: "sp-btn sp-tpl-copy",
							disabled: copyId === String(item.id),
							onClick: function () { if (typeof onCopy === "function") onCopy(item); },
						}, copyId === String(item.id) ? t("loading") : t("packCopyBtn")) : null,
						React.createElement("button", {
							type: "button", className: "sp-btn sp-tpl-use",
							onClick: function () { onPick({ id: item.id, name: item.name, source: source }); },
						}, t("tplUse")),
					),
				);
			};

			/** 一个来源分组：组头带来源标签与数量；空组给提示（筛选后语义仍完整）。 */
			var groupOf = function (source, items, onPreview, extraCards, copyId, onCopy) {
				var cards = items.map(function (item) { return cardOf(item, source, onPreview, copyId, onCopy); });
				if (Array.isArray(extraCards) && extraCards.length > 0) cards = cards.concat(extraCards);
				var total = cards.length;
				return React.createElement("div", { className: "sp-tpl-group sp-tpl-group-" + source, key: source },
					React.createElement("div", { className: "sp-tpl-group-head" },
						React.createElement("span", { className: "sp-tpl-source" }, source === "builtin" ? t("tplBuiltin") : t("tplUser")),
						React.createElement("span", { className: "sp-tpl-count" }, String(total)),
					),
					total === 0
						? React.createElement("p", { className: "sp-hint" }, t("tplGroupEmpty"))
						: React.createElement("div", { className: "sp-tpl-grid" }, cards),
				);
			};

			function TemplatePicker(props) {
				// "" 全部 / "builtin" 插件内置 / "user" 我的模板
				var filterState = React.useState("");
				var filter = filterState[0], setFilter = filterState[1];
				var queryState = React.useState("");
				var query = queryState[0], setQuery = queryState[1];
				// 样例预览态：{item, page}——命中时整视图切换为翻页浏览器（非浮层，
				// 面板红线禁 fixed/全屏容器），返回即回到列表且筛选/搜索态保留。
				var previewState = React.useState(null);
				var preview = previewState[0], setPreview = previewState[1];
				// 用户模板包（v2.3.1）：初始来自 opts.userPacks；内置卡片「复制为自定义」
				// 成功后把新包并入本地列表即时可见；复制错误/成功消息显示在工具栏下。
				var packsState = React.useState(userPacksOpt.slice());
				var packs = packsState[0], setPacks = packsState[1];
				var copyState = React.useState({ id: null, error: "", msg: "" });
				var copyInfo = copyState[0], setCopyInfo = copyState[1];
				var onCopyBuiltin = function (item) {
					setCopyInfo({ id: String(item.id), error: "", msg: "" });
					api("packs.copyBuiltin", { builtinId: item.id })
						.then(function (value) {
							var review = value && value.review;
							var summary = review && review.pack
								? Object.assign({}, review.pack, { source: "custom" })
								: { id: item.id, name: item.name, source: "custom" };
							setPacks(function (prev) { return prev.concat([summary]); });
							setCopyInfo({
								id: null, error: "",
								msg: t("packCopied", { name: (review && review.pack && review.pack.name) || item.name }),
							});
							if (typeof opts.onCopied === "function") opts.onCopied(review);
						})
						.catch(function (error) {
							setCopyInfo({ id: null, error: String((error && error.message) || error), msg: "" });
						});
				};
				// 四维筛选（内置模板包 2.0）：行业 × 风格 × 颜色 × 场景。状态在面板
				// 会话内保留（SP_TPL_FILTER_MEMORY 是模块级快照——选择器每次打开都
				// 重新挂载，靠它带回上次筛选；整面板会话结束即随模块消亡）。
				var savedDims = SP_TPL_FILTER_MEMORY && typeof SP_TPL_FILTER_MEMORY === "object" ? SP_TPL_FILTER_MEMORY : {};
				var dimsState = React.useState({
					industry: String(savedDims.industry || ""),
					style: String(savedDims.style || ""),
					color: String(savedDims.color || ""),
					scenario: String(savedDims.scenario || ""),
				});
				var dims = dimsState[0], setDims = dimsState[1];
				var updateDims = function (dim, value) {
					var next = Object.assign({}, dims);
					next[dim] = String(value || "");
					SP_TPL_FILTER_MEMORY = next;
					setDims(next);
				};
				var clearDims = function () {
					var next = { industry: "", style: "", color: "", scenario: "" };
					SP_TPL_FILTER_MEMORY = next;
					setDims(next);
				};

				var needle = String(query || "").trim().toLowerCase();
				var hasDims = Boolean(dims.industry || dims.style || dims.color || dims.scenario);
				var builtinItems = (filter === "user" ? [] : builtin)
					.filter(function (item) { return matches(item, needle); })
					.filter(function (item) { return builtinFilterMatches(item, dims); });
				var userItems = (filter === "builtin" ? [] : user).filter(function (item) { return matches(item, needle); });
				var userPackItems = (filter === "builtin" ? [] : packs).filter(function (item) { return matches(item, needle); });
				var dimOptions = builtinFilterOptions(builtin);

				/** 一个维度下拉：空值 = t("tplFilterAny")；data-dim 供测试锚定。 */
				var dimSelect = function (dim, label, options) {
					if (!options || options.length === 0) return null;
					return React.createElement("label", { className: "sp-tpl-dim", key: dim },
						React.createElement("span", { className: "sp-tpl-dim-label" }, label),
						React.createElement("select", {
							className: "sp-select sp-tpl-dim-select", "data-dim": dim, value: String(dims[dim] || ""),
							onChange: function (event) { updateDims(dim, String((event.target && event.target.value) || "")); },
						},
							React.createElement("option", { value: "" }, t("tplFilterAny")),
							options.map(function (value) {
								var text = dim === "color" ? t(SP_COLOR_KEYS[value] || "tplColorNeutral") : String(value);
								return React.createElement("option", { key: value, value: value }, text);
							}),
						),
					);
				};

				var filterButton = function (value, label) {
					return React.createElement("button", {
						key: value === "" ? "all" : value,
						type: "button",
						className: "sp-btn" + (filter === value ? " sp-btn-primary" : ""),
						"aria-pressed": filter === value,
						onClick: function () { setFilter(value); },
					}, label);
				};

				if (preview) {
					if (preview.mode === "sample") {
						var previewTotal = Math.max(1, Number(preview.item && preview.item.samplePages) || 1);
						return makeSampleView(t, {
							item: preview.item, page: preview.page, total: previewTotal,
							onBack: function () { setPreview(null); },
							onPage: function (p) { setPreview({ mode: "sample", item: preview.item, page: p }); },
						})({});
					}
					return makeLayoutView(t, {
						item: preview.item, index: preview.index, total: builtinLayoutSheets(preview.item).length,
						onBack: function () { setPreview(null); },
						onIndex: function (i) { setPreview({ mode: "layouts", item: preview.item, index: i }); },
					})({});
				}
				return React.createElement("div", { className: "sp-tpl-picker" },
					React.createElement("div", { className: "sp-tpl-head" },
						React.createElement("span", { className: "sp-tpl-title" }, t("tplPickerTitle")),
						React.createElement("button", {
							type: "button", className: "sp-btn sp-tpl-close",
							onClick: function () { onClose(); },
						}, t("cancel")),
					),
					React.createElement("div", { className: "sp-tpl-toolbar" },
						React.createElement("div", { className: "sp-tpl-filter" },
							filterButton("", t("tplFilterAll")),
							filterButton("builtin", t("tplFilterBuiltin")),
							filterButton("user", t("tplFilterUser")),
						),
						React.createElement("input", {
							className: "sp-input sp-tpl-search", type: "text",
							placeholder: t("tplSearch"), value: query,
							onChange: function (event) { setQuery(event.target.value); },
						}),
					),
					React.createElement("div", { className: "sp-tpl-dims" },
						dimSelect("industry", t("tplFilterIndustry"), dimOptions.industries),
						dimSelect("style", t("tplFilterStyle"), dimOptions.styles),
						dimSelect("color", t("tplFilterColor"), dimOptions.colors),
						dimSelect("scenario", t("tplFilterScenario"), dimOptions.scenarios),
						hasDims ? React.createElement("button", {
							type: "button", className: "sp-btn sp-tpl-dims-clear",
							onClick: clearDims,
						}, t("tplFilterClear")) : null,
					),
					// 四维筛选空态：内置组有数据但被筛光 → 显式文案 + 清除入口
					(filter !== "user" && builtin.length > 0 && builtinItems.length === 0 && !(hasDims === false && needle !== ""))
						? React.createElement("div", { className: "sp-tpl-filter-empty" },
							React.createElement("p", { className: "sp-hint" }, t("tplFilterEmpty")),
							React.createElement("button", {
								type: "button", className: "sp-btn sp-tpl-filter-clear",
								onClick: function () { clearDims(); },
							}, t("tplFilterClear")),
						)
						: null,
					groupOf("builtin", builtinItems, function (item) { setPreview({ mode: "layouts", item: item, index: 0 }); }, null, copyInfo.id, onCopyBuiltin),
					groupOf("user", userItems, null,
						userPackItems.map(function (item) { return cardOf(item, "custom", null, copyInfo.id, onCopyBuiltin); })),
					(copyInfo.error !== "" || copyInfo.msg !== "")
						? React.createElement("p", {
							className: copyInfo.error !== "" ? "sp-tpl-copy-error" : "sp-hint",
						}, copyInfo.error !== "" ? copyInfo.error : copyInfo.msg)
						: null,
					// 四态之三/之四：明确「不使用模板」与「跟随默认模板」是**两个**选项
					React.createElement("div", { className: "sp-tpl-foot" },
						React.createElement("button", {
							type: "button", className: "sp-btn sp-tpl-none",
							onClick: function () { onPick("none"); },
						}, t("tplNone")),
						React.createElement("span", { className: "sp-hint" }, t("tplNoneHint")),
						React.createElement("button", {
							type: "button", className: "sp-btn sp-tpl-follow",
							onClick: function () { onPick(""); },
						}, t("tplFollow")),
						React.createElement("span", { className: "sp-hint" }, t("tplFollowHint")),
						React.createElement("button", {
							type: "button", className: "sp-btn sp-tpl-manage", title: t("tplManage"),
							onClick: function () { onClose(); },
						}, t("tplManage")),
					),
				);
			}
			return TemplatePicker;
		}

		/* ── 模板列表（含行内重命名）────────────────────────── */

		function TemplateList(props) {
			var t = props.t;
			var templates = props.data.templates || [];
			var defaultId = props.data.defaultTemplate;

			if (templates.length === 0) {
				return React.createElement("div", { className: "sp-set-group-hint", style: { padding: "8px 2px" } }, t("empty"));
			}

			var rows = templates.map(function (item) {
				var isDefault = item.id === defaultId;
				var isEditing = props.editingId === item.id;
				var children = [
					// 菜单式行：标题/描述在左、操作按钮在右、细分隔线
					React.createElement("div", { key: "row", className: "sp-set-row" },
						React.createElement("div", { className: "sp-set-row-text" },
							React.createElement("div", { className: "sp-set-row-title" },
								item.name,
								isDefault ? React.createElement("span", { className: "sp-set-group-count", style: { marginLeft: 8 } }, t("defaultBadge")) : null,
							),
							React.createElement("div", { className: "sp-set-row-desc" },
								(item.description ? item.description + " · " : "") + formatSize(item.size) + " · " + formatDate(item.uploadedAt),
							),
						),
						React.createElement("div", { className: "sp-set-row-control" },
							React.createElement("button", { className: "sp-set-btn", disabled: props.busy, onClick: function () { props.onSetDefault(isDefault ? null : item.id); } },
								isDefault ? t("unsetDefault") : t("setDefault")),
							React.createElement("button", { className: "sp-set-btn", disabled: props.busy, onClick: function () { props.onEditStart(item); } }, t("rename")),
							typeof props.onConvert === "function" ? React.createElement("button", {
								className: "sp-set-btn sp-tpl-convert", disabled: props.busy,
								onClick: function () { props.onConvert(item); },
							}, t("packConvert")) : null,
							React.createElement("button", { className: "sp-set-btn sp-set-btn-danger", disabled: props.busy, onClick: function () { props.onDelete(item); } }, t("delete")),
						),
					),
				];
				if (isEditing) {
					children.push(React.createElement("div", { key: "edit", className: "sp-set-row", style: { borderBottom: "none", flexDirection: "column", alignItems: "stretch", gap: 8, paddingBottom: 8 } },
						React.createElement("div", { className: "sp-set-row" },
							React.createElement("div", { className: "sp-set-row-text" },
								React.createElement("div", { className: "sp-set-row-title" }, t("renameName")),
							),
							React.createElement("div", { className: "sp-set-row-control" },
								React.createElement("input", {
									className: "sp-set-input",
									value: props.editDraft.name,
									onChange: function (e) { props.setEditDraft({ name: e.target.value, description: props.editDraft.description }); },
								}),
							),
						),
						React.createElement("div", { className: "sp-set-row" },
							React.createElement("div", { className: "sp-set-row-text" },
								React.createElement("div", { className: "sp-set-row-title" }, t("renameDesc")),
							),
							React.createElement("div", { className: "sp-set-row-control" },
								React.createElement("input", {
									className: "sp-set-input",
									value: props.editDraft.description,
									onChange: function (e) { props.setEditDraft({ name: props.editDraft.name, description: e.target.value }); },
								}),
							),
						),
						React.createElement("div", { className: "sp-set-row", style: { borderBottom: "none", paddingBottom: 0 } },
							React.createElement("div", { className: "sp-set-row-text" }),
							React.createElement("div", { className: "sp-set-row-control" },
								React.createElement("button", { className: "sp-set-btn sp-set-btn-primary", disabled: props.busy, onClick: props.onEditSave }, t("save")),
								React.createElement("button", { className: "sp-set-btn", disabled: props.busy, onClick: props.onEditCancel }, t("cancel")),
							),
						),
					));
				}
				return React.createElement("div", { key: item.id, style: { display: "contents" } }, children);
			});

			return React.createElement("div", { style: { display: "flex", flexDirection: "column" } }, rows);
		}

		/* ── 上传表单（菜单式行）───────────────────────────── */

		function UploadForm(props) {
			var t = props.t;
			return React.createElement("form", {
				className: "sp-set-group",
				onSubmit: function (e) { e.preventDefault(); props.onSubmit(); },
			},
				React.createElement("div", { className: "sp-set-group-head" }, t("upload")),
				React.createElement("p", { className: "sp-set-group-hint" }, t("uploadHint")),
				React.createElement("div", { className: "sp-set-row" },
					React.createElement("div", { className: "sp-set-row-text" },
						React.createElement("div", { className: "sp-set-row-title" }, t("chooseFile")),
					),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("input", { type: "file", accept: ".pptx", className: "sp-set-input", ref: props.fileRef }),
					),
				),
				React.createElement("div", { className: "sp-set-row" },
					React.createElement("div", { className: "sp-set-row-text" },
						React.createElement("div", { className: "sp-set-row-title" }, t("nameLabel")),
						React.createElement("div", { className: "sp-set-row-desc" }, t("namePlaceholder")),
					),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("input", {
							className: "sp-set-input", placeholder: t("namePlaceholder"),
							value: props.form.name,
							onChange: function (e) { props.setForm({ name: e.target.value, description: props.form.description }); },
						}),
					),
				),
				React.createElement("div", { className: "sp-set-row" },
					React.createElement("div", { className: "sp-set-row-text" },
						React.createElement("div", { className: "sp-set-row-title" }, t("descLabel")),
						React.createElement("div", { className: "sp-set-row-desc" }, t("descPlaceholder")),
					),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("input", {
							className: "sp-set-input", placeholder: t("descPlaceholder"),
							value: props.form.description,
							onChange: function (e) { props.setForm({ name: props.form.name, description: e.target.value }); },
						}),
					),
				),
				React.createElement("div", { className: "sp-set-row", style: { borderBottom: "none", paddingBottom: 8 } },
					React.createElement("div", { className: "sp-set-row-text" }),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("button", { className: "sp-set-btn sp-set-btn-primary", disabled: props.busy, onClick: props.onSubmit },
							props.busy && props.uploading ? t("uploading") : t("uploadBtn")),
					),
				),
			);
		}

		/* ── 偏好表单（菜单式行）───────────────────────────── */

		function PrefsForm(props) {
			var t = props.t;
			var p = props.draft;
			return React.createElement("form", {
				className: "sp-set-group",
				onSubmit: function (e) { e.preventDefault(); props.onSave(); },
			},
				React.createElement("div", { className: "sp-set-group-head" }, t("prefs")),
				React.createElement("p", { className: "sp-set-group-hint" }, t("prefsHint")),
				React.createElement("div", { className: "sp-set-row" },
					React.createElement("div", { className: "sp-set-row-text" },
						React.createElement("div", { className: "sp-set-row-title" }, t("defaultFormat")),
					),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("select", {
							className: "sp-set-select", value: p.defaultFormat,
							onChange: function (e) { props.setDraft(Object.assign({}, p, { defaultFormat: e.target.value })); },
						},
							React.createElement("option", { value: "ask" }, t("defaultFormatAsk")),
							React.createElement("option", { value: "pptx" }, t("defaultFormatPptx")),
							React.createElement("option", { value: "html" }, t("defaultFormatHtml")),
						),
					),
				),
				React.createElement("div", { className: "sp-set-row" },
					React.createElement("div", { className: "sp-set-row-text" },
						React.createElement("div", { className: "sp-set-row-title" }, t("renderReview")),
					),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("select", {
							className: "sp-set-select", value: p.renderReview,
							onChange: function (e) { props.setDraft(Object.assign({}, p, { renderReview: e.target.value })); },
						},
							React.createElement("option", { value: "deliverable-only" }, t("reviewDeliverable")),
							React.createElement("option", { value: "always" }, t("reviewAlways")),
							React.createElement("option", { value: "off" }, t("reviewOff")),
						),
					),
				),
				React.createElement("div", { className: "sp-set-row" },
					React.createElement("div", { className: "sp-set-row-text" },
						React.createElement("div", { className: "sp-set-row-title" }, t("outputDir")),
						React.createElement("div", { className: "sp-set-row-desc" }, t("outputDirPlaceholder")),
					),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("input", {
							className: "sp-set-input", placeholder: t("outputDirPlaceholder"),
							value: p.outputDir,
							onChange: function (e) { props.setDraft(Object.assign({}, p, { outputDir: e.target.value })); },
						}),
					),
				),
				React.createElement("div", { className: "sp-set-row" },
					React.createElement("div", { className: "sp-set-row-text" },
						React.createElement("div", { className: "sp-set-row-title" }, t("styleNotes")),
						React.createElement("div", { className: "sp-set-row-desc" }, t("styleNotesPlaceholder")),
					),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("textarea", {
							className: "sp-set-textarea", placeholder: t("styleNotesPlaceholder"),
							value: p.styleNotes,
							onChange: function (e) { props.setDraft(Object.assign({}, p, { styleNotes: e.target.value })); },
						}),
					),
				),
				React.createElement("div", { className: "sp-set-row", style: { borderBottom: "none", paddingBottom: 8 } },
					React.createElement("div", { className: "sp-set-row-text" }),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("button", { className: "sp-set-btn sp-set-btn-primary", disabled: props.busy, onClick: props.onSave }, t("save")),
					),
				),
			);
		}

		/* ── 用户模板包（v2.3.1）：审校纯函数 / 审校视图 / 设置页分组 ── */

		/**
		 * 审校草稿 → packs.patch 负载（纯函数，测试直测）。
		 * 只带相对 review 有变化的字段：palette/typography 只带变更键；locks 全量
		 * 替换（按 editable.lockFields 顺序）；slots 只带变更槽位的变更字段。
		 */
		function buildPackPatchFromReviewDraft(review, draft) {
			var base = review || {};
			var d = draft || {};
			var patch = {};
			var pack = base.pack || {};
			if (typeof d.name === "string" && d.name !== pack.name) patch.name = d.name;
			if (typeof d.description === "string" && d.description !== pack.description) patch.description = d.description;
			var paletteEdits = {};
			var paletteKeys = (base.editable && base.editable.paletteKeys) || Object.keys(base.palette || {});
			paletteKeys.forEach(function (key) {
				var next = d.palette && d.palette[key];
				if (typeof next === "string" && next !== "" && next !== (base.palette || {})[key]) paletteEdits[key] = next;
			});
			if (Object.keys(paletteEdits).length > 0) patch.palette = paletteEdits;
			var typographyEdits = {};
			["heading", "body", "cjkFallback"].forEach(function (key) {
				var next = d.typography && d.typography[key];
				if (typeof next === "string" && next !== "" && next !== (base.typography || {})[key]) typographyEdits[key] = next;
			});
			if (Object.keys(typographyEdits).length > 0) patch.typography = typographyEdits;
			var lockFields = (base.editable && base.editable.lockFields) || [];
			var checkedLocks = Array.isArray(d.locks) ? d.locks : [];
			patch.locks = lockFields.filter(function (field) { return checkedLocks.indexOf(field) !== -1; });
			var slotEdits = [];
			(base.framework || []).forEach(function (frame) {
				(frame.slots || []).forEach(function (slot) {
					var edit = d.slots && d.slots[slot.id];
					if (!edit) return;
					var entry = { id: slot.id };
					var changed = false;
					if (typeof edit.name === "string" && edit.name !== slot.name) { entry.name = edit.name; changed = true; }
					if (edit.maxChars !== undefined && edit.maxChars !== null && String(edit.maxChars) !== ""
						&& Number(edit.maxChars) !== Number(slot.maxChars)) { entry.maxChars = Number(edit.maxChars); changed = true; }
					if (Boolean(edit.required) !== Boolean(slot.required)) { entry.required = Boolean(edit.required); changed = true; }
					if (changed) slotEdits.push(entry);
				});
			});
			if (slotEdits.length > 0) patch.slots = slotEdits;
			return patch;
		}

		/**
		 * 审校视图（设置页覆盖层）：名称/描述、调色板、对比度、字体、锁定项、
		 * 框架页逐槽位编辑；保存（packs.patch）/ 校验（packs.verify）/ 关闭。
		 * api 可注入（测试记录调用）；busy 禁用全部操作，错误显式显示。
		 */
		function makePackReviewView(t, options) {
			var opts = options || {};
			var apiFn = typeof opts.api === "function" ? opts.api : api;
			var onClose = typeof opts.onClose === "function" ? opts.onClose : function () {};
			var onSaved = typeof opts.onSaved === "function" ? opts.onSaved : null;

			function PackReviewView(props) {
				var initial = (props && props.review) || opts.review || { pack: {}, palette: {}, typography: {}, locks: [], framework: [], editable: {} };
				var reviewState = React.useState(initial);
				var review = reviewState[0], setReview = reviewState[1];
				var nameState = React.useState(String((review.pack && review.pack.name) || ""));
				var name = nameState[0], setName = nameState[1];
				var descState = React.useState(String((review.pack && review.pack.description) || ""));
				var description = descState[0], setDescription = descState[1];
				var paletteEditsState = React.useState({});
				var paletteEdits = paletteEditsState[0], setPaletteEdits = paletteEditsState[1];
				var typoEditsState = React.useState({});
				var typoEdits = typoEditsState[0], setTypoEdits = typoEditsState[1];
				var locksState = React.useState(Array.isArray(review.locks) ? review.locks.slice() : []);
				var locks = locksState[0], setLocks = locksState[1];
				var slotsEditsState = React.useState({});
				var slotsEdits = slotsEditsState[0], setSlotsEdits = slotsEditsState[1];
				var busyState = React.useState(false);
				var busy = busyState[0], setBusy = busyState[1];
				var msgState = React.useState({ ok: "", err: "" });
				var msg = msgState[0], setMsg = msgState[1];
				var verifyState = React.useState(null);
				var verify = verifyState[0], setVerify = verifyState[1];

				var resetToBaseline = function (next) {
					setName(String((next.pack && next.pack.name) || ""));
					setDescription(String((next.pack && next.pack.description) || ""));
					setPaletteEdits({});
					setTypoEdits({});
					setLocks(Array.isArray(next.locks) ? next.locks.slice() : []);
					setSlotsEdits({});
				};

				var draft = {
					name: name,
					description: description,
					palette: paletteEdits,
					typography: typoEdits,
					locks: locks,
					slots: slotsEdits,
				};

				var onSave = function () {
					var patch = buildPackPatchFromReviewDraft(review, draft);
					setBusy(true); setMsg({ ok: "", err: "" }); setVerify(null);
					apiFn("packs.patch", { id: (review.pack && review.pack.id) || "", patch: patch })
						.then(function (value) {
							var next = value && value.review ? value.review : review;
							setReview(next);
							resetToBaseline(next);
							setMsg({ ok: t("packSaved"), err: "" });
							if (onSaved) onSaved(next);
						})
						.catch(function (error) { setMsg({ ok: "", err: String((error && error.message) || error) }); })
						.then(function () { setBusy(false); });
				};

				var onVerify = function () {
					setBusy(true); setMsg({ ok: "", err: "" }); setVerify(null);
					apiFn("packs.verify", { id: (review.pack && review.pack.id) || "" })
						.then(function (value) { setVerify(value && value.verify ? value.verify : null); })
						.catch(function (error) { setMsg({ ok: "", err: String((error && error.message) || error) }); })
						.then(function () { setBusy(false); });
				};

				var pack = review.pack || {};
				var paletteKeys = (review.editable && review.editable.paletteKeys) || Object.keys(review.palette || {});
				var lockFields = (review.editable && review.editable.lockFields) || [];
				var ratios = (review.contrast && review.contrast.ratios) || {};
				var typography = review.typography || {};
				var editSlotOf = function (slot) {
					var edit = slotsEdits[slot.id] || {};
					return {
						name: edit.name !== undefined ? edit.name : String(slot.name || ""),
						maxChars: edit.maxChars !== undefined ? edit.maxChars : String(slot.maxChars === undefined ? "" : slot.maxChars),
						required: edit.required !== undefined ? Boolean(edit.required) : Boolean(slot.required),
					};
				};
				var updateSlot = function (slot, patchSlot) {
					setSlotsEdits(Object.assign({}, slotsEdits, (function () {
						var next = {}; next[slot.id] = Object.assign({}, editSlotOf(slot), patchSlot); return next;
					})()));
				};

				return React.createElement("div", { className: "sp-pack-review" },
					React.createElement("div", { className: "sp-pack-review-head" },
						React.createElement("span", { className: "sp-pack-review-title" }, t("packReviewTitle")),
						React.createElement("span", { className: "sp-pack-badge" },
							t(pack.kind === "converted" ? "packKindConverted" : "packKindCopy")),
						React.createElement("span", { className: "sp-pack-badge" }, t(pack.darkMode ? "tplDark" : "tplLight")),
						React.createElement("span", { className: "sp-pack-badge" }, t("tplLayoutCount", { n: Number(pack.layouts) || 0 })),
						React.createElement("span", { className: "sp-pack-slot-readonly" }, String(pack.id || "")),
					),
					msg.err !== "" ? React.createElement("p", { className: "sp-pack-review-msg-err" }, msg.err) : null,
					msg.ok !== "" ? React.createElement("p", { className: "sp-pack-review-msg-ok" }, msg.ok) : null,
					// 名称 / 描述
					React.createElement("div", { className: "sp-pack-section" },
						React.createElement("label", { className: "sp-pack-section-title" }, t("packNameLabel")),
						React.createElement("input", {
							className: "sp-input sp-pack-name-input", type: "text", value: name, disabled: busy,
							onChange: function (event) { setName(event.target.value); },
						}),
						React.createElement("label", { className: "sp-pack-section-title" }, t("packDescLabel")),
						React.createElement("input", {
							className: "sp-input sp-pack-desc-input", type: "text", value: description, disabled: busy,
							onChange: function (event) { setDescription(event.target.value); },
						}),
					),
					// 调色板：色块 + hex + 键名
					React.createElement("div", { className: "sp-pack-section" },
						React.createElement("span", { className: "sp-pack-section-title" }, t("packPalette")),
						paletteKeys.map(function (key) {
							var value = paletteEdits[key] !== undefined ? paletteEdits[key] : String((review.palette || {})[key] || "#000000");
							return React.createElement("div", { className: "sp-pack-palette-row", key: key },
								React.createElement("input", {
									className: "sp-pack-color", type: "color", value: value, disabled: busy,
									"data-palette-key": key,
									onChange: function (event) {
										var nextEdits = Object.assign({}, paletteEdits);
										nextEdits[key] = event.target.value; setPaletteEdits(nextEdits);
									},
								}),
								React.createElement("input", {
									className: "sp-input sp-pack-hex", type: "text", value: value, disabled: busy,
									"data-palette-hex": key,
									onChange: function (event) {
										var nextEdits = Object.assign({}, paletteEdits);
										nextEdits[key] = event.target.value; setPaletteEdits(nextEdits);
									},
								}),
								React.createElement("span", null, key),
							);
						}),
					),
					// 对比度：逐项比率 + PASS/WARN（≥4.5）
					React.createElement("div", { className: "sp-pack-section" },
						React.createElement("span", { className: "sp-pack-section-title" }, t("packContrast")),
						Object.keys(ratios).map(function (key) {
							var ratio = Number(ratios[key]);
							var pass = ratio >= 4.5;
							return React.createElement("div", { className: "sp-pack-contrast-row", key: key },
								React.createElement("span", null, key + " = " + String(ratios[key])),
								React.createElement("span", { className: pass ? "sp-pack-contrast-pass" : "sp-pack-contrast-warn" },
									pass ? t("packPass") : t("packWarn")),
							);
						}),
					),
					// 字体
					React.createElement("div", { className: "sp-pack-section" },
						React.createElement("span", { className: "sp-pack-section-title" }, t("packTypography")),
						[["heading", "packFontHeading"], ["body", "packFontBody"], ["cjkFallback", "packFontCjk"]].map(function (pair) {
							var key = pair[0];
							var value = typoEdits[key] !== undefined ? typoEdits[key] : String(typography[key] || "");
							return React.createElement("div", { className: "sp-pack-font-row", key: key },
								React.createElement("span", null, t(pair[1])),
								React.createElement("input", {
									className: "sp-input", type: "text", value: value, disabled: busy,
									"data-font": key,
									onChange: function (event) {
										var nextEdits = Object.assign({}, typoEdits);
										nextEdits[key] = event.target.value; setTypoEdits(nextEdits);
									},
								}),
							);
						}),
					),
					// 锁定项：勾选 = 在 locks 数组
					React.createElement("div", { className: "sp-pack-section" },
						React.createElement("span", { className: "sp-pack-section-title" }, t("packLocks")),
						React.createElement("span", { className: "sp-pack-slot-readonly" }, t("packLockHint")),
						lockFields.map(function (field) {
							var checked = locks.indexOf(field) !== -1;
							return React.createElement("label", { className: "sp-pack-lock", key: field },
								React.createElement("input", {
									type: "checkbox", className: "sp-pack-lock-check", checked: checked, disabled: busy,
									"data-lock": field,
									onChange: function (event) {
										setLocks(event.target.checked
											? locks.concat([field])
											: locks.filter(function (item) { return item !== field; }));
									},
								}),
								field,
							);
						}),
					),
					// 页头槽位（只读）+ 内容槽位数
					React.createElement("div", { className: "sp-pack-section" },
						React.createElement("span", { className: "sp-pack-section-title" }, t("packHeaderSlots")),
						(review.header || []).map(function (slot) {
							return React.createElement("div", { className: "sp-pack-slot-row", key: slot.name },
								React.createElement("span", null, String(slot.name || "")),
								React.createElement("span", { className: "sp-pack-slot-readonly" },
									t("packSlotMaxChars") + " " + String(slot.maxChars === undefined ? "—" : slot.maxChars)
									+ (slot.optional ? " · optional" : "")),
							);
						}),
						React.createElement("span", { className: "sp-pack-slot-readonly" },
							t("packContentSlots") + "：" + String(review.contentSlotsTotal === undefined ? 0 : review.contentSlotsTotal)),
					),
					// 框架页：缩略图 + 逐槽位编辑（fontSize/placeholder 只读）
					React.createElement("div", { className: "sp-pack-section" },
						React.createElement("span", { className: "sp-pack-section-title" }, t("packFramework")),
						(review.framework || []).map(function (frame) {
							return React.createElement("div", { className: "sp-pack-frame", key: frame.role },
								React.createElement("div", { className: "sp-pack-frame-head" },
									frame.thumb ? React.createElement("img", {
										className: "sp-pack-frame-img", src: String(frame.thumb), alt: "",
										onError: function (event) {
											var img = event && event.currentTarget;
											if (img && img.style) img.style.display = "none";
										},
									}) : null,
									React.createElement("span", { className: "sp-tpl-source" }, String(frame.role || "")),
								),
								(frame.slots || []).map(function (slot) {
									var edit = editSlotOf(slot);
									return React.createElement("div", { className: "sp-pack-slot-row", key: slot.id },
										React.createElement("span", null, t("packSlotName")),
										React.createElement("input", {
											className: "sp-pack-slot-name", type: "text", value: edit.name, disabled: busy,
											"data-slot-id": slot.id, "data-slot-field": "name",
											onChange: function (event) { updateSlot(slot, { name: event.target.value }); },
										}),
										React.createElement("span", null, t("packSlotMaxChars")),
										React.createElement("input", {
											className: "sp-pack-slot-max", type: "number", value: edit.maxChars, disabled: busy,
											"data-slot-id": slot.id, "data-slot-field": "maxChars",
											onChange: function (event) { updateSlot(slot, { maxChars: event.target.value }); },
										}),
										React.createElement("label", { className: "sp-pack-lock" },
											React.createElement("input", {
												type: "checkbox", checked: edit.required, disabled: busy,
												"data-slot-id": slot.id, "data-slot-field": "required",
												onChange: function (event) { updateSlot(slot, { required: event.target.checked }); },
											}),
											t("packSlotRequired"),
										),
										React.createElement("span", { className: "sp-pack-slot-readonly" },
											t("packSlotFontSize") + " " + String(slot.fontSize === undefined ? "—" : slot.fontSize)
											+ " · " + t("packSlotPlaceholder") + " " + String(slot.placeholder || "—")),
									);
								}),
							);
						}),
					),
					verify ? React.createElement("p", { className: "sp-pack-review-msg-ok" },
						t("packVerifyFormat", {
							status: String(verify.status || "—"),
							f: Number(verify.fatalCount) || 0,
							w: Number(verify.warningCount) || 0,
						})) : null,
					React.createElement("div", { className: "sp-pack-review-foot" },
						React.createElement("button", {
							type: "button", className: "sp-set-btn sp-set-btn-primary sp-pack-save",
							disabled: busy, onClick: onSave,
						}, busy ? t("packSaving") : t("save")),
						React.createElement("button", {
							type: "button", className: "sp-set-btn sp-pack-verify",
							disabled: busy, onClick: onVerify,
						}, t("packVerifyBtn")),
						React.createElement("button", {
							type: "button", className: "sp-set-btn sp-pack-close",
							disabled: busy, onClick: onClose,
						}, t("packClose")),
					),
				);
			}
			return PackReviewView;
		}

		/**
		 * 设置页「自定义模板包」分组：上方从内置模板复制（select + 复制），下方
		 * 逐包行（kind 徽标 / 描述 / 版式数 / 深浅色）+ 审校/删除行操作；空态提示。
		 */
		function UserPacksGroup(props) {
			var t = props.t;
			var packs = props.packs || [];
			var builtin = props.builtin || [];
			return React.createElement("div", { className: "sp-set-group" },
				React.createElement("div", { className: "sp-set-group-head" },
					t("packsGroup"),
					React.createElement("span", { className: "sp-set-group-count" }, String(packs.length)),
				),
				React.createElement("p", { className: "sp-set-group-hint" }, t("packsGroupHint")),
				React.createElement("div", { className: "sp-set-row" },
					React.createElement("div", { className: "sp-set-row-text" },
						React.createElement("div", { className: "sp-set-row-title" }, t("packsCopyFrom")),
					),
					React.createElement("div", { className: "sp-set-row-control" },
						React.createElement("select", {
							className: "sp-set-select sp-packs-copy-select",
							ref: props.selectRef, disabled: props.busy || builtin.length === 0,
						},
							builtin.map(function (item) {
								return React.createElement("option", { key: item.id, value: item.id }, String(item.name || item.id));
							}),
						),
						React.createElement("button", {
							className: "sp-set-btn sp-set-btn-primary sp-packs-copy",
							disabled: props.busy || builtin.length === 0, onClick: props.onCopy,
						}, t("packsCopyGo")),
					),
				),
				packs.length === 0
					? React.createElement("p", { className: "sp-set-group-hint", style: { padding: "8px 2px" } }, t("packsEmpty"))
					: packs.map(function (item) {
						return React.createElement("div", { className: "sp-set-row", key: item.id },
							React.createElement("div", { className: "sp-set-row-text" },
								React.createElement("div", { className: "sp-set-row-title" },
									String(item.name || item.id),
									React.createElement("span", { className: "sp-pack-kind", style: { marginLeft: 8 } },
										t(item.kind === "converted" ? "packKindConverted" : "packKindCopy")),
								),
								item.description ? React.createElement("div", { className: "sp-set-row-desc" }, String(item.description)) : null,
								React.createElement("div", { className: "sp-pack-meta" },
									t("tplLayoutCount", { n: Number(item.layoutCount) || 0 })
									+ " · " + t(item.darkMode ? "tplDark" : "tplLight")),
							),
							React.createElement("div", { className: "sp-set-row-control" },
								React.createElement("button", {
									className: "sp-set-btn sp-pack-review-btn", disabled: props.busy,
									onClick: function () { props.onReview(item); },
								}, t("packReview")),
								React.createElement("button", {
									className: "sp-set-btn sp-set-btn-danger sp-pack-delete-btn", disabled: props.busy,
									onClick: function () { props.onDelete(item); },
								}, t("delete")),
							),
						);
					}),
			);
		}

		/* ── 设置页主组件（无状态渲染 + 有状态容器）────────── */

		function PptsSectionView(props) {
			var t = props.t;
			var data = props.data || { templates: [], defaultTemplate: null };
			return React.createElement("div", { className: "sp-set" },
				// 头部：插件名 + 刷新按钮（对齐 SideCardSection versionBadge 配方）
				React.createElement("div", { className: "sp-set-version" },
					React.createElement("span", null, t("title")),
					React.createElement("div", { style: { flex: 1 } }),
					React.createElement("button", { className: "sp-set-btn", disabled: props.busy, onClick: props.onRefresh }, t("refresh")),
				),
				React.createElement("p", { className: "sp-set-intro" }, t("intro")),
				props.message ? React.createElement("div", { className: "sp-set-msg sp-set-msg-ok" }, props.message) : null,
				props.error ? React.createElement("div", { className: "sp-set-msg sp-set-msg-err" }, props.error) : null,
				// 分组卡片1：模板管理（菜单式行）
				React.createElement("div", { className: "sp-set-group" },
					React.createElement("div", { className: "sp-set-group-head" },
						t("templates"),
						React.createElement("span", { className: "sp-set-group-count" }, String((data.templates || []).length)),
					),
					React.createElement("div", { className: "sp-set-group-hint" },
						t("defaultTemplateLabel") + ": " + (props.defaultName || t("none"))),
				React.createElement(TemplateList, {
					t: t, data: data, busy: props.busy,
					editingId: props.editingId, editDraft: props.editDraft, setEditDraft: props.setEditDraft,
					onEditStart: props.onEditStart, onEditSave: props.onEditSave, onEditCancel: props.onEditCancel,
					onSetDefault: props.onSetDefault, onDelete: props.onDelete,
					onConvert: props.onConvert,
				}),
				),
				// 分组卡片2：上传模板（菜单式行）
				React.createElement(UploadForm, {
					t: t, busy: props.busy, uploading: props.uploading,
					form: props.uploadForm, setForm: props.setUploadForm,
					fileRef: props.fileRef, onSubmit: props.onUpload,
				}),
				// 分组卡片3：偏好设置（菜单式行）
				React.createElement(PrefsForm, {
					t: t, busy: props.busy,
					draft: props.prefsDraft, setDraft: props.setPrefsDraft, onSave: props.onSavePrefs,
				}),
				// 分组卡片4：自定义模板包（v2.3.1）
				React.createElement(UserPacksGroup, {
					t: t, busy: props.busy,
					packs: props.userPacks || [], builtin: props.builtinTemplates || [],
					selectRef: props.packSelectRef,
					onCopy: props.onCopyPack, onReview: props.onReviewPack, onDelete: props.onDeletePack,
				}),
				// 审校覆盖层：state review → 设置页内全宽卡片（面板红线禁 fixed 容器）
				props.review ? React.createElement(makePackReviewView(t, {
					review: props.review,
					onClose: props.onReviewClose,
					onSaved: props.onReviewSaved,
				}), { review: props.review }) : null,
			);
		}

		/**
		 * 有状态容器：数据获取、操作编排、本地表单草稿。
		 * 所有 host 交互走 api()；操作成功后统一 refresh()，失败落 error 横幅。
		 */
		function makeStatefulComponent(t) {
			var defaults = { defaultFormat: "ask", renderReview: "deliverable-only", outputDir: "", styleNotes: "" };

			function Stateful(renderProps) {
				var dataState = React.useState(null);
				var data = dataState[0], setData = dataState[1];
				var msgState = React.useState({ ok: "", err: "" });
				var msg = msgState[0], setMsg = msgState[1];
				var busyState = React.useState(false);
				var busy = busyState[0], setBusy = busyState[1];
				var uploadingState = React.useState(false);
				var uploading = uploadingState[0], setUploading = uploadingState[1];
				var editState = React.useState({ id: null, name: "", description: "" });
				var editing = editState[0], setEditing = editState[1];
				var uploadState = React.useState({ name: "", description: "" });
				var uploadForm = uploadState[0], setUploadForm = uploadState[1];
				var prefsState = React.useState(defaults);
				var prefsDraft = prefsState[0], setPrefsDraft = prefsState[1];
				var fileRef = React.useRef(null);
				var packSelectRef = React.useRef(null);
				var reviewState = React.useState(null);
				var review = reviewState[0], setReview = reviewState[1];

				var flash = function (ok, err) { setMsg({ ok: ok || "", err: err || "" }); };

				var refresh = React.useCallback(function () {
					return api("templates.list").then(function (value) {
						setData(value);
						setPrefsDraft(Object.assign({}, defaults, value.prefs));
					});
				}, []);

				React.useEffect(function () {
					var alive = true;
					refresh().catch(function (e) { if (alive) flash("", String(e.message || e)); });
					return function () { alive = false; };
				}, [refresh]);

				var run = function (promise, okText) {
					setBusy(true);
					return promise.then(function () { flash(okText || t("saved")); })
						.catch(function (e) { flash("", String(e.message || e)); })
						.then(function () { return refresh(); })
						.then(function () { setBusy(false); })
						.catch(function () { setBusy(false); });
				};

				var onUpload = function () {
					var input = fileRef.current;
					var file = input && input.files && input.files[0];
					if (!file) { flash("", t("errPickFile")); return; }
					var name = uploadForm.name.trim();
					if (!name) { flash("", t("errPickName")); return; }
					var query = "?name=" + encodeURIComponent(name) + "&description=" + encodeURIComponent(uploadForm.description.trim());
					setBusy(true); setUploading(true);
					fetch(UPLOAD + query, { method: "POST", headers: { "content-type": "application/octet-stream" }, body: file })
						.then(function (response) { return response.text().then(function (text) {
							var payload;
							try { payload = text ? JSON.parse(text) : {}; } catch (e) { throw new Error("bad JSON (" + response.status + ")"); }
							if (payload && payload.ok) return payload.value;
							throw new Error(String((payload && payload.error && payload.error.message) || ("HTTP " + response.status)));
						}); })
						.then(function (record) {
							flash(t("uploaded", { name: record.name }));
							setUploadForm({ name: "", description: "" });
							if (input) input.value = "";
						})
						.catch(function (e) { flash("", String(e.message || e)); })
						.then(function () { return refresh(); })
						.then(function () { setBusy(false); setUploading(false); })
						.catch(function () { setBusy(false); setUploading(false); });
				};

				var onEditSave = function () {
					if (!editing.id) return;
					run(api("templates.rename", {
						id: editing.id,
						name: editing.name,
						description: editing.description,
					})).then(function () { setEditing({ id: null, name: "", description: "" }); });
				};

				var onDelete = function (item) {
					var text = t("deleteConfirm").replace("{name}", item.name);
					if (typeof window !== "undefined" && typeof window.confirm === "function" && !window.confirm(text)) return;
					run(api("templates.delete", { id: item.id }), t("deleted"));
				};

				var onSetDefault = function (id) {
					run(api("templates.setDefault", { id: id }), id ? t("defaultSet") : t("defaultCleared"));
				};

				// ── 用户模板包（v2.3.1）──
				var onReviewPack = function (item) {
					setBusy(true);
					api("packs.get", { id: item.id })
						.then(function (value) {
							if (value && value.review) setReview(value.review);
							else flash("", t("loadFailed"));
						})
						.catch(function (e) { flash("", String(e.message || e)); })
						.then(function () { setBusy(false); });
				};
				var onDeletePack = function (item) {
					var text = t("packDeleteConfirm", { name: item.name || item.id });
					if (typeof window !== "undefined" && typeof window.confirm === "function" && !window.confirm(text)) return;
					run(api("packs.delete", { id: item.id }), t("packDeleted"));
				};
				var onCopyPack = function () {
					var select = packSelectRef.current;
					var builtinId = select && select.value ? select.value : "";
					if (!builtinId) return;
					run(api("packs.copyBuiltin", { builtinId: builtinId }), t("packCopied", { name: builtinId }));
				};
				var onConvert = function (item) {
					setBusy(true);
					api("packs.fromTemplate", { templateId: item.id })
						.then(function (value) {
							flash(t("packConverted", { name: (value && value.review && value.review.pack && value.review.pack.name) || item.name }));
							if (value && value.review) setReview(value.review);
						})
						.catch(function (e) { flash("", String(e.message || e)); })
						.then(function () { return refresh(); })
						.then(function () { setBusy(false); })
						.catch(function () { setBusy(false); });
				};

				var onSavePrefs = function () {
					run(api("prefs.update", { patch: {
						defaultFormat: prefsDraft.defaultFormat,
						renderReview: prefsDraft.renderReview,
						outputDir: prefsDraft.outputDir.trim(),
						styleNotes: prefsDraft.styleNotes,
					} }));
				};

				var defaultName = "";
				if (data && data.defaultTemplate && data.templates) {
					for (var i = 0; i < data.templates.length; i += 1) {
						if (data.templates[i].id === data.defaultTemplate) { defaultName = data.templates[i].name; break; }
					}
				}

				return React.createElement(PptsSectionView, {
					t: t,
					data: data,
					busy: busy, uploading: uploading,
					message: msg.ok, error: msg.err,
					defaultName: defaultName,
					editingId: editing.id,
					editDraft: { name: editing.name, description: editing.description },
					setEditDraft: function (draft) { setEditing({ id: editing.id, name: draft.name, description: draft.description }); },
					onEditStart: function (item) { setEditing({ id: item.id, name: item.name, description: item.description }); },
					onEditSave: onEditSave,
					onEditCancel: function () { setEditing({ id: null, name: "", description: "" }); },
					onSetDefault: onSetDefault,
					onDelete: onDelete,
					onRefresh: function () { run(refresh()); },
					uploadForm: uploadForm, setUploadForm: setUploadForm,
					fileRef: fileRef, onUpload: onUpload,
					prefsDraft: prefsDraft, setPrefsDraft: setPrefsDraft, onSavePrefs: onSavePrefs,
					// 用户模板包（v2.3.1）
					userPacks: (data && data.userPacks) || [],
					builtinTemplates: (data && data.builtinTemplates) || [],
					packSelectRef: packSelectRef,
					onCopyPack: onCopyPack,
					onReviewPack: onReviewPack,
					onDeletePack: onDeletePack,
					onConvert: onConvert,
					review: review,
					onReviewClose: function () { setReview(null); },
					onReviewSaved: function () { refresh().catch(function () {}); },
				});
			}
			return Stateful;
		}

		/* ── 入口：注册 locale 字典 + settings.section + 任务面板 ──
		 * 历史沿革：0.1.5 前的独立工作台组件已拆为任务面板壳 + 视图（Plan 2b），
		 * 其专属样式与仅服务于它的草稿桥 v2 一并移除，会话投递统一走 sendToChatV4。 */

		var inject = ["slots", "locale", "sessions", "uiConversation", "uiWorkspace", "workspaces", "layout"];

		function apply(ctx) {
			var removeStyles = ensureStyles();
			if (removeStyles !== null && typeof ctx.effect === "function") {
				// 样式随插件 fiber 卸载回收（adopted sheet + <style> 标签双通道）
				ctx.effect(function () { return removeStyles; }, "dsh-super-ppts: styles");
			}
			if (ctx.locale && typeof ctx.locale.register === "function") {
				ctx.effect(function () {
					return ctx.locale.register(NS, { zh: zh, en: en });
				}, "dsh-super-ppts: section dictionaries");
			}

			var t = ctx.locale && typeof ctx.locale.bind === "function"
				? ctx.locale.bind(NS)
				: function (key, params) { return fill(zh[key] || en[key] || key, params); };
			// 可选模型目录（client-ui-model-selection 提供）；旧宿主/DSH 缺失时选择器隐藏。
			var modelService = null;
			var modelServicePromise = null;
			var modelServiceResolve = null;
			try {
				modelServicePromise = new Promise(function (resolve) { modelServiceResolve = resolve; });
			} catch (promiseError) { modelServicePromise = null; modelServiceResolve = null; }
			function adoptModelService(service) {
				if (modelService === null && service && typeof service.directoryFor === "function") {
					modelService = service;
					if (typeof modelServiceResolve === "function") modelServiceResolve(service);
				}
			}
			try { adoptModelService(typeof ctx.get === "function" ? ctx.get("modelDirectories") : null); } catch (modelError) { /* 无服务 */ }
			// 可选注入：宿主有 modelDirectories 时补上；缺失不阻塞插件（旧宿主/DSH 仍可用）。
			if (modelService === null && typeof ctx.inject === "function") {
				try {
					ctx.inject(["modelDirectories"], function (scope) {
						adoptModelService(scope && scope.modelDirectories ? scope.modelDirectories : null);
					});
				} catch (injectError) { /* 服务不可用：选择器隐藏 */ }
			}
			function readModelCatalog() {
				try {
					if (!modelService || !modelService.catalog) return null;
					return Promise.resolve(modelService.catalog.load()).then(function () {
						var snapshot = modelService.catalog.store.getSnapshot();
						return snapshot && snapshot.status === "ready" ? snapshot.value : null;
					}).catch(function () { return null; });
				} catch (catalogError) { return null; }
			}
			function modelCatalogList() {
				if (modelService !== null) return Promise.resolve(readModelCatalog());
				if (modelServicePromise !== null && typeof modelServicePromise.then === "function") {
					return modelServicePromise.then(function () { return readModelCatalog(); });
				}
				return Promise.resolve(null);
			}

			// 设置页导航图标：宿主壳层对外部分区只给通用齿轮，标记本插件行
			// 后由 CSS 换成幕布字形。防御式：无 effect 服务时跳过，不影响其余功能。
			if (typeof ctx.effect === "function") {
				ctx.effect(function () {
					return registerSettingsNavIcon(function () { return t("nav"); });
				}, "dsh-super-ppts: settings navigation icon");
			}

			if (!ctx.slots || typeof ctx.slots.inject !== "function") return;
			var Stateful = makeStatefulComponent(t);

			// 防御：设置页注册失败只降级（console 诊断），绝不炸掉插件加载/boot。
			try {
				ctx.slots.inject("settings.section", function () {
					return ctx.slots.register({
						name: "settings.section",
						id: "super-ppts",
						order: 20,
						label: function () { return t("nav"); },
						locale: NS,
					}, Stateful);
				});
			} catch (error) {
				console.error("[dsh-super-ppts] settings.section 注册失败（设置页菜单项不可用，其余功能不受影响）:", error);
			}

			// ── 0.1.5 左侧栏原生接入（sidebar.panellist + main keyed）──
			// 图标行渲染于「新任务」与工作区列表之间：壳层拥有按钮/Tooltip/
			// active 态，注册方只出图标字形；点击即 layout.selectPanel 切到
			// main keyed 槽位里的主面板。两段注册必须同 id（'super-ppts-panel'），
			// 面板体是任务面板壳 makePanelsView（顶部视图切换 + 视图分发；
			// 壳层宽度与滚动归宿主，插件不自建侧边栏/全屏容器）。
			// 软探测：宿主无这些 slot（≤0.1.4）时 inject/register 抛错即静默
			// 跳过，设置页入口仍在，功能零损失。
			try {
				var PANEL_ID = "super-ppts-panel";
				var PanelIcon = function (props) {
					return React.createElement("svg", {
						width: (props && props.size) || 18,
						height: (props && props.size) || 18,
						viewBox: "0 0 24 24", fill: "none",
						stroke: "currentColor", strokeWidth: 2,
						strokeLinecap: "round", strokeLinejoin: "round",
						"aria-hidden": true,
					},
						React.createElement("path", { d: "M2 3h20" }),
						React.createElement("path", { d: "M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" }),
						React.createElement("path", { d: "m7 21 5-5 5 5" }),
					);
				};
				ctx.slots.inject("sidebar.panellist", function () {
					var disposeIcon = ctx.slots.register({
						name: "sidebar.panellist",
						id: PANEL_ID,
						order: 100,
						label: function () { return t("nav"); },
						locale: NS,
					}, PanelIcon);
					var disposePanel = ctx.slots.register({
						name: "main",
						key: PANEL_ID,
					}, makePanelsView(t, {
						api: api,
						modelCatalog: modelCatalogList,
						// Task 6：视图层调用形状仍是 bridges.createTask(input)（单参），
						// 注入的是绑定 apply ctx 的完整编排 createTaskAndStart——
						// 落盘 → 素材上传 → 会话桥 v4 提交 → 状态推进，phase 可为 "started"。
						createTask: function (input) { return createTaskAndStart(ctx, input); },
						uploadMaterial: uploadMaterial,
						// Plan 2b Task 6：会话消息桥——三个详情视图（大纲修改/继续生成/
						// 补充信息/继续修改/重新生成）的指令统一经 sendToChatV4(ctx, …) 投递。
						sendToSession: function (text, workspaceId, model) {
							var ready = Promise.resolve();
							if (model && modelService === null && modelServicePromise !== null) {
								ready = Promise.race([
									modelServicePromise,
									new Promise(function (resolve) { setTimeout(resolve, 800); }),
								]);
							}
							return ready.then(function () {
								return sendToChatV4(ctx, text, workspaceId, model, modelService);
							});
						},
						// Plan 2b Task 6：打开 Agent 会话（进度视图 sp-open-session）——
						// 先跳任务工作区的会话落点（可达性防御），再切回对话视图。
						openSession: function (workspaceId) {
							try {
								if (ctx.uiWorkspace && typeof ctx.uiWorkspace.openWorkspace === "function" && workspaceId) {
									ctx.uiWorkspace.openWorkspace(workspaceId);
								}
							} catch (navError) { /* 宿主服务不可达：只切回对话视图 */ }
							backToChat(ctx);
						},
					}));
					return function () { disposePanel(); disposeIcon(); };
				});
			} catch (error) {
				console.warn("[dsh-super-ppts] 宿主无左侧栏 slot（≤0.1.4?），跳过 panellist 接入，设置页入口不受影响:", error && error.message);
			}
		}

		// 测试钩子：冒烟脚本无 DOM，靠直接渲染子组件做结构断言（仅测试使用，无运行时副作用）
		exports.__testHooks = {
			MakePanelsView: makePanelsView,
			MakeJobsView: makeJobsView,
			MakeJobDetailView: makeJobDetailView,
			makeJobsView: makeJobsView,
			makeJobDetailView: makeJobDetailView,
			jobPriorGatesPassed: jobPriorGatesPassed,
			jobCanApprove: jobCanApprove,
			jobGateHintKey: jobGateHintKey,
			jobContractReady: jobContractReady,
			shouldPollJob: shouldPollJob,
			SP_UI_PROTECTED: SP_UI_PROTECTED,
			viewForStatus: viewForStatus,
			statusGroupOf: statusGroupOf,
			SP_VIEW_NEW: SP_VIEW_NEW,
			SP_VIEW_JOBS: SP_VIEW_JOBS,
			SP_VIEW_TASK: SP_VIEW_TASK,
			isPollingStatus: isPollingStatus,
			startTaskPolling: startTaskPolling,
			SP_POLL_MS: SP_POLL_MS,
			makeNewTaskView: makeNewTaskView,
			makeRecentView: makeRecentView,
			makeTemplatePicker: makeTemplatePicker,
			// 用户模板包（v2.3.1）：审校视图工厂 / patch 负载纯函数 / 设置页有状态容器
			makePackReviewView: makePackReviewView,
			buildPackPatchFromReviewDraft: buildPackPatchFromReviewDraft,
			makeStatefulComponent: makeStatefulComponent,
			makeSampleView: makeSampleView,
			makeLayoutView: makeLayoutView,
			buildBriefFrom: buildBriefFrom,
			// 内置模板包 2.0：四维筛选与版式预览原语（纯函数，测试直测）
			builtinFilterMatches: builtinFilterMatches,
			builtinFilterOptions: builtinFilterOptions,
			builtinAccentBucket: builtinAccentBucket,
			builtinLayoutSheets: builtinLayoutSheets,
			isStyleTag: isStyleTag,
			// createTask 现为编排的**第 1 步**（落盘，恒 waiting-launch）——注入给视图的
			// 是绑定 ctx 的 createTaskAndStart（见 apply），这里保留它供冒烟断言落盘步骤。
			createTask: createTask,
			createTaskAndStart: createTaskAndStart,
			buildTaskPrompt: buildTaskPrompt,
			// Plan 2b Task 2：任务消息构建器族（纯字符串组装，冒烟直接断言）
			buildContinuePrompt: buildContinuePrompt,
			buildOutlineRevisePrompt: buildOutlineRevisePrompt,
			buildNeedsInputPrompt: buildNeedsInputPrompt,
			buildContinueEditPrompt: buildContinueEditPrompt,
			buildRegeneratePrompt: buildRegeneratePrompt,
			// Plan 2b Task 3a：大纲页操作纯函数（视图只做 setState 接线，逻辑全在这里）
			outlineOps: {
				clonePages: clonePages,
				uniquePageId: uniquePageId,
				movePage: movePage,
				copyPage: copyPage,
				addPage: addPage,
				removePage: removePage,
				parseBullets: parseBullets,
				normalizePage: normalizePage,
				outlineDiffers: outlineDiffers,
			},
			// Plan 2b Task 3b：大纲确认视图工厂（确认门 + 内联编辑 + 自然语言修改）
			makeOutlineReviewView: makeOutlineReviewView,
			// Plan 2b Task 4：生成进度视图工厂 + 时间线/事件纯函数原语
			makeProgressView: makeProgressView,
			progressSteps: progressSteps,
			lastEventOfKind: lastEventOfKind,
			// Plan 2b Task 5：结果视图工厂 + 剪贴板复制原语（不可用静默降级）
			makeResultView: makeResultView,
			copyText: copyText,
			// Plan 2b Task 6：壳层接线四纯函数（路由判定 / 待办抽取 / forcedSub
			// 清除判定 / 打开任务）+ 列表条目排序原语（attentionEntries 共用）
			routeSubView: routeSubView,
			attentionEntries: attentionEntries,
			shouldClearForced: shouldClearForced,
			openTaskRecord: openTaskRecord,
			// Plan 2b 实现后审查修正：详情视图组件类型缓存（防轮询 re-render remount）
			ensureDetailView: ensureDetailView,
			byUpdatedDesc: byUpdatedDesc,
			ensureStyles: ensureStyles,
			stylesBlocked: stylesBlocked,
			sendToChatV4: sendToChatV4,
			// 0.1.7 契约层的两个桥基元（冒烟可直测）：选择态判定（mainView 口径）
			// 与输入壳解析（fillDraft 同口径）。
			currentSessionId: currentSessionId,
			inputShellFor: inputShellFor,
			deliverToSession: deliverToSession,
			clipboardFallback: clipboardFallback,
			uploadMaterial: uploadMaterial,
		};

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
	meta: function () {
		return {
			stylesheets: {
				"src/client/client.css": {
					text: function () { return __SP_CLIENT_CSS__ || ""; },
				},
			},
		};
	},
});

/**
 * 内置模板元数据（插件自带，随版本分发）。
 *
 * 立场：
 * - 本模块是内置模板的唯一真源（零 npm 依赖的纯数据模块）；
 * - 提供元数据：名称 / 描述 / 适用场景 / 标签 / 色板强调色 + **缩略样张**，
 *   供面板与 Agent 共用同一份口径。**不下发 .pptx 基底**——内置模板
 *   的版式由技能线（skills/ppts-pptx）按大纲生成，而不是套一份固定 deck；
 * - 缩略图双层（2026-10-04 起）：面板顶层用**真 deck 首页截图**
 *   （assets/builtin-thumbs/<id>.jpg，由 scripts/build-builtin-decks.py 生成的
 *   单页样例 deck 经 soffice 渲染，经 /super-ppts/templates/builtin-thumb 路由
 *   下发，404 时回落）；thumbSvg 是按各模板 VI 手绘的 16:9 设计示意
 *   （SVG 源码，viewBox 320×180）——真图缺失时的兜底层，再失败回退 accent
 *   色块。Agent 侧忽略缩略图字段（只读元数据语义）。绘制语法统一：真实感
 *   标题文案 + 按模板 VI 的内容区示意（KPI 卡 / 曲线 / 流程 / 图文分栏）；
 *   方向扩到 16 个（对齐同生态最大模板面竞品），方向迭代时同步重跑生成器；
 * - 与用户上传模板的区别用 source 字段显式表达（'builtin' | 'user'），
 *   面板据此分组，禁止把两类混进一个无来源标识的列表。
 */
export type TemplateSource = 'builtin' | 'user';
export interface BuiltinTemplate {
    /** 稳定 id（内置模板不可删除/重命名，id 即身份）。 */
    id: string;
    /** 来源标识（与用户模板共用同一字段口径）。 */
    source: TemplateSource;
    /** 展示名（可与用户模板同名，两者分组展示不冲突）。 */
    name: string;
    /** 一句话描述（面板卡片与 Agent 提示共用的用途说明）。 */
    description: string;
    /** 适用场景（如「季度汇报 / 经营复盘」）。 */
    scenario: string;
    /** 风格标签。 */
    tags: string[];
    /** 画面比例。 */
    ratio: '16:9';
    /** 强调色（缩略图加载失败时的回退底色；同时表达模板气质）。 */
    accent: string;
    /** 16:9 版式样张（SVG 源码，viewBox 320x180）——真图 404 时的兜底示意。 */
    thumbSvg: string;
    /** 样例 deck 页数（assets/builtin-decks/<id>.pptx；面板「预览样例」的翻页上限）。 */
    samplePages: number;
    /**
     * 模板包（2.0）：assets/builtin/<id>/ 目录的运行时投影。来自 index.json +
     * pack 目录（base.pptx / context.json / thumbs / layouts）。缺失（回落硬编码
     * 兜底）时为 undefined——此时该模板仅供展示，不能走 vi_build 生成路径。
     */
    pack?: BuiltinPack;
    /** 真缩略图路由路径（thumbs/framework-cover.jpg；缺失时不出现，client 回落 thumbSvg）。 */
    thumb?: string;
    /** 显式筛选字段：行业维度（来自 index meta.industries；旧包由 tags 按风格词表回落推导）。 */
    industries?: string[];
    /** 显式筛选字段：风格维度（来自 index meta.styles；旧包由 tags 按风格词表回落推导）。 */
    styles?: string[];
    /** 显式筛选字段：强调色色相桶 blue/red/green/orange/purple/neutral（来自 meta.colorBucket；旧包按 accent 计算）。 */
    colorBucket?: string;
    /** 显式筛选字段：明暗 light/dark（来自 meta.tone；旧包按 dark_mode 推导）。 */
    tone?: string;
}
/** 单个版式的投影（供 Agent 选版式与面板出缩略图）。 */
export interface BuiltinPackLayout {
    id: string;
    family: string;
    variantId: string;
    title: string;
    /** page_goal 路由关键词（layout JSON 的 goals；缺失为空数组）。 */
    goals: string[];
    /** 缩略图路由路径（/super-ppts/templates/builtin-thumb/<pack>/thumbs/<id>.jpg）。 */
    thumb: string;
}
/** 槽位 schema 投影：slot 名 → 上限字数 / 是否可选。 */
export interface BuiltinPackSlotSchema {
    maxChars?: number;
    optional?: boolean;
}
/** 模板包运行时投影（index.json meta + pack 目录派生信息）。 */
export interface BuiltinPack {
    /** base.pptx / context.json / thumbs/ 所在目录（绝对路径）。 */
    directory: string;
    layouts: BuiltinPackLayout[];
    frameworkRoles: readonly string[];
    /** 框架页槽位 schema：page_role → slot → {maxChars, optional}（context.json content_slots 推导）。 */
    frameworkSlots: Record<string, Record<string, BuiltinPackSlotSchema>>;
    /** 内容页页眉槽位 schema（context.json layout_variant.header.slots）。 */
    headerSlots: Record<string, BuiltinPackSlotSchema>;
    darkMode: boolean;
    /** 引擎最低版本（pptx_designer）。 */
    engineMin: string;
    narratives: Record<string, {
        title: string;
        pages: readonly string[];
    }>;
    /** 上限样例 JSON 路径（Agent few-shot）。 */
    samplesPath: string;
    /** 变体包：所属基模板 id（模型/颜色变体复用基包版式；缺缩略图时路由回退基包）。 */
    variantOf?: string;
    /** 变体类型：color（颜色变体）/ industry（行业变体）。 */
    variantKind?: string;
    /** 显式筛选字段（index meta 优先；缺失由 tags/accent/dark_mode 回落推导）。 */
    industries?: string[];
    styles?: string[];
    colorBucket?: string;
    tone?: string;
}
export declare const BUILTIN_TEMPLATES: readonly BuiltinTemplate[];
/** tag 是否风格词（命中词表即风格，否则归行业；与客户端旧逻辑一致）。 */
export declare function isStyleTag(tag: string): boolean;
/** accent 色相 → 桶（blue/red/green/orange/purple/neutral）。 */
export declare function accentColorBucket(accent: string): string;
/** 槽位 schema 投影（context.json content_slots 条目 / header.slots 条目共用；userpacks 复用）。 */
export declare function slotSchemaOf(raw: unknown): BuiltinPackSlotSchema;
/** 框架页槽位 schema：content_slots[] 按 page_role 分组（内置包与用户包共用）。 */
export declare function frameworkSlotsOf(context: Record<string, unknown>): Record<string, Record<string, BuiltinPackSlotSchema>>;
/** 内容页页眉槽位 schema（layout_variant.header.slots；内置包与用户包共用）。 */
export declare function headerSlotsOf(context: Record<string, unknown>): Record<string, BuiltinPackSlotSchema>;
/** 版式 family 解析：优先 layout JSON 的 family 字段，回落 id 前缀 ∩ meta.families（导出供 userpacks 复用）。 */
export declare function layoutFamilyOf(layoutId: string, layoutJson: Record<string, unknown> | null, families: readonly string[]): string;
/** 版式 JSON 读取：包内 layouts/ 优先，缺失回落核心版式库（内置包与用户包共用）。 */
export declare function readLayoutJson(packDirectory: string, layoutId: string): Record<string, unknown> | null;
/** 把 index.json 的 packs 合并进硬编码兜底：命中的 id 补 pack + thumb，index 独有的 id 追加。 */
export declare function builtinTemplatesFromIndex(indexText: string | null): readonly BuiltinTemplate[];
/** 启动读一次 index.json 并缓存；缺失/损坏回落硬编码兜底（绝不抛错）。 */
export declare function loadBuiltinTemplates(): readonly BuiltinTemplate[];
/** 按 id 查内置模板（含 pack 投影）；查不到返回 null。 */
export declare function findBuiltinTemplate(id: string): BuiltinTemplate | null;
/** 内置模板包目录（base.pptx 所在绝对路径）；无包（兜底条目）返回 null。 */
export declare function findBuiltinPackDirectory(id: string): string | null;

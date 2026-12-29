import { packageRoot } from './paths.js';
import { type PptsWebServerFace } from './routes.js';
import { type DshToolDefinition } from './tools.js';
export { packageRoot };
/** Stable Cordis plugin name. */
export declare const name = "dsh-super-ppts";
/** apply 内访问的 ctx 服务（漏声明即抛 without inject）。 */
export declare const inject: string[];
export declare const SUPER_PPTS_GUIDANCE = "\u672C\u673A\u5DF2\u5B89\u88C5 dsh-super-ppts \u63D2\u4EF6\uFF08\u6F14\u793A\u6587\u7A3F\u8D85\u7EA7\u63D2\u4EF6\uFF09\u3002\u4E09\u4EA4\u4ED8\u7EBF\uFF1A1) PPTX \u53EF\u7F16\u8F91\u4EA4\u4ED8\u2014\u2014\u9700\u6C42\u786E\u8BA4\u2192\u9875\u9762\u7ED3\u6784\u2192\u89C6\u89C9\u65B9\u5411\u2192\u751F\u6210\u2192\u673A\u5668\u8D28\u68C0\u2192PPTX\u2192PDF\u2192PNG \u9A8C\u6536\u2192\u8FD4\u5DE5\uFF0C\u5F15\u64CE\u4E3A pptx-designer Python \u5E93\uFF1B2) HTML \u5728\u7EBF\u6F14\u793A\u4EA4\u4ED8\u2014\u201411 \u79CD\u5F62\u6001\uFF08slide-deck\u3001flowchart\u3001protocol-viz\u3001arch-diagram\u3001card-theater\u3001scholar-notes\u3001video-shots\u3001phone-ui\u3001scroll-story\u3001data-dashboard\u3001interactive-quiz\uFF09\uFF0C\u5355\u6587\u4EF6 HTML \u6D4F\u89C8\u5668\u76F4\u63A5\u6253\u5F00\uFF1B3) \u53C2\u8003\u56FE\u91CD\u5EFA\u2014\u2014\u7528\u6237\u7ED9\u622A\u56FE/\u53C2\u8003\u56FE\u8981\u6C42\u300C\u590D\u523B/\u8FD8\u539F\u4E3A\u53EF\u7F16\u8F91 PPT\u300D\u65F6\uFF0C\u6309\u6280\u80FD\u7EBF super-ppts-rebuild \u7684\u5143\u7D20\u76D8\u70B9\u2192\u539F\u751F\u91CD\u5EFA\u2192\u9010\u5143\u7D20\u5BF9\u8D26\u6267\u884C\u3002\u7528\u6237\u63D0\u5230\u300C\u505APPT/\u6F14\u793A\u6587\u7A3F/\u5E7B\u706F\u7247/\u6C47\u62A5/\u6F14\u793A\u52A8\u753B/\u7FFB\u9875 HTML/\u590D\u523B\u8FD9\u5F20\u56FE\u300D\u65F6\uFF1A\u5148\u786E\u8BA4\u4EA4\u4ED8\u7EBF\uFF0C\u518D\u6309\u63D2\u4EF6\u5305\u6839 skills/ \u5BF9\u5E94\u6280\u80FD\u7EBF\u5DE5\u4F5C\u6D41\u6267\u884C\uFF08\u5305\u6839\u89C1\u63D2\u4EF6\u5B89\u88C5\u4F4D\u7F6E\uFF09\u3002\u5DE5\u5177\uFF1Appts_check\uFF08\u73AF\u5883\uFF09\u2192 ppts_templates\uFF08\u6A21\u677F/\u504F\u597D/\u753B\u50CF/recommend\uFF09\u2192 ppts_contract\uFF08\u4EC5\u672A\u8F6C\u6362\u4E0A\u4F20\u6A21\u677F\uFF09\u2192 \u751F\u6210 \u2192 ppts_qc\uFF08\u7ED3\u6784/\u6392\u7248/\u4E00\u81F4\u6027\u673A\u5668\u95E8\uFF09\u2192 ppts_render\uFF08\u9010\u9875 PNG+PDF \u6E32\u67D3\u9A8C\u6536\uFF0C\u4EA4\u4ED8\u524D\u5FC5\u505A\uFF09\u2192 ppts_speaker_notes\uFF08\u5199\u5165\u6F14\u8BB2\u5907\u6CE8\uFF09\uFF1Bppts_theme / ppts_icons \u63D0\u4F9B\u4E3B\u9898\u8272\u677F\u4E0E\u56FE\u6807\u68C0\u7D22\u3002\u6A21\u677F\u4E09\u8DEF\uFF1A\u5185\u7F6E\u6A21\u677F\u5305\uFF08templateSource=builtin\uFF09\u4E0E\u81EA\u5B9A\u4E49\u6A21\u677F\u5305\uFF08custom\uFF09\u4E0D\u8D70 ppts_contract\uFF0C\u7528 ppts_templates detail \u62FF pack\uFF08frameworkSlots/headerSlots/layouts/goals\uFF09\u5199\u5E26 slots \u7684 outline\uFF1B\u4EC5\u672A\u8F6C\u6362\u4E0A\u4F20\u6A21\u677F\u7528 ppts_contract ensure/get \u62FF levels[]\uFF08role/font/sizePt/lineSpacing/color\uFF09\u5E76\u7ED9\u6BCF\u4E2A\u6587\u672C shape \u6253 sp:<role> \u6807\u7B7E\uFF0Cmissing/ambiguous \u65F6\u505C\u4E0B\u8BF7\u7528\u6237\u8865\u89C4\u8303\u6216\u9009\u81EA\u7531\u8BBE\u8BA1\uFF08free \u540E\u53EA\u8DD1\u901A\u7528\u7ED3\u6784/\u6392\u7248\u95E8\uFF09\uFF1B\u65E0\u6A21\u677F\u8D70 Build/FreeStyle\u3002\u6D41\u6C34\u7EBF\u6D88\u606F\u4EE5\u300C\u3010\u6D41\u6C34\u7EBF\u5DE5\u5355\u3011\u300D\u5F00\u5934\u7528 ppts_job\uFF08plan/claim/complete/fail/artifact/get\uFF09\uFF0C\u673A\u5668\u95F8\u95E8\u7531\u5BBF\u4E3B\u5224\u5B9A\u3001\u7528\u6237\u95F8\u95E8\u4E0D\u4EE3\u6279\uFF1BBrief \u5E26\u300C\u4EFB\u52A1 ID\uFF1A\u300D\u7528 ppts_task\uFF08stage/outline/material/artifact/done/needs-input/fail/get\uFF09\uFF0Coutline \u540E\u7ACB\u5373\u505C\u6B62\u7B49\u786E\u8BA4\uFF1Bdone \u672A\u8FC7\u95E8\u8FD4\u56DE qc-blocked \u6309 blockers \u4FEE\u540E\u91CD\u8BD5\uFF1B\u5386\u53F2/\u63A8\u8350\u53EA\u4F5C\u63D0\u6848\uFF0C\u7528\u6237\u5F53\u4E0B\u8981\u6C42\u4F18\u5148\u3002";
export interface Config {
    enabled?: boolean;
    announceToAgent?: boolean;
    registerTools?: boolean;
    /** 上传模板体积上限（MB），默认 100。 */
    uploadLimitMb?: number;
}
interface SystemPromptService {
    section(spec: {
        name: string;
        order: number;
        text: string;
    }): () => void;
}
interface ToolsService {
    register(definition: DshToolDefinition): () => void;
}
/** apply 收到的 ctx 服务面（只列出 inject 声明过的；effect/get 为 cordis ctx 自带）。 */
interface PluginContext {
    systemPrompt: SystemPromptService;
    tools: ToolsService;
    webServer: PptsWebServerFace;
    effect(fn: () => () => void, name?: string): () => void;
    get(name: string): unknown;
}
/** 注册旧预设清理 + 能力通告 + 原生工具 + 设置页路由；返回组合 disposer。 */
export declare function apply(ctx: PluginContext, config?: Config): () => void;

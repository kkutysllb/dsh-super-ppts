import { type TemplateContract } from './contracts.js';
import { type Job } from './jobs.js';
import { type PythonCommand } from './python.js';
import { type QcResult, type QcRunDeps } from './qc.js';
import { type RenderDeckOutcome, type ScreenshotOutcome } from './render.js';
import { type TemplateRecord } from './templates.js';
export interface JobQcDeps extends QcRunDeps {
    findTemplate?: (id: string) => TemplateRecord | null;
    ensureContract?: (record: TemplateRecord) => Promise<TemplateContract>;
    runQc?: (input: {
        deckPath: string;
        contract?: TemplateContract | null;
        qcDir: string;
        deps?: QcRunDeps;
    }) => Promise<QcResult>;
    renderDeck?: (input: {
        deckPath: string;
        outDir: string;
    }) => Promise<RenderDeckOutcome>;
    screenshotHtml?: (input: {
        htmlPath: string;
        outPath: string;
    }) => Promise<ScreenshotOutcome>;
    /** 引擎解释器解析（缺省 findEnginePython：PATH 探测 → 插件 venv 回落）。 */
    findEngine?: () => Promise<PythonCommand | null>;
    /** vi_build 执行器（缺省 execFile python vi_build.py --pack … --outline …）。 */
    runViBuild?: (input: {
        python: PythonCommand;
        packDirectory: string;
        outlinePath: string;
        outputPath: string;
        reportPath: string;
    }) => Promise<{
        ok: boolean;
        stdout: string;
        stderr: string;
    }>;
}
export interface JobQcOutcome {
    job: Job;
    qc?: QcResult;
    code?: 'gate-order' | 'no-artifact' | 'artifact-changed' | 'contract-missing' | 'qc-error' | 'qc-blocked' | 'visual-failed';
    message?: string;
}
export declare function runJobQc(jobId: string, deps?: JobQcDeps): Promise<JobQcOutcome>;
/** 从 job.plan 组装 vi_build outline JSON；页面缺 slots 时返回 null（派 outline 修复工单）。 */
export declare function outlineFromPlan(job: Job): {
    title: string;
    pages: Array<Record<string, unknown>>;
} | null;

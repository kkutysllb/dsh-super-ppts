import { type TemplateContract } from './contracts.js';
import { type Job } from './jobs.js';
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
}
export interface JobQcOutcome {
    job: Job;
    qc?: QcResult;
    code?: 'gate-order' | 'no-artifact' | 'artifact-changed' | 'contract-missing' | 'qc-error' | 'visual-failed';
    message?: string;
}
export declare function runJobQc(jobId: string, deps?: JobQcDeps): Promise<JobQcOutcome>;

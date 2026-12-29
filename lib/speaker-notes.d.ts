import { type PythonCommand, type PythonRunResult } from './python.js';
import { type DshToolDefinition } from './tool-utils.js';
export declare const SPEAKER_NOTES_CODES: readonly ["bad-args", "not-found", "python-missing", "missing-dependency", "qc-blocked", "io-error"];
export interface SpeakerNote {
    page: number;
    text: string;
}
export interface PptsSpeakerNotesParams {
    /** 待写入备注的 PPTX 绝对路径（或相对当前工作目录）。 */
    pptxPath: string;
    /** 逐页备注（与 notesPath 二选一）；page 从 1 起，未列出的页保持原备注。 */
    notes?: SpeakerNote[];
    /** 逐页备注 JSON 文件（键=1 起页码字符串，值=备注文本）；与 notes 二选一。 */
    notesPath?: string;
    /** true=原地改写 pptxPath；缺省 false，另存 <deck>.notes.pptx。 */
    inPlace?: boolean;
}
export interface PptsSpeakerNotesResult {
    ok: boolean;
    code?: string;
    message: string;
    outputPath?: string;
    pagesWritten?: number;
    totalPages?: number;
    validated?: boolean;
}
export interface SpeakerNotesDeps {
    findPptx?: () => Promise<PythonCommand | null>;
    runPython?: (python: PythonCommand, args: readonly string[], timeoutMs: number) => Promise<PythonRunResult>;
    scriptPath?: string;
    timeoutMs?: number;
}
/** 核心实现（deps 可注入；execute 用缺省 deps）。 */
export declare function runSpeakerNotes(params: PptsSpeakerNotesParams, deps?: SpeakerNotesDeps): Promise<PptsSpeakerNotesResult>;
export declare const pptsSpeakerNotesTool: DshToolDefinition;

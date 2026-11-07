export interface PythonCommand {
    cmd: string;
    args: string[];
}
export interface PythonRunResult {
    ok: boolean;
    stdout: string;
    stderr: string;
}
export declare const PYTHON_CANDIDATES: readonly PythonCommand[];
export declare function runOne(cmd: string, args: readonly string[], timeoutMs: number): Promise<PythonRunResult>;
/** 依次探测候选 Python，返回第一个可执行者。 */
export declare function findPython(): Promise<PythonCommand | null>;
/** 用已解析的解释器执行脚本（args 不含解释器自身）。 */
export declare function runPython(python: PythonCommand, args: readonly string[], timeoutMs: number): Promise<PythonRunResult>;

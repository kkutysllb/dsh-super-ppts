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
/**
 * 找第一个「能 import 指定模块」的解释器（如质检脚本需要 pptx）。
 * 与 findPython 分开：生成/渲染有自己的 venv 回落逻辑，质检门只认能跑脚本的解释器。
 */
export declare function findPythonFor(modules: readonly string[]): Promise<PythonCommand | null>;
/**
 * 插件私有 venv 回落位：<QILIN_HOME|DSH_HOME|~/.dsh>/venvs/dsh-super-ppts/<解释器>。
 * ppts_check / vi_build 安装指引会把 pptx_designer 装进这个 venv——PATH 上的解释器
 * 都 import 不了引擎时，这里只要存在即可用。home 在调用时解析（测试可改 env）。
 * venv 内解释器位置随平台：Windows 是 Scripts/python.exe，POSIX 是 bin/python
 * （`python -m venv` 在两边的目录布局不同；写死 bin/python 会让 Windows 永远回落失败）。
 */
export declare const VENV_PYTHON_REL: readonly string[];
export declare function engineVenvPython(home?: string): string;
/**
 * 引擎解释器解析（vi_build / 需要 pptx_designer 的生成路径专用）：
 * ① 先按 findPythonFor(['pptx','pptx_designer']) 探测 PATH 候选；
 * ② 都不行时回落插件私有 venv（存在即可用——装没装引擎由脚本自身的报错暴露）。
 */
export declare function findEnginePython(): Promise<PythonCommand | null>;
/**
 * pptx 质检/契约/备注解释器解析（只需 python-pptx，不需要引擎）：
 * ① 先按 findPythonFor(['pptx']) 探测 PATH 候选；
 * ② 都不行时回落插件私有 venv（存在即可用——缺依赖由脚本自身报错暴露）。
 * 只把 python-pptx 装进插件 venv 的机器上，PATH 探测会落空，必须走 venv 回落。
 */
export declare function findPptxPython(): Promise<PythonCommand | null>;
/** 用已解析的解释器执行脚本（args 不含解释器自身）。 */
export declare function runPython(python: PythonCommand, args: readonly string[], timeoutMs: number): Promise<PythonRunResult>;

export interface HtmlQcItem {
    id: string;
    status: 'PASS' | 'FAIL' | 'WARN';
    detail: string;
}
export interface HtmlQcResult {
    ok: boolean;
    items: HtmlQcItem[];
    blockers: Array<{
        check: string;
        detail: string;
    }>;
}
export declare function checkHtmlFile(filePath: string): HtmlQcResult;

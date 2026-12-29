export interface RenderDeckInput {
    deckPath: string;
    outDir: string;
}
export interface RenderDeckOutcome {
    ok: boolean;
    pdfPath?: string;
    pngPaths?: string[];
    outDir?: string;
    error?: string;
    log?: string;
}
export interface ScreenshotOutcome {
    ok: boolean;
    screenshotPath?: string;
    error?: string;
}
export declare function renderPptxDeck(input: RenderDeckInput): Promise<RenderDeckOutcome>;
/** HTML 截图：优先 playwright CLI（含系统 Chrome channel），再回退 macOS Chrome headless。 */
export declare function screenshotHtml(input: {
    htmlPath: string;
    outPath: string;
}): Promise<ScreenshotOutcome>;

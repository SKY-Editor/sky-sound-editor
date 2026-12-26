/*
 * 协作里「谁在哪一页、在看什么」（SKYEditor 适配层：单人编辑，只记不用）。
 */
type PageState = Record<string, unknown> | null;

const pages = new Map<string, PageState>();
const handlers = new Map<string, (state: unknown) => void>();

export const reportEditorPage = (page: string, state: PageState): void => {
    pages.set(page, state);
};

export const registerEditorPage = (page: string, handler: (state: unknown) => void): (() => void) => {
    handlers.set(page, handler);
    return () => {
        if (handlers.get(page) === handler) {
            handlers.delete(page);
        }
    };
};

export const currentEditorPage = (page: string): PageState => pages.get(page) ?? null;
export const remoteEditorPage = (page: string, state: unknown): void => {
    handlers.get(page)?.(state);
};
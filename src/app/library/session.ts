/*
 * 资源库面板的「这次别问，直接全部更新」预置与选中状态（SKYEditor 适配层）。
 * Gandi 的 library/session.ts 管着一整份选择 / 文件夹状态；sound2 只用到
 * presetShare，这里给它一份同形状的实现（没有资源库面板去 set，所以 take 总是 null）。
 */
const shareListeners = new Set<(itemId: string) => void>();
const shareDecisions = new Map<string, {decision: 'all'; at: number}>();
const FRESH_MS = 60_000;

const freshDecision = (itemId: string): 'all' | null => {
    const got = shareDecisions.get(itemId);
    if (!got) {
        return null;
    }
    if (Date.now() - got.at > FRESH_MS) {
        shareDecisions.delete(itemId);
        return null;
    }
    return got.decision;
};

export const presetShare = {
    set: (itemId: string, decision: 'all'): void => {
        shareDecisions.set(itemId, {decision, at: Date.now()});
        for (const fn of shareListeners) {
            fn(itemId);
        }
    },
    /** 读即删。 */
    take: (itemId: string): 'all' | null => {
        const got = freshDecision(itemId);
        shareDecisions.delete(itemId);
        return got;
    },
    has: (itemId: string): boolean => freshDecision(itemId) !== null,
    subscribe: (fn: (itemId: string) => void): (() => void) => {
        shareListeners.add(fn);
        return () => {
            shareListeners.delete(fn);
        };
    }
};
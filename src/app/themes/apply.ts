/*
 * 主题修订号。
 *
 * sound2 里画在 canvas 上的颜色（卷帘、编曲台、波形）是从 CSS 变量读出来缓存的，
 * 主题换了要有个号告诉它们「失效了」。Gandi 里由主题系统 +1，这里在宿主切换
 * data-theme 时调用 bumpTheme()。
 */
type Listener = () => void;

let revision = 1;
const listeners = new Set<Listener>();

export const themeRevision = (): number => revision;

export const onThemeApplied = (fn: Listener): (() => void) => {
    listeners.add(fn);
    return () => {
        listeners.delete(fn);
    };
};

export const bumpTheme = (): void => {
    revision += 1;
    for (const fn of [...listeners]) {
        fn();
    }
};
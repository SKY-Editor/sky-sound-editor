import {useSyncExternalStore} from 'react';
import {onThemeApplied, themeRevision} from './themes/apply';

export {onThemeApplied, themeRevision} from './themes/apply';

/** 主题变一次会涨的号；画在 canvas 上的颜色拿它当依赖。 */
export const useThemeRevision = (): number =>
    useSyncExternalStore(onThemeApplied, themeRevision, themeRevision);
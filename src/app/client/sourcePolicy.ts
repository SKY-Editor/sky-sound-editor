/*
 * 「不能带出页面」的作品策略。SKY 声音编辑器独立成页，没有只读作品，一律允许。
 */
export const isSourceReadOnly = (): boolean => false;

export const allowTakeOut = (): boolean => true;
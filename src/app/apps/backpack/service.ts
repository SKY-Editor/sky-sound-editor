/** 背包（SKYEditor 适配层）：本宿主没有云背包。 */

export const cloudBackpack = (): boolean => false;

export const addToBackpack = (_make: () => Promise<unknown[]>): void => undefined;
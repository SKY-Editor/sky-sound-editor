/*
 * 作品自己的资源库（SKYEditor 适配层）。
 *
 * Gandi 会把同一份声音被多处引用的情况做成「资源库条目」；本宿主是单角色、
 * 每条声音独用，没有资源库 —— 这里的函数返回空 / 无操作，与 Gandi「还没建库」
 * 时的行为一致（调用方按「独用」处理）。
 */

export interface UseInTargetResult {
    index: number;
}

/** 把资源库条目加给某个角色；没有资源库时什么都做不了。 */
export const useInTarget = async (_entryId: string, _targetId: string): Promise<UseInTargetResult | null> => null;

/** 把一个用法从共用条目上分出去（独用副本）。没有资源库，无操作。 */
export const forkUsage = (_targetId: string, _kind: 'sound' | 'costume', _id: string): void => undefined;

export const useUsesOf = (_id: string): number => 0;
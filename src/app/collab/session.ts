/*
 * 协作（SKYEditor 适配层）：本宿主是单人编辑，没有协作会话。
 * sound2 的 shouldComponent 处只问「我还能不能编辑」，一律可以。
 */

/** 能不能编辑某一项（角色、造型、声音、代码……）。单人编辑一直可以。 */
export const canEdit = (_what?: string): boolean => true;

/** 在不在协作会话里。 */
export const inCollab = (): boolean => false;

/** 协作同步器；没有协作时是 null。 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const collabSync = (): any => null;
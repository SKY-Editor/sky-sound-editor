/*
 * 协作同步里的乐谱 / 采样会话（SKYEditor 适配层）。
 * 没有协作时 SoundEditor 根本不会调用 openScore（collabSync() 是 null），
 * 这里只保证类型和导入成立。
 */
export interface MediaSession {
    close: () => void;
    /** 本地乐谱改了以后推给对方。单人编辑没有对方，收下即可。 */
    push: (value: unknown) => void;
}

const inertSession = (): MediaSession => ({
    close: () => undefined,
    push: () => undefined
});

export const openScore = (
    _ydoc: unknown, _id: string, _openedWith: unknown, _onRemote: (next: unknown) => void,
    _readonly: () => boolean
): MediaSession => inertSession();

export const openSample = (
    _ydoc: unknown, _id: string
): MediaSession => inertSession();
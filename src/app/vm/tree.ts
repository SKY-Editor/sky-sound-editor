/*
 * 声音文件夹（SKYEditor 适配层）。
 *
 * Gandi 里声音的文件夹由 vm/tree.ts 管：文件夹是角色上的一串路径（`鼓组/底鼓`），
 * 空文件夹也存在树里，不因为里面没东西而消失。这里用内存里的一份路径集合提供
 * sound2 与 files/assets.ts 实际用到的那几个函数，接口签名照 Gandi 的来：
 *   - SEP / joinPath / parentOf
 *   - listFolders(targetId) / createFolder(targetId, path)
 *   - renameFolder(targetId, path, nextPath) / moveFolder(targetId, path, into) / removeFolder
 *   - onTreeChanged / notifyTreeChanged
 */
import {engine, persistSoon} from './engine';

export const SEP = '/';

type Listener = () => void;

const listeners = new Set<Listener>();
const foldersByTarget = new Map<string, Set<string>>();

const setOf = (targetId: string): Set<string> => {
    let set = foldersByTarget.get(targetId);
    if (!set) {
        set = new Set();
        foldersByTarget.set(targetId, set);
    }
    return set;
};

export const onTreeChanged = (fn: Listener): (() => void) => {
    listeners.add(fn);
    return () => {
        listeners.delete(fn);
    };
};

export const notifyTreeChanged = (): void => {
    for (const fn of [...listeners]) {
        fn();
    }
};

const normalize = (path: string): string =>
    (path ?? '').split(SEP).map(part => part.trim()).filter(Boolean).join(SEP);

export const joinPath = (parent: string, name: string): string => {
    const a = normalize(parent);
    const b = normalize(name);
    if (!a) {
        return b;
    }
    if (!b) {
        return a;
    }
    return `${a}${SEP}${b}`;
};

export const parentOf = (path: string): string => {
    const at = path.lastIndexOf(SEP);
    return at < 0 ? '' : path.slice(0, at);
};

export const baseOf = (path: string): string => {
    const at = path.lastIndexOf(SEP);
    return at < 0 ? path : path.slice(at + 1);
};

export const isInside = (path: string, folder: string): boolean =>
    !!folder && path.startsWith(`${folder}${SEP}`);

/** 某角色名下所有文件夹（含空文件夹），按路径排序。 */
export const listFolders = (targetId: string): string[] => [...setOf(targetId)].sort();

/** 新建文件夹（连同缺少的祖先）。返回规整后的路径。 */
export const createFolder = (targetId: string, path: string): string => {
    const clean = normalize(path);
    if (!clean) {
        throw new Error('文件夹名不能为空');
    }
    const set = setOf(targetId);
    const parts = clean.split(SEP);
    for (let i = 1; i <= parts.length; i++) {
        set.add(parts.slice(0, i).join(SEP));
    }
    notifyTreeChanged();
    engine.vm.emit('targetsUpdate');
    persistSoon();
    return clean;
};

/** 把 path 下（含自己）的所有文件夹与声音的 folder 改到 next 前缀下。 */
const reprefix = (targetId: string, from: string, to: string): void => {
    const set = setOf(targetId);
    const moved: string[] = [];
    for (const folder of [...set]) {
        if (folder === from || isInside(folder, from)) {
            set.delete(folder);
            moved.push(folder);
        }
    }
    // 也把祖先补齐到 set 里（比如把 'A/B' 改名成 'X/Y' 时，'X' 应存在）
    for (const folder of moved) {
        const next = to + folder.slice(from.length);
        const parts = next.split(SEP);
        for (let i = 1; i <= parts.length; i++) {
            set.add(parts.slice(0, i).join(SEP));
        }
    }
    const target = engine.vm.getTarget(targetId);
    for (const sound of target?.sprite.sounds ?? []) {
        if (sound.folder === from || isInside(sound.folder, from)) {
            sound.folder = to + sound.folder.slice(from.length);
        }
    }
};

export const renameFolder = (targetId: string, path: string, nextPath: string): void => {
    const set = setOf(targetId);
    const from = normalize(path);
    const to = normalize(nextPath);
    if (!set.has(from) || from === to) {
        return;
    }
    if (!to) {
        throw new Error('文件夹名不能为空');
    }
    if (set.has(to) && !isInside(to, from)) {
        throw new Error('已有同名文件夹');
    }
    reprefix(targetId, from, to);
    notifyTreeChanged();
    engine.vm.emit('targetsUpdate');
    persistSoon();
};

/** 把文件夹挪到 into 下面（'' 表示根）。 */
export const moveFolder = (targetId: string, path: string, into: string): void => {
    const set = setOf(targetId);
    const from = normalize(path);
    const parent = normalize(into);
    if (!set.has(from)) {
        return;
    }
    if (parent === from || isInside(parent, from)) {
        throw new Error('不能把文件夹移到它自己里面');
    }
    const to = joinPath(parent, baseOf(from));
    if (to === from) {
        return;
    }
    if (set.has(to)) {
        throw new Error('目标里已有同名文件夹');
    }
    reprefix(targetId, from, to);
    notifyTreeChanged();
    engine.vm.emit('targetsUpdate');
    persistSoon();
};

/** 删掉文件夹本身以及它下面的子文件夹（声音由调用方先处理）。 */
export const removeFolder = (targetId: string, path: string): void => {
    const set = setOf(targetId);
    const from = normalize(path);
    for (const folder of [...set]) {
        if (folder === from || isInside(folder, from)) {
            set.delete(folder);
        }
    }
    notifyTreeChanged();
    engine.vm.emit('targetsUpdate');
    persistSoon();
};
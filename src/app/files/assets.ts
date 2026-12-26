/*
 * 声音资源（costume/sound）的操作层（SKYEditor 适配层）。
 *
 * Gandi 的 files/assets.ts 还要管造型、回收站、撤销栈；sound2 实际用到的只有
 * 「声音这一半」：列表、改名、移动、删除、复制、重排、按文件夹删。这里照着
 * Gandi 的接口签名实现同一套行为，打到迷你 VM（@/vm/engine）上。
 */
import {engine, persistSoon} from '@/vm/engine';
import {isInside, listFolders, notifyTreeChanged, onTreeChanged, removeFolder} from '@/vm/tree';

export type AssetKind = 'costume' | 'sound';

export interface AssetItem {
    kind: AssetKind;
    id: string;
    index: number;
    /** 显示名（去掉老前缀 `A//`）。 */
    name: string;
    /** 运行名。 */
    rawName: string;
    /** 所在文件夹，'' 表示根。 */
    folder: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    asset?: any | null;
    /** 声音时长（秒）。 */
    seconds?: number;
}

export const onAssetFoldersChanged = onTreeChanged;

const displayName = (name: string): string => (name.startsWith('A//') ? name.slice(3) : name);

export const listAssets = (targetId: string, kind: AssetKind): AssetItem[] => {
    const target = engine.vm.getTarget(targetId);
    if (!target || kind !== 'sound') {
        return [];
    }
    return target.getSounds().map((sound, index) => ({
        kind,
        id: sound.id,
        index,
        name: displayName(sound.name),
        rawName: sound.name,
        folder: sound.folder ?? '',
        seconds: sound.sampleCount && sound.rate ? sound.sampleCount / sound.rate : 0
    }));
};

export const listAssetFolders = (targetId: string, _kind?: AssetKind): string[] => listFolders(targetId);

export const renameAsset = (targetId: string, kind: AssetKind, index: number, name: string): void => {
    if (kind !== 'sound' || !name) {
        return;
    }
    const items = listAssets(targetId, kind);
    if (!items[index] || items[index].name === name) {
        return;
    }
    engine.vm.renameSoundAt(targetId, index, name);
    notifyTreeChanged();
};

export const moveAsset = (targetId: string, kind: AssetKind, index: number, folder: string): void => {
    if (kind !== 'sound') {
        return;
    }
    const target = engine.vm.getTarget(targetId);
    const sound = target?.sprite.sounds[index];
    if (!sound) {
        return;
    }
    sound.folder = folder;
    engine.vm.emit('targetsUpdate');
    notifyTreeChanged();
    persistSoon();
};

/**
 * 把一个声音对象加给角色，落进 folder；返回它的下标。
 * 调用的 vm.addSound 会把声音解好码再推进列表。
 */
export const addSoundInto = async (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sound: any, targetId: string, folder = ''
): Promise<number> => {
    sound.folder = folder;
    await engine.vm.addSound(sound, targetId);
    const target = engine.vm.getTarget(targetId);
    const found = target?.sprite.sounds.indexOf(sound) ?? -1;
    const list = target?.sprite.sounds ?? [];
    const index = found >= 0 ? found : list.length - 1;
    if (folder) {
        notifyTreeChanged();
        persistSoon();
    }
    return index;
};

/** 删掉某个文件夹及子文件夹里的声音，再把文件夹本身去掉。 */
export const deleteAssetFolder = (targetId: string, kind: AssetKind, path: string): void => {
    if (kind !== 'sound') {
        return;
    }
    const target = engine.vm.getTarget(targetId);
    if (!target) {
        return;
    }
    const inside = listAssets(targetId, kind)
        .filter(asset => asset.folder === path || isInside(asset.folder, path))
        .sort((a, b) => b.index - a.index);
    for (const asset of inside) {
        engine.vm.removeSoundAt(targetId, asset.index);
        engine.vm.runtime.emit('SOUNDS_CHANGED', targetId, ['delete', asset.id, {origin: 'editor'}]);
    }
    removeFolder(targetId, path);
    notifyTreeChanged();
    persistSoon();
};

export const deleteAsset = (targetId: string, kind: AssetKind, index: number): void => {
    if (kind !== 'sound') {
        return;
    }
    const item = listAssets(targetId, kind)[index];
    const removed = engine.vm.removeSoundAt(targetId, index);
    if (removed) {
        engine.vm.runtime.emit('SOUNDS_CHANGED', targetId, ['delete', item?.id ?? removed.id, {origin: 'editor'}]);
    }
    notifyTreeChanged();
    persistSoon();
};

export const reorderAsset = (targetId: string, kind: AssetKind, from: number, to: number): void => {
    if (kind !== 'sound' || from === to) {
        return;
    }
    engine.vm.moveSound(targetId, from, to);
    notifyTreeChanged();
};

export const duplicateAsset = async (targetId: string, kind: AssetKind, index: number): Promise<void> => {
    if (kind !== 'sound') {
        return;
    }
    await engine.vm.duplicateSoundAt(targetId, index);
    notifyTreeChanged();
};

/** 另一个角色的一条声音复制给这个角色（本工程只有一个角色，正常走不到）。 */
export const copyAssetTo = async (
    fromTargetId: string, kind: AssetKind, index: number, toTargetId: string, folder = ''
): Promise<void> => {
    if (kind !== 'sound' || fromTargetId === toTargetId) {
        return;
    }
    const from = engine.vm.getTarget(fromTargetId);
    const source = from?.sprite.sounds[index];
    const to = engine.vm.getTarget(toTargetId);
    if (!source || !to) {
        return;
    }
    const asset = engine.storage.createAsset('Sound', source.dataFormat, source.asset.data.slice(), null, true);
    await engine.vm.addSound({
        name: displayName(source.name),
        dataFormat: source.dataFormat,
        asset,
        md5: `${asset.assetId}.${source.dataFormat}`,
        assetId: asset.assetId,
        folder
    }, toTargetId);
    notifyTreeChanged();
};

/** 通用「加素材并落进文件夹」包装。 */
export const addAssetInto = async (
    targetId: string, kind: AssetKind, folder: string, add: () => Promise<unknown>,
    collect: (fn: () => void) => void = fn => fn()
): Promise<void> => {
    const before = listAssets(targetId, kind).length;
    await add();
    if (!folder) {
        return;
    }
    const after = listAssets(targetId, kind);
    for (let index = before; index < after.length; index++) {
        collect(() => moveAsset(targetId, kind, index, folder));
    }
};
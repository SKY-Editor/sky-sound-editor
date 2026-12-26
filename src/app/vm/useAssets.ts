import {useCallback, useEffect, useState} from 'react';
import {engine, targetById} from './engine';

export interface SoundItem {
    index: number;
    /** 显示名（去掉老式导入前缀 `A//`）。 */
    name: string;
    rawName: string;
    sampleCount: number;
    rate: number;
    /** 声音对象的 id（`sound.id`，不是 soundBank 的播放器 id）。 */
    id: string | null;
    libraryId: string | null;
}

const displayName = (name: string): string => (name.startsWith('A//') ? name.slice(3) : name);

const lastSounds = new Map<string, SoundItem[]>();

const sameSounds = (a: SoundItem[], b: SoundItem[]): boolean =>
    a.length === b.length && a.every((x, i) => {
        const y = b[i];
        return x.index === y.index && x.rawName === y.rawName && x.sampleCount === y.sampleCount &&
            x.rate === y.rate && x.id === y.id && x.libraryId === y.libraryId;
    });

const readSounds = (targetId: string | null): SoundItem[] => {
    if (!targetId) {
        return [];
    }
    const target = targetById(targetId);
    if (!target) {
        return [];
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const list: SoundItem[] = target.getSounds().map((s: any, index: number) => ({
        index,
        name: displayName(s.name),
        rawName: s.name,
        sampleCount: s.sampleCount ?? 0,
        rate: s.rate ?? 0,
        id: typeof s.id === 'string' ? s.id : null,
        libraryId: typeof s.libraryId === 'string' ? s.libraryId : null
    }));
    const was = lastSounds.get(targetId);
    if (was && sameSounds(was, list)) {
        return was;
    }
    lastSounds.set(targetId, list);
    return list;
};

/** 一个角色的声音列表，跟着 VM 的 targetsUpdate 走。 */
export const useSounds = (targetId: string | null): SoundItem[] => {
    const [items, setItems] = useState<{targetId: string | null; list: SoundItem[]}>(
        () => ({targetId, list: readSounds(targetId)})
    );

    const refresh = useCallback(() => {
        const list = readSounds(targetId);
        setItems(was => (was.targetId === targetId && was.list === list ? was : {targetId, list}));
    }, [targetId]);

    useEffect(() => {
        refresh();
        engine.vm.on('targetsUpdate', refresh);
        return () => {
            engine.vm.off('targetsUpdate', refresh);
        };
    }, [refresh]);

    return items.targetId === targetId ? items.list : readSounds(targetId);
};
/*
 * 资源库拖动载荷（SKYEditor 适配层）。
 *
 * 「用法拖动」（声音卡片拖进文件夹 / 别的角色）这段照 Gandi 的 library/dnd.ts 原样
 * 保留：SoundList 自己列表里的拖动重排、搬文件夹全靠它。资源库条目的拖动没有
 * 资源库，不发也不收。
 */
import type React from 'react';
import type {EntryType} from './useLibrary';

/** 两边的事件都带 dataTransfer；只用到这一个字段。 */
type AnyDragEvent = {dataTransfer: DataTransfer | null};

export const ASSET_MIME = 'application/x-gandi-asset';

export interface AssetDragPayload {
    kind: 'costume' | 'sound';
    fromTargetId: string;
    index: number;
    name: string;
}

/** 种类写进类型名：dragover 期间只能读 types。 */
export const assetMime = (kind: 'costume' | 'sound'): string => `${ASSET_MIME}-${kind}`;

let assetInFlight: {kind: 'costume' | 'sound'; fromTargetId: string} | null = null;

/** 正在拖的用法是谁的哪一类；没在拖（或不是用法拖动）是 null。 */
export const assetDragInFlight = (): {kind: 'costume' | 'sound'; fromTargetId: string} | null =>
    assetInFlight;

export const startAssetDrag = (e: React.DragEvent, payload: AssetDragPayload): void => {
    e.dataTransfer.setData(ASSET_MIME, JSON.stringify(payload));
    e.dataTransfer.setData(assetMime(payload.kind), '1');
    const record = {kind: payload.kind, fromTargetId: payload.fromTargetId};
    assetInFlight = record;
    window.addEventListener('dragend', () => {
        if (assetInFlight === record) {
            assetInFlight = null;
        }
    }, {once: true});
};

/** dragover 期间判断：拖的是不是一个用法（可选：某一类）。只看 `types`。 */
export const hasAssetType = (e: AnyDragEvent, kind?: 'costume' | 'sound'): boolean => {
    const types = e.dataTransfer?.types;
    if (!types) {
        return false;
    }
    return Array.from(types).includes(kind ? assetMime(kind) : ASSET_MIME);
};

/** 落下时读用法载荷；不是拖用法返回 null。 */
export const readAssetDrop = (e: AnyDragEvent): AssetDragPayload | null => {
    const raw = e.dataTransfer?.getData(ASSET_MIME);
    if (!raw) {
        return null;
    }
    try {
        const got = JSON.parse(raw) as Partial<AssetDragPayload>;
        if (typeof got.fromTargetId !== 'string' || typeof got.index !== 'number') {
            return null;
        }
        if (got.kind !== 'costume' && got.kind !== 'sound') {
            return null;
        }
        return {
            kind: got.kind,
            fromTargetId: got.fromTargetId,
            index: got.index,
            name: String(got.name ?? '')
        };
    } catch {
        return null;
    }
};

/* ---- 资源库条目拖动：本宿主没有资源库，不发也不收 ---- */

export const LIB_MIME = 'application/x-gandi-library';

export interface LibPayload {
    entryId: string;
    entryIds: string[];
    type: EntryType;
    name: string;
}

export const libType = (t: EntryType): string => `${LIB_MIME}-${t}`;
export const libraryDragInFlight = (): LibPayload | null => null;
export const hasLibraryType = (_e: AnyDragEvent, _type?: EntryType): boolean => false;
export const readLibraryDrop = (_e: AnyDragEvent): LibPayload | null => null;
export const readLibraryIds = (_e: AnyDragEvent): string[] => [];
export const libEntryIdsOf = (_lib: LibPayload, _type: EntryType): string[] => [];
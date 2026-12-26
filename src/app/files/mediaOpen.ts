/*
 * 「打开的文件」状态（SKYEditor 适配层）。
 *
 * Gandi 的 mediaOpen 还负责把文件开进停靠面板；本宿主没有文件面板，所以
 * audioSource 永远是 null —— sound2 的 SoundEditor 因此一直停在角色声音这一侧。
 * 其余那些 mode / revision / guard 全是小状态机，照 Gandi 的语义实现。
 */
import {useSyncExternalStore} from 'react';

type MediaKind = 'image' | 'audio' | 'video';
type MediaSource = {id: string; revision: number} | null;

let image: MediaSource = null;
const audio: MediaSource = null;
let video: MediaSource = null;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void): (() => void) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};
const publish = (): void => listeners.forEach(fn => fn());
export const onMediaSourceChanged = subscribe;

export const imageSource = (): MediaSource => image;
export const audioSource = (): MediaSource => audio;
export const videoSource = (): MediaSource => video;
export const useImageSource = (): MediaSource => useSyncExternalStore(subscribe, imageSource);
export const useAudioSource = (): MediaSource => useSyncExternalStore(subscribe, audioSource);
export const useVideoSource = (): MediaSource => useSyncExternalStore(subscribe, videoSource);

export type AudioMode = 'preview' | 'edit';
let audioMode: AudioMode = 'edit';
let audioModeGuard: ((mode: AudioMode) => Promise<boolean>) | undefined;

export const getAudioMode = (): AudioMode => audioMode;
export const useAudioMode = (): AudioMode => useSyncExternalStore(subscribe, getAudioMode);

export const registerAudioModeGuard = (guard: (mode: AudioMode) => Promise<boolean>): (() => void) => {
    audioModeGuard = guard;
    return () => {
        if (audioModeGuard === guard) {
            audioModeGuard = undefined;
        }
    };
};

let audioModeRequest = 0;
export const setAudioMode = async (mode: AudioMode): Promise<boolean> => {
    const request = ++audioModeRequest;
    if (mode === audioMode) {
        return true;
    }
    if (audioModeGuard && !await audioModeGuard(mode)) {
        return false;
    }
    if (request !== audioModeRequest) {
        return false;
    }
    audioMode = mode;
    publish();
    return true;
};

const dirtyReaders: Partial<Record<MediaKind, () => boolean>> = {};
const externalRevisions: Record<MediaKind, number> = {image: 0, audio: 0, video: 0};

export const registerMediaDirty = (kind: MediaKind, reader: () => boolean): (() => void) => {
    dirtyReaders[kind] = reader;
    return () => {
        if (dirtyReaders[kind] === reader) {
            delete dirtyReaders[kind];
        }
    };
};

export const mediaExternalRevision = (kind: MediaKind): number => externalRevisions[kind];

export const useMediaExternalRevision = (kind: MediaKind): number =>
    useSyncExternalStore(subscribe, () => mediaExternalRevision(kind));

export const clearMediaExternalRevision = (kind: MediaKind): void => {
    externalRevisions[kind] = 0;
    publish();
};

/** Why we are asking: a switch keeps the tab, closing it throws the edits away. */
export type MediaLeave = 'switch' | 'close';

const canLeave: Partial<Record<MediaKind, (why: MediaLeave) => boolean>> = {};

export const registerMediaLeaveGuard = (
    kind: MediaKind, guard: (why: MediaLeave) => boolean
): (() => void) => {
    canLeave[kind] = guard;
    return () => {
        if (canLeave[kind] === guard) {
            delete canLeave[kind];
        }
    };
};

/** 回到角色的素材：本宿主没有打开的文件，这里只是通知一声。 */
export const clearMediaSource = (kind: MediaKind): void => {
    if (canLeave[kind] && !canLeave[kind]('switch')) {
        return;
    }
    if (kind === 'image') {
        image = null;
    }
    if (kind === 'video') {
        video = null;
    }
    externalRevisions[kind] = 0;
    publish();
};

export const openMediaInEditor = async (): Promise<void> => {
    /* 本宿主没有文件面板，不打开任何文件。 */
};
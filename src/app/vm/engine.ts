/*
 * 迷你 VM 宿主（SKYEditor 适配层）。
 *
 * Gandi3 的 sound2 源码原样拷来，它只通过 `@/vm/engine` 的 `engine` 这个门
 * 跟「VM」打交道。本文件提供一个最小可用的替代品：一个角色（sky-sprite-1）、
 * 它的声音列表（WAV 字节 + 解码后的 AudioBuffer）、事件（targetsUpdate /
 * SOUNDS_CHANGED）、以及把声音持久化到 IndexedDB。
 *
 * 这一层只实现 sound2 与拷贝过来的 Gandi 应用模块实际用到的那部分接口，
 * 接口形状照着 Gandi 的 `src/vm/engine.ts` / `io/vmBridge.ts` 对齐：
 *   - `engine.vm.runtime.getTargetById(id)`
 *   - `engine.vm.runtime.audioEngine.audioContext`
 *   - `engine.vm.addSound(sound, targetId)`（异步：解码完再进列表）
 *   - `engine.vm.updateSoundBufferById(targetId, soundId, buffer, bytes, {propagate})`
 *   - `engine.storage.createAsset(AssetType.Sound, 'wav', bytes, null, true)`
 *   - `vm.on('targetsUpdate')` / `runtime.on('SOUNDS_CHANGED', (targetId, change) => …)`
 */

type Listener = (...args: any[]) => void; // eslint-disable-line @typescript-eslint/no-explicit-any

class Emitter {
    private listeners = new Map<string, Set<Listener>>();

    on (event: string, fn: Listener): void {
        let set = this.listeners.get(event);
        if (!set) {
            set = new Set();
            this.listeners.set(event, set);
        }
        set.add(fn);
    }

    off (event: string, fn: Listener): void {
        this.listeners.get(event)?.delete(fn);
    }

    emit (event: string, ...args: unknown[]): void {
        const set = this.listeners.get(event);
        if (!set) {
            return;
        }
        for (const fn of [...set]) {
            try {
                fn(...args);
            } catch (error) {
                console.error(`[sky-sound-editor] listener for "${event}" failed`, error);
            }
        }
    }
}

/* ------------------------------------------------------------------ *
 * MD5（assetId / md5 文件名要用；WebCrypto 没有 MD5，这里自带一份）
 * ------------------------------------------------------------------ */

const MD5_S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
];
const MD5_K: number[] = [];
for (let i = 0; i < 64; i++) {
    MD5_K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);
}

export const md5Hex = (input: Uint8Array): string => {
    const len = input.length;
    const total = (((len + 8) >> 6) + 1) << 6;
    const padded = new Uint8Array(total);
    padded.set(input);
    padded[len] = 0x80;
    const view = new DataView(padded.buffer);
    const bitLen = len * 8;
    view.setUint32(total - 8, bitLen >>> 0, true);
    view.setUint32(total - 4, Math.floor(bitLen / 0x100000000), true);

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;
    const M = new Uint32Array(16);
    for (let chunk = 0; chunk < total; chunk += 64) {
        for (let i = 0; i < 16; i++) {
            M[i] = view.getUint32(chunk + i * 4, true);
        }
        let A = a0;
        let B = b0;
        let C = c0;
        let D = d0;
        for (let i = 0; i < 64; i++) {
            let F: number;
            let g: number;
            if (i < 16) {
                F = (B & C) | (~B & D);
                g = i;
            } else if (i < 32) {
                F = (D & B) | (~D & C);
                g = (5 * i + 1) % 16;
            } else if (i < 48) {
                F = B ^ C ^ D;
                g = (3 * i + 5) % 16;
            } else {
                F = C ^ (B | ~D);
                g = (7 * i) % 16;
            }
            const sum = (A + F + MD5_K[i] + M[g]) >>> 0;
            const rot = MD5_S[i];
            const rotated = ((sum << rot) | (sum >>> (32 - rot))) >>> 0;
            A = D;
            D = C;
            C = B;
            B = (B + rotated) >>> 0;
        }
        a0 = (a0 + A) >>> 0;
        b0 = (b0 + B) >>> 0;
        c0 = (c0 + C) >>> 0;
        d0 = (d0 + D) >>> 0;
    }
    const out = new Uint8Array(16);
    const ov = new DataView(out.buffer);
    ov.setUint32(0, a0, true);
    ov.setUint32(4, b0, true);
    ov.setUint32(8, c0, true);
    ov.setUint32(12, d0, true);
    let hex = '';
    for (const byte of out) {
        hex += byte.toString(16).padStart(2, '0');
    }
    return hex;
};

/* ------------------------------------------------------------------ *
 * 存储 / 资产
 * ------------------------------------------------------------------ */

export const AssetType = {
    ImageBitmap: 'ImageBitmap',
    ImageVector: 'ImageVector',
    Sound: 'Sound',
    Project: 'Project'
} as const;

export interface MiniAsset {
    assetType: string;
    dataFormat: string;
    data: Uint8Array;
    assetId: string;
    id: string;
}

const createAsset = (
    assetType: string, dataFormat: string, data: Uint8Array | ArrayBuffer, _store: null, computeId: boolean
): MiniAsset => {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    const assetId = computeId ? md5Hex(bytes) : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return {assetType, dataFormat, data: bytes, assetId, id: assetId};
};

/* ------------------------------------------------------------------ *
 * 共享 AudioContext 与解码
 * ------------------------------------------------------------------ */

let sharedContext: AudioContext | null = null;

export const sharedAudioContext = (): AudioContext => {
    if (!sharedContext) {
        sharedContext = new AudioContext();
    }
    return sharedContext;
};

const decodeBytes = async (bytes: Uint8Array): Promise<AudioBuffer> => {
    const copy = bytes.slice().buffer;
    return sharedAudioContext().decodeAudioData(copy);
};

/* ------------------------------------------------------------------ *
 * 声音 / 角色
 * ------------------------------------------------------------------ */

export interface MiniSound {
    id: string;
    soundId: string;
    name: string;
    dataFormat: string;
    asset: MiniAsset;
    assetId: string;
    md5: string;
    sampleCount: number;
    rate: number;
    folder: string;
    libraryId: string | null;
}

export const SKY_TARGET_ID = 'sky-sprite-1';
export const SKY_SCENE_ID = 'sky-scene-1';

let nextSeq = 1;
const newSoundId = (): string => `sky-snd-${Date.now().toString(36)}-${(nextSeq++).toString(36)}`;

/** 默认角色：一个名为「角色 1」的舞台外角色，sound2 的声音列表挂在它身上。 */
class MiniTarget {
    id: string;
    isStage = false;
    name: string;
    sprite: {
        sounds: MiniSound[];
        soundBank: {getSoundPlayer: (soundId: string) => {buffer: AudioBuffer | null}};
    };

    constructor (id: string, name: string) {
        this.id = id;
        this.name = name;
        this.sprite = {
            sounds: [],
            soundBank: {
                getSoundPlayer: (soundId: string) => ({buffer: buffers.get(soundId) ?? null})
            }
        };
    }

    getName (): string {
        return this.name;
    }

    getSounds (): MiniSound[] {
        return this.sprite.sounds;
    }

    getCostumes (): unknown[] {
        return [];
    }

    renameSound (index: number, name: string): void {
        const sound = this.sprite.sounds[index];
        if (sound) {
            renameSoundObject(this, sound, name);
        }
    }

    deleteSound (index: number): void {
        const [removed] = this.sprite.sounds.splice(index, 1);
        if (removed) {
            buffers.delete(removed.soundId);
        }
    }
}

/** 解码结果：soundId → AudioBuffer。 */
const buffers = new Map<string, AudioBuffer>();

const displayName = (name: string): string => (name.startsWith('A//') ? name.slice(3) : name);

/** 给新声音挑一个不重名的名字（和 VM 一样，重名自动加数字）。 */
const uniqueName = (target: MiniTarget, wanted: string, except?: MiniSound): string => {
    const base = wanted || '声音';
    const taken = new Set(
        target.sprite.sounds.filter(s => s !== except).map(s => displayName(s.name))
    );
    if (!taken.has(base)) {
        return base;
    }
    for (let n = 2; n < 10000; n++) {
        const candidate = `${base}${n}`;
        if (!taken.has(candidate)) {
            return candidate;
        }
    }
    return `${base}-${Date.now()}`;
};

const renameSoundObject = (target: MiniTarget, sound: MiniSound, name: string): void => {
    if (!name || displayName(sound.name) === name) {
        return;
    }
    sound.name = uniqueName(target, name, sound);
};

/* ------------------------------------------------------------------ *
 * MiniVm
 * ------------------------------------------------------------------ */

interface Runtime extends Emitter {
    targets: MiniTarget[];
    getTargetById: (id: string | null | undefined) => MiniTarget | null;
    audioEngine: {readonly audioContext: AudioContext};
    // sound2 的 vmBridge 里还有场景卸载兜底分支（本宿主走不到），照 VM 的形状留个口。
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    scenes?: any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    [key: string]: any;
}

class MiniVm extends Emitter {
    runtime: Runtime;
    storage: {
        AssetType: typeof AssetType;
        createAsset: typeof createAsset;
    };

    // 没有资源库（Gandi 的 vm.library 是 scratch-vm 的资源库对象；本宿主恒为 null）。
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    library: any = null;

    constructor () {
        super();
        const target = new MiniTarget(SKY_TARGET_ID, '角色 1');
        const runtime = new Emitter() as Runtime;
        runtime.targets = [target];
        runtime.getTargetById = (id) => (
            id === target.id ? target : null
        );
        runtime.audioEngine = {
            get audioContext () {
                return sharedAudioContext();
            }
        };
        this.runtime = runtime;
        this.storage = {AssetType, createAsset};
    }

    getTarget (targetId?: string | null): MiniTarget | null {
        return this.runtime.getTargetById(targetId ?? SKY_TARGET_ID);
    }

    /**
     * 加一个声音：先解码（与 VM 一样，解码完才进列表），再补上 id / rate / sampleCount。
     */
    async addSound (
        sound: {name?: string; dataFormat?: string; asset: MiniAsset; md5?: string; assetId?: string; folder?: string},
        targetId?: string
    ): Promise<void> {
        const target = this.getTarget(targetId);
        if (!target) {
            throw new Error('找不到角色');
        }
        const asset = sound.asset;
        const buffer = await decodeBytes(asset.data);
        const id = newSoundId();
        const made: MiniSound = {
            id,
            soundId: id,
            name: uniqueName(target, sound.name ?? ''),
            dataFormat: sound.dataFormat ?? asset.dataFormat ?? 'wav',
            asset,
            assetId: asset.assetId,
            md5: sound.md5 ?? `${asset.assetId}.${asset.dataFormat}`,
            sampleCount: buffer.length,
            rate: buffer.sampleRate,
            folder: sound.folder ?? '',
            libraryId: null
        };
        buffers.set(made.soundId, buffer);
        target.sprite.sounds.push(made);
        this.emit('targetsUpdate');
        this.runtime.emit('SOUNDS_CHANGED', target.id, ['add', made.id, {origin: 'editor', assetId: made.assetId}]);
        persist();
    }

    /**
     * 把改过的声音写回（sound2 的「存回 / 渲染」都走这里）。
     * 同步完成，并在调用内同步发 SOUNDS_CHANGED（与 Gandi VM 一致）。
     */
    updateSoundBufferById (
        targetId: string, soundId: string, buffer: AudioBuffer, bytes: Uint8Array, options?: {propagate?: boolean}
    ): void {
        const target = this.getTarget(targetId);
        const sound = target?.sprite.sounds.find(s => s.id === soundId || s.soundId === soundId);
        if (!sound) {
            throw new Error('声音已被删除');
        }
        const asset = createAsset('Sound', 'wav', bytes, null, true);
        sound.asset = asset;
        sound.assetId = asset.assetId;
        sound.md5 = `${asset.assetId}.wav`;
        sound.dataFormat = 'wav';
        sound.sampleCount = buffer.length;
        sound.rate = buffer.sampleRate;
        buffers.set(sound.soundId, buffer);
        this.emit('targetsUpdate');
        this.runtime.emit('SOUNDS_CHANGED', targetId, [
            'update', sound.id, {origin: 'editor', assetId: asset.assetId, propagate: !!options?.propagate}
        ]);
        persist();
    }

    /** 复制一条声音（返回新条目）。 */
    async duplicateSoundAt (targetId: string, index: number): Promise<MiniSound | null> {
        const target = this.getTarget(targetId);
        const source = target?.sprite.sounds[index];
        if (!target || !source) {
            return null;
        }
        const asset = createAsset('Sound', source.dataFormat, source.asset.data.slice(), null, true);
        const id = newSoundId();
        const made: MiniSound = {
            ...source,
            id,
            soundId: id,
            name: uniqueName(target, `${displayName(source.name)} 副本`),
            asset,
            assetId: asset.assetId,
            md5: `${asset.assetId}.${source.dataFormat}`,
            folder: source.folder
        };
        const buffer = buffers.get(source.soundId);
        if (buffer) {
            buffers.set(made.soundId, buffer);
        } else {
            try {
                buffers.set(made.soundId, await decodeBytes(asset.data));
            } catch {
                /* 解不开的副本先没有 buffer */
            }
        }
        target.sprite.sounds.splice(index + 1, 0, made);
        this.emit('targetsUpdate');
        this.runtime.emit('SOUNDS_CHANGED', target.id, ['add', made.id, {origin: 'editor'}]);
        persist();
        return made;
    }

    /** 删掉一条声音（不发事件，由调用方决定）。 */
    removeSoundAt (targetId: string, index: number): MiniSound | null {
        const target = this.getTarget(targetId);
        if (!target) {
            return null;
        }
        const [removed] = target.sprite.sounds.splice(index, 1);
        if (removed) {
            buffers.delete(removed.soundId);
        }
        this.emit('targetsUpdate');
        persist();
        return removed ?? null;
    }

    /** 重新排序。 */
    moveSound (targetId: string, from: number, to: number): void {
        const target = this.getTarget(targetId);
        if (!target) {
            return;
        }
        const list = target.sprite.sounds;
        if (from < 0 || from >= list.length || to < 0 || to >= list.length || from === to) {
            return;
        }
        const [moved] = list.splice(from, 1);
        list.splice(to, 0, moved);
        this.emit('targetsUpdate');
        persist();
    }

    renameSoundAt (targetId: string, index: number, name: string): void {
        const target = this.getTarget(targetId);
        const sound = target?.sprite.sounds[index];
        if (target && sound) {
            renameSoundObject(target, sound, name);
            this.emit('targetsUpdate');
            persist();
        }
    }

    forkSoundUse (_targetId?: string, _soundId?: string): void {
        /* 没有资源库，每条声音都是独用的，没有可 fork 的。 */
    }

    toJSON (..._args: unknown[]): string {
        const target = this.getTarget(SKY_TARGET_ID);
        return JSON.stringify({
            targets: [{
                id: SKY_TARGET_ID,
                name: target?.name ?? '角色 1',
                sounds: (target?.getSounds() ?? []).map(s => ({id: s.id, name: s.name}))
            }]
        });
    }
}

/* ------------------------------------------------------------------ *
 * 持久化（IndexedDB）
 * ------------------------------------------------------------------ */

interface StoredSound {
    id: string;
    name: string;
    dataFormat: string;
    folder: string;
    bytes: Uint8Array;
}

const DB_NAME = 'sky-sound-editor';
const DB_STORE = 'project';
const DB_KEY = 'current';

let dbPromise: Promise<IDBDatabase | null> | null = null;

const openDb = (): Promise<IDBDatabase | null> => {
    if (dbPromise) {
        return dbPromise;
    }
    dbPromise = new Promise(resolve => {
        try {
            if (typeof indexedDB === 'undefined') {
                resolve(null);
                return;
            }
            const request = indexedDB.open(DB_NAME, 1);
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains(DB_STORE)) {
                    db.createObjectStore(DB_STORE);
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
    return dbPromise;
};

let persistTimer = 0;

const snapshot = (): StoredSound[] => {
    const target = vm.getTarget(SKY_TARGET_ID);
    return (target?.getSounds() ?? []).map(s => ({
        id: s.id,
        name: s.name,
        dataFormat: s.dataFormat,
        folder: s.folder,
        bytes: s.asset.data
    }));
};

const writeNow = async (): Promise<void> => {
    const db = await openDb();
    if (!db) {
        return;
    }
    try {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(snapshot(), DB_KEY);
    } catch (error) {
        console.warn('[sky-sound-editor] 保存失败', error);
    }
};

/** 防抖 600ms 落盘。 */
function persist (): void {
    if (persistTimer) {
        window.clearTimeout(persistTimer);
    }
    persistTimer = window.setTimeout(() => {
        persistTimer = 0;
        void writeNow();
    }, 600);
}

/** 给同一工程里改声音 / 文件夹的其它适配模块用的落盘入口。 */
export const persistSoon = (): void => persist();

const readStored = async (): Promise<StoredSound[]> => {
    const db = await openDb();
    if (!db) {
        return [];
    }
    return new Promise(resolve => {
        try {
            const request = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(DB_KEY);
            request.onsuccess = () => {
                const value = request.result;
                resolve(Array.isArray(value) ? (value as StoredSound[]) : []);
            };
            request.onerror = () => resolve([]);
        } catch {
            resolve([]);
        }
    });
};

/* ------------------------------------------------------------------ *
 * 单例 + 启动加载
 * ------------------------------------------------------------------ */

export const engine = {
    vm: new MiniVm(),
    storage: {
        AssetType,
        createAsset
    },
    setEditingTarget: (_targetId: string): void => undefined
};

const vm = engine.vm;

export const targetById = (targetId: string | null | undefined): MiniTarget | null =>
    (targetId ? vm.getTarget(targetId) : null);

/** 从 IndexedDB 读回上次的声音（解码后进列表）。挂载前调用一次。 */
export const loadStoredSounds = async (): Promise<void> => {
    const stored = await readStored();
    const target = vm.getTarget(SKY_TARGET_ID);
    if (!target || !stored.length) {
        return;
    }
    for (const item of stored) {
        try {
            const bytes = item.bytes instanceof Uint8Array ? item.bytes : new Uint8Array(item.bytes as ArrayBufferLike);
            const asset = createAsset('Sound', item.dataFormat || 'wav', bytes, null, true);
            const buffer = await decodeBytes(asset.data);
            const sound: MiniSound = {
                id: item.id,
                soundId: item.id,
                name: item.name,
                dataFormat: item.dataFormat || 'wav',
                asset,
                assetId: asset.assetId,
                md5: `${asset.assetId}.${asset.dataFormat}`,
                sampleCount: buffer.length,
                rate: buffer.sampleRate,
                folder: item.folder ?? '',
                libraryId: null
            };
            buffers.set(sound.soundId, buffer);
            target.sprite.sounds.push(sound);
        } catch (error) {
            console.warn('[sky-sound-editor] 无法读取已保存的声音', item.name, error);
        }
    }
    vm.emit('targetsUpdate');
};

/** 清空当前工程的全部声音（CLI / 自测用）。 */
export const clearAllSounds = (): void => {
    const target = vm.getTarget(SKY_TARGET_ID);
    if (!target) {
        return;
    }
    for (const sound of target.sprite.sounds) {
        buffers.delete(sound.soundId);
    }
    target.sprite.sounds.splice(0);
    vm.emit('targetsUpdate');
    persist();
};
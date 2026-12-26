/*
 * Scratch 声音素材库（SKYEditor 适配层）。
 *
 * 目录数据（353 条官方声音）与 Gandi 的 libraries/sounds.json 一致；下载地址用
 * Scratch 官方资源 CDN。Gandi 原版会优先走它的资源镜像，这里没有镜像，两路都是
 * Scratch 官方地址。
 */
import soundsJson from './sounds.json';
import {engine} from '@/vm/engine';
import {addSoundInto} from '@/files/assets';

export interface LibraryItem {
    name: string;
    tags: string[];
    md5ext?: string;
    assetId?: string;
    dataFormat?: string;
    sampleCount?: number;
    rate?: number;
    // 其余字段（封面、时长等）sound2 不读，原样保留。
    [key: string]: unknown;
}

export const SOUNDS: LibraryItem[] = soundsJson as unknown as LibraryItem[];

const SCRATCH_ASSET_HOSTS = [
    'https://cdn.assets.scratch.mit.edu/internalapi/asset/',
    'https://assets.scratch.mit.edu/internalapi/asset/'
];

/** 单个镜像等多久算超时。国内直连 Scratch 素材站通常连不上，不能无限等。 */
const FETCH_TIMEOUT_MS = 20000;

/**
 * 两个官方地址同时要，谁先回来用谁；都失败 / 超时抛错（调用方会 toast）。
 * Gandi 线上用自己的素材镜像，本宿主没有镜像，只剩 Scratch 官方两路。
 */
const fetchLibraryBytes = (md5ext: string): Promise<Uint8Array> => {
    const urls = SCRATCH_ASSET_HOSTS.map(host => `${host}${md5ext}/get/`);
    const controllers = urls.map(() => new AbortController());
    return new Promise((resolve, reject) => {
        let pending = urls.length;
        let settled = false;
        let lastError: unknown = null;
        const timers: number[] = [];
        const stop = (): void => {
            for (const timer of timers) {
                window.clearTimeout(timer);
            }
        };
        urls.forEach((url, index) => {
            timers[index] = window.setTimeout(() => controllers[index].abort(), FETCH_TIMEOUT_MS);
            fetch(url, {mode: 'cors', signal: controllers[index].signal})
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}`);
                    }
                    return response.arrayBuffer();
                })
                .then(buffer => {
                    if (settled) {
                        return;
                    }
                    settled = true;
                    stop();
                    controllers.forEach((controller, other) => {
                        if (other !== index) {
                            controller.abort();
                        }
                    });
                    resolve(new Uint8Array(buffer));
                })
                .catch((error: unknown) => {
                    lastError = error;
                    pending -= 1;
                    if (!settled && pending === 0) {
                        settled = true;
                        stop();
                        reject(new Error(`素材下载失败（请检查能否访问 Scratch 素材站）：${String(lastError)}`));
                    }
                });
        });
    });
};

/** 缩略图地址；本库不展示缩略图（showThumbnails 为 false），保留接口。 */
export const thumbnailUrl = (_item: LibraryItem): string => '';

/**
 * 把素材库里的一条声音加进角色的声音列表。
 * 下载字节 → 建资产（md5 即文件内容哈希，assetId 与 md5 一致）→ 交给 vm。
 */
export const addSoundFromLibrary = async (item: LibraryItem, targetId: string, folder = ''): Promise<void> => {
    const md5ext = String(item.md5ext ?? '');
    const format = md5ext.includes('.') ? md5ext.slice(md5ext.lastIndexOf('.') + 1).toLowerCase() : 'wav';
    const bytes = await fetchLibraryBytes(md5ext);
    const storage = engine.storage;
    const asset = storage.createAsset(storage.AssetType.Sound, format, bytes, null, true);
    await addSoundInto({
        name: item.name,
        dataFormat: format,
        md5: md5ext,
        asset,
        assetId: asset.assetId
    }, targetId, folder);
};
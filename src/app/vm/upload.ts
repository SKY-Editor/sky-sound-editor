/*
 * 把用户选的音频文件读成「声音」（SKYEditor 适配层）。
 *
 * Gandi 的 vm/upload.ts 还处理造型、SVG、GIF；sound2 只需要声音这两个函数，
 * 这里按同样的接口签名实现：字节进 storage 换一个 assetId，再交给 vm.addSound。
 */
import {engine} from './engine';
import {t} from '@/i18n';

export interface VmSound {
    name: string;
    dataFormat: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    asset: any;
    md5: string;
    assetId: string;
}

const SOUND_FORMATS: Record<string, string> = {
    'audio/mp3': 'mp3',
    'audio/mpeg': 'mp3',
    'audio/wav': 'wav',
    'audio/wave': 'wav',
    'audio/x-wav': 'wav',
    'audio/x-pn-wav': 'wav'
};

const soundFormatOf = (file: File): string => {
    if (SOUND_FORMATS[file.type]) {
        return SOUND_FORMATS[file.type];
    }
    const ext = /\.([^.]+)$/.exec(file.name)?.[1]?.toLowerCase() ?? '';
    return ext === 'mp3' || ext === 'wav' ? ext : '';
};

export const isSoundFile = (file: File): boolean => soundFormatOf(file) !== '';
export const isSoundType = (type: string): boolean => Boolean(SOUND_FORMATS[type]);

const baseName = (file: File): string => file.name.replace(/\.[^.]+$/, '');

/** 把一个音频文件读成声音对象，不交给任何角色。 */
export const parseSoundFile = async (file: File): Promise<VmSound> => {
    const format = soundFormatOf(file);
    if (!format) {
        throw new Error(t('不支持的音频格式：{p}', {p: file.type || file.name}));
    }
    const buffer = await file.arrayBuffer();
    const storage = engine.storage;
    const asset = storage.createAsset(storage.AssetType.Sound, format, new Uint8Array(buffer), null, true);
    return {
        name: baseName(file),
        dataFormat: format,
        asset,
        md5: `${asset.assetId}.${format}`,
        assetId: asset.assetId
    };
};

/** 把音频文件加给角色，返回它得到的名字。 */
export const uploadSound = async (file: File, targetId: string): Promise<string> => {
    const vmSound = await parseSoundFile(file);
    await engine.vm.addSound(vmSound, targetId);
    return vmSound.name;
};
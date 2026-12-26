/*
 * 散装音频文件的读写（SKYEditor 适配层）。
 *
 * 只有从文件面板打开音频文件（followMedia）时才用得到；本宿主不挂文件面板，
 * 这几个函数走不到。签名照 Gandi 的 files/audioFiles.ts，实现用 sound2 自己的
 * 离线渲染 + encodeWav；MP3 重编码在 Gandi 那边靠 lamejs，这里没装那个依赖，
 * 直接按 Gandi 的失败路径报「无法以原格式编码此音频」。
 */
import {ctx} from '@/sound2/audio/context';
import {renderClipsSync} from '@/sound2/model/clip';
import type {SampleDoc} from '@/sound2/model/types';
import {encodeWav} from '@/sound2/io/wav';
import {t} from '@/i18n';
import {getFileById, readFileBytes, writeFileBytesById, createFile, freeName, currentFiles} from './gandiFiles';

/** 直接解码原文件；不往角色里加临时声音。 */
export const decodeAudioFile = async (id: string): Promise<AudioBuffer> => {
    const bytes = readFileBytes(id);
    if (!bytes) {
        throw new Error(t('音频文件已被删除'));
    }
    return ctx().decodeAudioData(new Uint8Array(bytes).buffer);
};

export const sampleToBuffer = (doc: SampleDoc): AudioBuffer => {
    const samples = renderClipsSync(doc);
    const buffer = ctx().createBuffer(Math.max(1, samples.length), Math.max(1, samples[0]?.length ?? 0), doc.sampleRate);
    samples.forEach((channel, i) => buffer.copyToChannel(new Float32Array(channel), i));
    return buffer;
};

/** 有损 MIDI 导出：在源文件旁边另存一份，不动原文件。 */
export const saveMidiAsCopy = (id: string, bytes: Uint8Array): string => {
    const file = getFileById(id);
    if (!file) {
        throw new Error(t('MIDI 文件已被删除'));
    }
    const base = freeName(t('{name} 副本', {name: file.name}), file.dataFormat, currentFiles(), file);
    return createFile(base, 'File', bytes, file, file.dataFormat).path;
};

/** 另存为新的 WAV（源文件旁边）。 */
export const saveAudioAsWav = (id: string, doc: SampleDoc): string => {
    const file = getFileById(id);
    if (!file) {
        throw new Error(t('音频文件已被删除'));
    }
    const base = freeName(file.name, 'wav', currentFiles(), file);
    const made = createFile(base, 'File', encodeWav(sampleToBuffer(doc)), file, 'wav');
    return made.path;
};

export const saveAudioMp3 = (_id: string, _doc: SampleDoc): void => {
    throw new Error(t('无法以原格式编码此音频'));
};

export const saveAudioWav = (id: string, doc: SampleDoc): void => {
    const file = getFileById(id);
    if (!file || file.dataFormat.toLowerCase() !== 'wav') {
        throw new Error(t('无法以原格式编码此音频'));
    }
    writeFileBytesById(id, encodeWav(sampleToBuffer(doc)));
};
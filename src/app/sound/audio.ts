/*
 * 录音弹窗（RecordModal）用到的两件音频小事：WAV 编码与试听播放。
 * Gandi 原来的 sound/audio.ts 还带着 AudioEffects / AudioBufferPlayer；录音弹窗
 * 只用 encodeWav 和 play 两个，这里按原签名实现。
 */
import {sharedAudioContext} from '@/vm/engine';

/** 16 位 PCM WAV：44 字节头 + 交织采样。 */
export const encodeWav = (buffer: AudioBuffer): Uint8Array => {
    const channels = buffer.numberOfChannels;
    const frames = buffer.length;
    const bytes = new ArrayBuffer(44 + (frames * channels * 2));
    const view = new DataView(bytes);
    const text = (offset: number, s: string): void => {
        for (let i = 0; i < s.length; i++) {
            view.setUint8(offset + i, s.charCodeAt(i));
        }
    };

    text(0, 'RIFF');
    view.setUint32(4, 36 + (frames * channels * 2), true);
    text(8, 'WAVE');
    text(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, buffer.sampleRate, true);
    view.setUint32(28, buffer.sampleRate * channels * 2, true);
    view.setUint16(32, channels * 2, true);
    view.setUint16(34, 16, true);
    text(36, 'data');
    view.setUint32(40, frames * channels * 2, true);

    const data: Float32Array[] = [];
    for (let c = 0; c < channels; c++) {
        data.push(buffer.getChannelData(c));
    }
    let at = 44;
    for (let i = 0; i < frames; i++) {
        for (let c = 0; c < channels; c++) {
            const sample = Math.max(-1, Math.min(1, data[c][i]));
            view.setInt16(at, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
            at += 2;
        }
    }
    return new Uint8Array(bytes);
};

/**
 * 播放一段声音（from/to 是 0~1 的比例），返回停止函数。
 * 只是录音弹窗的试听，不需要进度上报（onProgress 保留签名）。
 */
export const play = (
    buffer: AudioBuffer,
    from: number,
    to: number,
    onProgress: (fraction: number) => void,
    onEnded: () => void
): (() => void) => {
    const context = sharedAudioContext();
    if (context.state === 'suspended') {
        void context.resume();
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    const length = buffer.length;
    const startFrame = Math.max(0, Math.min(length, Math.floor(length * Math.min(from, to))));
    const endFrame = Math.max(startFrame, Math.min(length, Math.ceil(length * Math.max(from, to))));
    const duration = Math.max(0, (endFrame - startFrame) / buffer.sampleRate);
    let stopped = false;
    let raf = 0;
    const startedAt = context.currentTime;
    const tick = (): void => {
        if (stopped) {
            return;
        }
        const fraction = duration > 0 ? Math.min(1, (context.currentTime - startedAt) / duration) : 1;
        onProgress(fraction);
        if (fraction < 1) {
            raf = requestAnimationFrame(tick);
        }
    };
    source.onended = () => {
        if (!stopped) {
            stopped = true;
            cancelAnimationFrame(raf);
            onProgress(1);
            onEnded();
        }
    };
    source.start(0, startFrame / buffer.sampleRate, duration);
    raf = requestAnimationFrame(tick);
    return () => {
        if (stopped) {
            return;
        }
        stopped = true;
        cancelAnimationFrame(raf);
        try {
            source.stop();
        } catch {
            /* 已经停了 */
        }
        source.disconnect();
    };
};
/*
 * SKY 声音编辑器（移植自 Gandi3 的 sound2 声音 / 音乐编辑器）宿主入口。
 *
 * 两件事：
 *   1. 把 Gandi 的应用级样式（主题变量、toast、右键菜单、命名弹窗、录音弹窗）挂进来；
 *   2. 以 SKYEditor 的单个角色（SKY_TARGET_ID）渲染 <SoundEditor/>，并和宿主 iframe
 *      协议对齐：?theme=dark|light 定初始深浅色，postMessage 同步主题与强调色，
 *      挂载完回一条 sky-music-editor-ready。
 */
import React, {useEffect} from 'react';
import {createRoot} from 'react-dom/client';

import './app/theme.css';
import './app/ui/toast.css';
import './app/ui/context-menu.css';
import './app/ui/name-dialog.css';
import './app/sound/record.css';
import './host.css';

import SoundEditor from '@/sound2/ui/SoundEditor';
import Toasts from '@/ui/Toasts';
import {loadStoredSounds, SKY_TARGET_ID} from '@/vm/engine';
import {bumpTheme} from '@/themes/apply';

const THEME_MESSAGE_TYPE = 'sky-music-editor-theme';
const READY_MESSAGE_TYPE = 'sky-music-editor-ready';

type ThemeName = 'dark' | 'light';

const readQueryTheme = (): ThemeName => {
    try {
        return new URLSearchParams(window.location.search).get('theme') === 'light' ? 'light' : 'dark';
    } catch {
        return 'dark';
    }
};

const applyTheme = (theme: ThemeName, accent: string | null): void => {
    const root = document.documentElement;
    const changed = root.dataset.theme !== theme;
    root.dataset.theme = theme;
    if (accent) {
        root.style.setProperty('--g-accent', accent);
    } else {
        root.style.removeProperty('--g-accent');
    }
    if (changed) {
        // 画在 canvas 上的颜色（卷帘 / 编曲台 / 波形）拿修订号当依赖，主题换了要重读。
        bumpTheme();
    }
};

applyTheme(readQueryTheme(), null);

window.addEventListener('message', (event: MessageEvent) => {
    if (event.origin !== window.location.origin) {
        return;
    }
    const data = event.data as {type?: string; theme?: string; accent?: string | null} | null;
    if (!data || data.type !== THEME_MESSAGE_TYPE) {
        return;
    }
    applyTheme(data.theme === 'light' ? 'light' : 'dark', typeof data.accent === 'string' && data.accent ? data.accent : null);
});

const Host: React.FC = () => {
    useEffect(() => {
        // 挂好了才告诉宿主（宿主用它收起加载遮罩）。
        const announceReady = (): void => {
            try {
                window.parent?.postMessage({type: READY_MESSAGE_TYPE}, window.location.origin);
            } catch {
                /* 不是 iframe 时没有 parent，忽略 */
            }
        };
        const raf = requestAnimationFrame(() => requestAnimationFrame(announceReady));
        return () => cancelAnimationFrame(raf);
    }, []);

    return (
        <>
            <SoundEditor targetId={SKY_TARGET_ID} />
            <Toasts />
        </>
    );
};

const container = document.getElementById('root');
if (container) {
    const root = createRoot(container);
    const start = (): void => {
        root.render(<Host />);
    };
    // 先把上次留在本机的工程读回来，再渲染——免得列表先空一下再跳出内容。
    loadStoredSounds()
        .catch(error => {
            console.warn('[sky-sound-editor] 读取本地声音失败', error);
        })
        .finally(start);
}
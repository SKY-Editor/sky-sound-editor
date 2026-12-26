import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/*
 * SKY 声音编辑器（Gandi3 sound2 移植）的 Vite 配置。
 *
 * - `@` 指到 src/app：Gandi3 源码里所有 `@/i18n`、`@/ui/toast` 这些应用模块
 *   都在 src/app 下，由本工程的兼容层提供；`@/sound2/...` 就是原样拷来的 sound2。
 * - `base: './'`：构建产物要被同源 iframe 从任意子路径加载（/static/sky-sound-editor/）。
 * - 内置音乐采样直接读同级 scratch-vm 的 assets（与 sound2 源码里的 glob 相对路径一致）。
 */
export default defineConfig({
    base: './',
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(here, 'src/app')
        }
    },
    server: {
        fs: {
            allow: [path.resolve(here), path.resolve(here, '..', 'scratch-vm')]
        }
    },
    worker: {
        format: 'es'
    },
    build: {
        target: 'es2022',
        outDir: 'dist',
        emptyOutDir: true,
        sourcemap: false,
        chunkSizeWarningLimit: 4096
    }
});
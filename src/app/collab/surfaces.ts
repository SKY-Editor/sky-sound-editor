/*
 * 协作里的「别人在看 / 在拖什么」（SKYEditor 适配层）。
 * 单人编辑：没有任何别的指针、拖动，registration 只是收下并返回卸载函数。
 */

export interface SurfaceSpec {
    key: string;
    host: HTMLElement;
    toDoc?: (clientX: number, clientY: number) => {x: number; y: number} | null;
    toClient?: (point: {x: number; y: number}) => {x: number; y: number};
    getViewState?: () => unknown;
    setViewState?: (state: unknown) => void;
    panTo?: (x: number) => void;
    [name: string]: unknown;
}

export const registerSurface = (_spec: SurfaceSpec): (() => void) => () => undefined;

export const reportDrag = (_drag: {key: string; kind: string; data: unknown} | null): void => undefined;

export const surfaceMoved = (): void => undefined;

export const dragsOn = <T = unknown>(_key: string, _kind?: string): {data: T}[] => [];
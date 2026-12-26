/*
 * 资源库快照（SKYEditor 适配层）。
 * 没有作品资源库：使用次数一律 0，快照里也没有条目。
 */
export type EntryType = 'sprite' | 'costume' | 'backdrop' | 'sound' | 'image' | 'file' | string;

export interface LibrarySnapshot {
    entries: unknown[];
    usesOf: (id: string) => number;
}

export const getLibrarySnapshot = (): LibrarySnapshot => ({
    entries: [],
    usesOf: () => 0
});

export const useUsesOf = (_libraryId: string): number => 0;

export const useLibrarySnapshot = (): LibrarySnapshot => getLibrarySnapshot();
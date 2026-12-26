/*
 * 作品里的散装文件（SKYEditor 适配层）。
 *
 * Gandi 的「文件」挂在 VM 的 `runtime.gandi.assets` 上；sound2 只在这两种情况下
 * 用到：从文件面板的音频文件进声音编辑器（followMedia，本宿主不挂文件面板，
 * 走不到），以及旧的 GMW 乐曲视图（plusKey）。这里给一份内存文件表，签名照
 * Gandi 的 gandiFiles.ts，够那两条路兜底、别在 import 期就炸。
 */
export interface FilePlace {
    owner: string;
    folder: string;
}

export const ROOT_PLACE: FilePlace = {owner: '', folder: ''};

export type FileKind = 'File' | 'Sprite' | 'Sound' | 'Costume' | (string & {});

export interface GandiFile extends FilePlace {
    id: string;
    /** 不带扩展名。 */
    name: string;
    /** 带扩展名。 */
    fileName: string;
    path: string;
    kind: FileKind;
    dataFormat: string;
    size: number;
}

interface FileEntry {
    file: GandiFile;
    bytes: Uint8Array;
}

const store = new Map<string, FileEntry>();
let seq = 1;

export const samePlace = (a: FilePlace, b: FilePlace): boolean =>
    (a?.owner ?? '') === (b?.owner ?? '') && (a?.folder ?? '') === (b?.folder ?? '');

export const currentFiles = (): GandiFile[] => [...store.values()].map(entry => entry.file);

export const getFileById = (id: string): GandiFile | null => store.get(id)?.file ?? null;

export const readFileBytes = (id: string): Uint8Array | null => store.get(id)?.bytes ?? null;

export const readFileById = (id: string): string => {
    const bytes = readFileBytes(id);
    return bytes ? new TextDecoder().decode(bytes) : '';
};

export const writeFileBytesById = (id: string, bytes: Uint8Array): void => {
    const entry = store.get(id);
    if (!entry) {
        return;
    }
    entry.bytes = bytes;
    entry.file.size = bytes.length;
};

/** 同一个地方里第一个没被占用的名字：base、base 2、base 3…… */
export const freeName = (
    base: string, ext: string, files: GandiFile[], place: FilePlace, joiner = ' '
): string => {
    const taken = (name: string): boolean =>
        files.some(f => f.name === name && f.dataFormat === ext && samePlace(f, place));
    for (let i = 1; i < 999; i++) {
        const name = i === 1 ? base : `${base}${joiner}${i}`;
        if (!taken(name)) {
            return name;
        }
    }
    return base;
};

export const createFile = (
    name: string, kind: FileKind, body: string | Uint8Array = '', place: FilePlace = ROOT_PLACE, ext?: string
): GandiFile => {
    const dataFormat = ext ?? 'txt';
    const bytes = body instanceof Uint8Array ? body : new TextEncoder().encode(body);
    const id = `sky-file-${seq++}`;
    const fileName = `${name}.${dataFormat}`;
    const file: GandiFile = {
        id,
        name,
        fileName,
        path: place.folder ? `${place.folder}/${fileName}` : fileName,
        kind,
        dataFormat,
        size: bytes.length,
        owner: place.owner ?? '',
        folder: place.folder ?? ''
    };
    store.set(id, {file, bytes});
    return file;
};

export const deleteFile = (id: string): void => {
    store.delete(id);
};

export const renameFile = (file: GandiFile, name: string, dataFormat?: string): void => {
    const entry = store.get(file.id);
    if (!entry) {
        return;
    }
    entry.file.name = name;
    if (dataFormat) {
        entry.file.dataFormat = dataFormat;
    }
    entry.file.fileName = `${name}.${entry.file.dataFormat}`;
    entry.file.path = entry.file.folder ? `${entry.file.folder}/${entry.file.fileName}` : entry.file.fileName;
};
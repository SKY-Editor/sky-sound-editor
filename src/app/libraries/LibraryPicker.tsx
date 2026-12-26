/*
 * Scratch 声音素材库选择窗（SKYEditor 适配层）。
 *
 * Gandi 原版是一个带封面缩略图、标签筛选与虚拟滚动的素材面板；本宿主按同样的
 * 接口（title / items / showThumbnails / onPick / onClose）给一份轻量实现：
 * 搜索框 + 列表 + 空态，样式走 sound2 的 --s2-* 令牌（中性色，纯色底）。
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {t as i18nT} from '@/i18n';
import type {LibraryItem} from './index';
import '@/ui/sky-dialogs.css';

export interface LibraryPickerProps {
    title: string;
    items: LibraryItem[];
    showThumbnails?: boolean;
    onPick: (item: LibraryItem) => void;
    onClose: () => void;
}

const LibraryPicker: React.FC<LibraryPickerProps> = ({title, items, onPick, onClose}) => {
    const [query, setQuery] = useState('');
    const inputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        inputRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [onClose]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {
            return items;
        }
        const words = q.split(/\s+/);
        return items.filter(item => {
            const haystack = `${item.name} ${(item.tags ?? []).join(' ')}`.toLowerCase();
            return words.every(word => haystack.includes(word));
        });
    }, [items, query]);

    return (
        <div
            className="sky-dialog-backdrop"
            onMouseDown={e => {
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="sky-dialog sky-lib-picker" role="dialog" aria-label={title}>
                <div className="sky-dialog-head">
                    <span className="sky-dialog-title">{title}</span>
                    <button
                        type="button"
                        className="sky-dialog-close"
                        aria-label={i18nT('关闭')}
                        onClick={onClose}
                    >
                        ×
                    </button>
                </div>
                <div className="sky-lib-search">
                    <input
                        ref={inputRef}
                        type="search"
                        value={query}
                        placeholder={i18nT('搜索素材…')}
                        onChange={e => setQuery(e.target.value)}
                    />
                </div>
                <div className="sky-lib-list" role="listbox" aria-label={title}>
                    {filtered.length === 0 ? (
                        <div className="sky-dialog-empty">{i18nT('没有找到匹配的素材')}</div>
                    ) : (
                        filtered.map((item, index) => (
                            <button
                                key={`${item.md5ext ?? item.name}-${index}`}
                                type="button"
                                role="option"
                                aria-selected={false}
                                className="sky-lib-row"
                                onClick={() => onPick(item)}
                            >
                                <span className="sky-lib-name">{item.name}</span>
                                {(item.tags ?? []).length ? (
                                    <span className="sky-lib-tags">{(item.tags ?? []).join(' · ')}</span>
                                ) : null}
                            </button>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default LibraryPicker;
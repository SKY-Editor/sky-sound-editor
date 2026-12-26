/*
 * 「从作品资源库里选」的弹窗（SKYEditor 适配层）。
 *
 * 本宿主没有作品资源库，所以这是一个空态弹窗：说明情况，只能关闭。
 * 接口照 Gandi：{type, targetId, folder, onClose, onPicked}。
 */
import React, {useEffect} from 'react';
import {t as i18nT} from '@/i18n';
import '@/ui/sky-dialogs.css';

export interface LibraryPickProps {
    type: 'sound' | 'costume';
    targetId: string;
    folder?: string;
    onClose: () => void;
    onPicked: (result: {index: number}) => void;
}

const LibraryPick: React.FC<LibraryPickProps> = ({onClose}) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [onClose]);

    return (
        <div
            className="sky-dialog-backdrop"
            onMouseDown={e => {
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            <div className="sky-dialog sky-lib-pick-dialog" role="dialog" aria-label={i18nT('从资源库选择')}>
                <div className="sky-dialog-head">
                    <span className="sky-dialog-title">{i18nT('从资源库选择')}</span>
                    <button
                        type="button"
                        className="sky-dialog-close"
                        aria-label={i18nT('关闭')}
                        onClick={onClose}
                    >
                        ×
                    </button>
                </div>
                <div className="sky-dialog-empty">
                    {i18nT('这个作品还没有资源库条目。')}
                </div>
                <div className="sky-dialog-foot">
                    <button type="button" className="sky-dialog-btn" onClick={onClose}>
                        {i18nT('关闭')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LibraryPick;
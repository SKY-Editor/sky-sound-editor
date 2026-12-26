/*
 * 文件图标。sound2 的 SoundList 只在「新建文件夹」那行用到一个文件夹图标。
 * Gandi 原版是一套按主题 / 扩展名变化的图标系统；这里画一个中性色的文件夹。
 */
import React from 'react';

interface FileIconProps {
    folder?: 'open' | 'closed' | string;
    size?: number;
    className?: string;
}

const FileIcon: React.FC<FileIconProps> = ({folder, size = 16, className}) => {
    if (folder) {
        const open = folder === 'open';
        return (
            <svg
                className={className}
                width={size}
                height={size}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                {open ? (
                    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1H6.5L3 17V7Z M3 17l2.6-6.2A1.5 1.5 0 0 1 7 10h13.2a1 1 0 0 1 .95 1.3L19 18a2 2 0 0 1-1.9 1.3H5a2 2 0 0 1-2-2V17Z" />
                ) : (
                    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
                )}
            </svg>
        );
    }
    return (
        <svg
            className={className}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
            <path d="M14 3v5h5" />
        </svg>
    );
};

export default FileIcon;
/*
 * 多语言门面（SKYEditor 适配层）。
 *
 * sound2 与复制过来的 Gandi 模块只用 `t` / `tm` 两个：中文原文就是键，所以
 * 直接复用 Gandi 的 core.ts（纯逻辑、零依赖）即可，不接设置与语言包。
 */
export {t, te, tm, format, addMessages, applyMessages, getLocale, onLocaleChanged} from './core';
export type {LocaleCode, Messages, Params} from './core';
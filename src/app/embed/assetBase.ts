/*
 * 静态资源的地址。
 *
 * Gandi 的 embed 版本会用 `assetUrl` 给相对路径拼上部署前缀；SKY 声音编辑器整包
 * 放在 iframe 自己的目录下（base 是 './'），以 `/` 开头的路径（比如 Gandi 默认
 * 音色库 `/soundfonts/...`）变成相对本页的 `./soundfonts/...`，其余原样返回。
 * 外部的 jsDelivr 音色库地址本来就是绝对的，不碰。
 */
export const assetUrl = (url: string): string => {
    if (!url) {
        return url;
    }
    if (/^(?:[a-z]+:)?\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
        return url;
    }
    if (url.startsWith('/')) {
        return `.${url}`;
    }
    return url;
};
import {SKY_SCENE_ID} from '@/vm/engine';

export interface SceneInfo {
    id: string;
    name: string;
}

export interface ScenesSnapshot {
    currentId: string;
    scenes: SceneInfo[];
}

/** 只有一个场景（SKY 声音编辑器当前不挂多场景）。 */
export const getScenesSnapshot = (): ScenesSnapshot => ({
    currentId: SKY_SCENE_ID,
    scenes: [{id: SKY_SCENE_ID, name: '场景 1'}]
});
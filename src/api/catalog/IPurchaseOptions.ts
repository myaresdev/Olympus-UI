import { IObjectData } from '@olympus/renderer';

export interface IPurchaseOptions {
    quantity?: number;
    extraData?: string;
    extraParamRequired?: boolean;
    previewStuffData?: IObjectData;
}

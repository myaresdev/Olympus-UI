import { GetSessionDataManager, IProductData } from '@olympus/renderer';

export function GetProductDataForLocalization(localizationId: string): IProductData {
    if (!localizationId) return null;

    return GetSessionDataManager().getProductData(localizationId);
}

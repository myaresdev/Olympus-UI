import { FurnitureItem } from '../../api';
import { CatalogEvent } from '.';

export class CatalogPostMarketplaceOfferEvent extends CatalogEvent {
    public static readonly POST_MARKETPLACE = 'CE_POST_MARKETPLACE';

    private _item: FurnitureItem;
    private _candidates: FurnitureItem[];

    constructor(item: FurnitureItem, candidates: FurnitureItem[] = null) {
        super(CatalogPostMarketplaceOfferEvent.POST_MARKETPLACE);
        this._item = item;
        this._candidates = candidates && candidates.length ? candidates : [item];
    }

    public get item(): FurnitureItem {
        return this._item;
    }

    /** Identical unlocked copies the seller may list in the same offer; always holds `item`. */
    public get candidates(): FurnitureItem[] {
        return this._candidates;
    }
}

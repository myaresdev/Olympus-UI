import { SellablePetPaletteData } from '@olympus/renderer';

export class CatalogPetPalette {
    constructor(
        public readonly breed: string,
        public readonly palettes: SellablePetPaletteData[]
    ) {}
}

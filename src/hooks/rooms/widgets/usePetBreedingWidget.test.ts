import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../api', () => ({
    GetRoomSession: () => null,
    LocalizeText: (key: string) => key,
    SendMessageComposer: vi.fn()
}));

import { getPetBreedingNameError, petBreedingReducer, toParent, toRarityCategories } from './usePetBreedingWidget';

describe('getPetBreedingNameError', () => {
    it('requires a name', () => {
        expect(getPetBreedingNameError('')).toBe('breedpets.confirmation.alert.name.required.desc');
        expect(getPetBreedingNameError('   ')).toBe('breedpets.confirmation.alert.name.required.desc');
    });

    it('rejects names outside the 3-15 range and accepts the rest', () => {
        expect(getPetBreedingNameError('ab')).toBe('breedpets.confirmation.alert.name.invalid.desc');
        expect(getPetBreedingNameError('a'.repeat(16))).toBe('breedpets.confirmation.alert.name.invalid.desc');
        expect(getPetBreedingNameError('Fuffi')).toBe('');
    });
});

describe('toRarityCategories', () => {
    it('numbers the wire order from 1 (epic) to 4 (common)', () => {
        const categories = toRarityCategories([
            { chance: 5, breeds: [12] } as never,
            { chance: 15, breeds: [7, 8] } as never,
            { chance: 30, breeds: [] } as never,
            { chance: 50, breeds: [1] } as never
        ]);

        expect(categories.map((c) => c.category)).toEqual([1, 2, 3, 4]);
        expect(categories[1]).toEqual({ category: 2, chance: 15, breeds: [7, 8] });
    });

    it('tolerates a missing list', () => {
        expect(toRarityCategories(null)).toEqual([]);
    });
});

describe('toParent', () => {
    const wire = { webId: 44, name: 'Rex', level: 7, figure: 'FFFFFF', owner: 'MyAres' } as never;

    it('prefers the figure the room knows over the colour the nest sends', () => {
        expect(toParent(wire, '0 2 FFFFFF 2 2 -1 3 -1').figure).toBe('0 2 FFFFFF 2 2 -1 3 -1');
        expect(toParent(wire, null).figure).toBe('FFFFFF');
        expect(toParent(wire, null).owner).toBe('MyAres');
    });
});

describe('petBreedingReducer', () => {
    const parent = { webId: 1, name: 'A', level: 1, figure: '', owner: 'o' };
    const opened = petBreedingReducer(undefined as never, { type: 'open', nestId: 9, pet1: parent, pet2: { ...parent, webId: 2 }, rarityCategories: [], resultPetTypeId: 3 });

    it('opens with the nest data and an empty name', () => {
        expect(opened.isVisible).toBe(true);
        expect(opened.nestId).toBe(9);
        expect(opened.babyName).toBe('');
    });

    it('typing clears a previous error and closing resets everything', () => {
        const withError = petBreedingReducer(opened, { type: 'set-error', errorResult: 'x' });
        const typed = petBreedingReducer(withError, { type: 'set-name', babyName: 'Fuf' });

        expect(typed.errorResult).toBe('');
        expect(typed.babyName).toBe('Fuf');
        expect(petBreedingReducer(typed, { type: 'close' }).isVisible).toBe(false);
    });
});

import {
    BreedingPetInfo,
    CancelPetBreedingComposer,
    ConfirmPetBreedingComposer,
    RarityCategoryData,
    RoomSessionConfirmPetBreedingEvent,
    RoomSessionConfirmPetBreedingResultEvent,
    RoomSessionNestBreedingSuccessEvent
} from '@olympus/renderer';
import { useReducer } from 'react';
import { GetRoomSession, LocalizeText, SendMessageComposer } from '../../../api';
import { useNitroEvent } from '../../events';
import { useNotification } from '../../notification';

export interface PetBreedingParent {
    webId: number;
    name: string;
    level: number;
    figure: string;
    owner: string;
}

export interface PetBreedingRarity {
    category: number;
    chance: number;
    breeds: number[];
}

interface PetBreedingState {
    isVisible: boolean;
    nestId: number;
    pet1: PetBreedingParent | null;
    pet2: PetBreedingParent | null;
    rarityCategories: PetBreedingRarity[];
    resultPetTypeId: number;
    babyName: string;
    errorResult: string;
}

type PetBreedingAction =
    | { type: 'open'; nestId: number; pet1: PetBreedingParent; pet2: PetBreedingParent; rarityCategories: PetBreedingRarity[]; resultPetTypeId: number }
    | { type: 'close' }
    | { type: 'set-name'; babyName: string }
    | { type: 'set-error'; errorResult: string };

const INITIAL_STATE: PetBreedingState = {
    isVisible: false,
    nestId: -1,
    pet1: null,
    pet2: null,
    rarityCategories: [],
    resultPetTypeId: -1,
    babyName: '',
    errorResult: ''
};

export const PET_BREEDING_NAME_MIN_LENGTH = 3;
export const PET_BREEDING_NAME_MAX_LENGTH = 15;

export const petBreedingReducer = (state: PetBreedingState, action: PetBreedingAction): PetBreedingState => {
    switch (action.type) {
        case 'open':
            return {
                ...INITIAL_STATE,
                isVisible: true,
                nestId: action.nestId,
                pet1: action.pet1,
                pet2: action.pet2,
                rarityCategories: action.rarityCategories,
                resultPetTypeId: action.resultPetTypeId
            };
        case 'close':
            return INITIAL_STATE;
        case 'set-name':
            return { ...state, babyName: action.babyName, errorResult: '' };
        case 'set-error':
            return { ...state, errorResult: action.errorResult };
    }
};

/**
 * The wire lists the rarity categories from the rarest to the most common; the
 * official texts number them 1 (epic) to 4 (common) in that same order.
 */
export const toRarityCategories = (categories: RarityCategoryData[]): PetBreedingRarity[] =>
    (categories ?? []).map((category, index) => ({ category: index + 1, chance: category.chance, breeds: [...category.breeds] }));

/**
 * The nest only carries the pet colour as "figure"; the room already knows the
 * parents, so their real figure comes from the session when they are present.
 */
export const toParent = (pet: BreedingPetInfo, figureFromRoom: string | null): PetBreedingParent => ({
    webId: pet.webId,
    name: pet.name,
    level: pet.level,
    figure: figureFromRoom || pet.figure,
    owner: pet.owner
});

export const getPetBreedingNameError = (babyName: string): string => {
    const trimmed = (babyName ?? '').trim();

    if (!trimmed.length) return LocalizeText('breedpets.confirmation.alert.name.required.desc');
    if (trimmed.length < PET_BREEDING_NAME_MIN_LENGTH || trimmed.length > PET_BREEDING_NAME_MAX_LENGTH)
        return LocalizeText('breedpets.confirmation.alert.name.invalid.desc');

    return '';
};

const roomPetFigure = (webId: number): string | null => {
    const session = GetRoomSession();
    const petData = session?.userDataManager?.getPetData(webId);

    return petData?.figure ?? null;
};

const usePetBreedingWidgetState = () => {
    const [state, dispatch] = useReducer(petBreedingReducer, INITIAL_STATE);
    const { simpleAlert = null } = useNotification();

    const onClose = () => {
        if (state.nestId > 0) SendMessageComposer(new CancelPetBreedingComposer(state.nestId));

        dispatch({ type: 'close' });
    };

    const onChangeBabyName = (babyName: string) => dispatch({ type: 'set-name', babyName });

    const onConfirm = () => {
        const errorResult = getPetBreedingNameError(state.babyName);

        if (errorResult.length) {
            dispatch({ type: 'set-error', errorResult });
            return;
        }

        SendMessageComposer(new ConfirmPetBreedingComposer(state.nestId, state.babyName.trim(), state.pet1.webId, state.pet2.webId));
        dispatch({ type: 'close' });
    };

    useNitroEvent<RoomSessionConfirmPetBreedingEvent>(RoomSessionConfirmPetBreedingEvent.CONFIRM_PET_BREEDING, (event) => {
        if (!event || !event.pet1 || !event.pet2) return;

        dispatch({
            type: 'open',
            nestId: event.nestId,
            pet1: toParent(event.pet1, roomPetFigure(event.pet1.webId)),
            pet2: toParent(event.pet2, roomPetFigure(event.pet2.webId)),
            rarityCategories: toRarityCategories(event.rarityCategories),
            resultPetTypeId: event.resultPetTypeId
        });
    });

    useNitroEvent<RoomSessionConfirmPetBreedingResultEvent>(RoomSessionConfirmPetBreedingResultEvent.RSPFUE_CONFIRM_PET_BREEDING_RESULT, (event) => {
        if (!event) return;

        // The nest closed the widget on the server side (a parent left, the owner stopped it).
        dispatch({ type: 'close' });
        if (event.result !== 0)
            simpleAlert?.(
                LocalizeText('breedpets.confirmation.alert.petsmissing.desc'),
                null,
                null,
                null,
                LocalizeText('breedpets.confirmation.alert.petsmissing.head')
            );
    });

    useNitroEvent<RoomSessionNestBreedingSuccessEvent>(RoomSessionNestBreedingSuccessEvent.NEST_BREEDING_SUCCESS, (event) => {
        if (!event) return;

        simpleAlert?.(
            LocalizeText(`breedpets.nestbreeding.success.raritycategory.${event.rarityCategory}`),
            null,
            null,
            null,
            LocalizeText('breedpets.nestbreeding.success.title')
        );
    });

    return {
        isVisible: state.isVisible,
        pet1: state.pet1,
        pet2: state.pet2,
        rarityCategories: state.rarityCategories,
        resultPetTypeId: state.resultPetTypeId,
        babyName: state.babyName,
        errorResult: state.errorResult,
        onChangeBabyName,
        onConfirm,
        onClose
    };
};

export const usePetBreedingWidget = usePetBreedingWidgetState;

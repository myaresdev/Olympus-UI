import { FC } from 'react';
import { LocalizeText } from '../../../../api';
import { Button, LayoutPetImageView, NitroCardContentView, NitroCardHeaderView, NitroCardView, Text } from '../../../../common';
import { PET_BREEDING_NAME_MAX_LENGTH, PetBreedingParent, usePetBreedingWidget } from '../../../../hooks';

const ParentView: FC<{ pet: PetBreedingParent }> = ({ pet }) => (
    <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
        <LayoutPetImageView direction={2} figure={pet.figure} />
        <Text bold truncate className="max-w-full">
            {pet.name}
        </Text>
        <Text small>{LocalizeText('breedpets.widget.pet1.level', ['level'], [pet.level.toString()])}</Text>
        <Text small variant="muted">
            {LocalizeText('breedpets.widget.pet1.description', ['name'], [pet.owner])}
        </Text>
    </div>
);

export const PetBreedingWidgetView: FC<{}> = () => {
    const { isVisible, pet1, pet2, rarityCategories, resultPetTypeId, babyName, errorResult, onChangeBabyName, onConfirm, onClose } = usePetBreedingWidget();

    if (!isVisible || !pet1 || !pet2) return null;

    return (
        <NitroCardView isResizable={false} className="ui-flat ui-flat--forms nitro-pet-breeding min-w-0 w-[400px]" theme="primary-slim">
            <NitroCardHeaderView center headerText={LocalizeText('breedpets.confirmation.widget.title')} onCloseClick={onClose} />
            <NitroCardContentView className="gap-2">
                <Text>{LocalizeText('breedpets.confirmation.widget.request')}</Text>
                <div className="flex items-start gap-2">
                    <ParentView pet={pet1} />
                    <Text bold className="self-center">
                        +
                    </Text>
                    <ParentView pet={pet2} />
                </div>
                <Text small>{LocalizeText('breedpets.confirmation.widget.text')}</Text>
                <div className="flex flex-col gap-1">
                    <Text bold small>
                        {LocalizeText('breedpets.confirmation.widget.breeding.info')}
                    </Text>
                    <Text small>{LocalizeText('breedpets.confirmation.widget.info')}</Text>
                    {rarityCategories.map((rarity) => (
                        <div key={rarity.category} className="flex items-center gap-2">
                            <Text small className="w-[130px] shrink-0">
                                {LocalizeText(`breedpets.confirmation.widget.raritycategory.${rarity.category}`, ['percent'], [rarity.chance.toString()])}
                            </Text>
                            <div className="flex flex-wrap gap-1">
                                {rarity.breeds.map((breed) => (
                                    <LayoutPetImageView key={breed} headOnly direction={2} paletteId={breed} typeId={resultPetTypeId} />
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
                <div className="flex flex-col gap-1">
                    <Text bold small>
                        {LocalizeText('breedpets.confirmation.widget.baby.name')}
                    </Text>
                    <input
                        className="form-control form-control-sm"
                        maxLength={PET_BREEDING_NAME_MAX_LENGTH}
                        placeholder={LocalizeText('petbreeding.baby_name')}
                        type="text"
                        value={babyName}
                        onChange={(event) => onChangeBabyName(event.target.value)}
                    />
                    {errorResult.length > 0 && <Text variant="danger">{errorResult}</Text>}
                </div>
                <div className="flex items-center justify-between gap-2">
                    <Button variant="secondary" onClick={onClose}>
                        {LocalizeText('breedpets.confirmation.widget.button.cancel')}
                    </Button>
                    <Button variant="success" onClick={onConfirm}>
                        {LocalizeText('breedpets.confirmation.widget.button.breed')}
                    </Button>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};

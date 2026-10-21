import { FC } from 'react';
import { setupText } from '../../api/setup';

interface SetupHotelStepProps {
    hotelName: string;
    onChange: (hotelName: string) => void;
}

export const SetupHotelStep: FC<SetupHotelStepProps> = ({ hotelName, onChange }) => (
    <>
        <div className="setup-preview">
            <span className="setup-preview__caption">{setupText('setup.preview.caption')}</span>
            <span className="setup-preview__text">{setupText('setup.hotel.preview', { name: hotelName.trim() || 'Habbo' })}</span>
        </div>
        <div className="setup-field">
            <label htmlFor="setup-hotel-name">{setupText('setup.hotel.name.label')}</label>
            <input
                id="setup-hotel-name"
                className="setup-input"
                type="text"
                maxLength={32}
                value={hotelName}
                placeholder="Habbo"
                onChange={(event) => onChange(event.target.value)}
            />
            <span className="setup-hint">{setupText('setup.hotel.name.hint')}</span>
        </div>
    </>
);

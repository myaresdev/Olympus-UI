import { FC } from 'react';
import { setupText } from '../../api/setup';

interface SetupHotelStepProps {
    hotelName: string;
    onChange: (hotelName: string) => void;
}

export const SetupHotelStep: FC<SetupHotelStepProps> = ({ hotelName, onChange }) => (
    <div className="field">
        <label htmlFor="setup-hotel-name">{setupText('setup.hotel.name.label')}</label>
        <input id="setup-hotel-name" type="text" maxLength={32} value={hotelName} placeholder="Habbo" onChange={(event) => onChange(event.target.value)} />
        <span className="setup-hint">{setupText('setup.hotel.name.hint')}</span>
    </div>
);

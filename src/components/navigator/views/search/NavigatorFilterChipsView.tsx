import { FC, useEffect, useRef, useState } from 'react';
import { FaChevronDown, FaFilter } from 'react-icons/fa';
import { LocalizeText, SearchFilterOptions } from '../../../../api';

interface NavigatorFilterChipsViewProps {
    value: number;
    onChange: (index: number) => void;
}

export const NavigatorFilterChipsView: FC<NavigatorFilterChipsViewProps> = (props) => {
    const { value, onChange } = props;
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const current = SearchFilterOptions[value] ?? SearchFilterOptions[0];

    useEffect(() => {
        if (!open) return;

        const onPointerDown = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };

        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    return (
        <div ref={rootRef} className={`nitro-navigator-filter${open ? ' is-open' : ''}`}>
            <button
                type="button"
                className="nitro-navigator-filter-button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={LocalizeText('navigator.filter.anything')}
                onClick={() => setOpen((currentOpen) => !currentOpen)}
            >
                <FaFilter className="nitro-navigator-filter-icon" />
                <span>{LocalizeText('navigator.filter.' + current.name)}</span>
                <FaChevronDown className="nitro-navigator-filter-caret" />
            </button>
            {open && (
                <ul className="nitro-navigator-filter-list" role="listbox">
                    {SearchFilterOptions.map((filter, index) => (
                        <li key={filter.name}>
                            <button
                                type="button"
                                role="option"
                                aria-selected={index === value}
                                className={index === value ? 'is-selected' : undefined}
                                onClick={() => {
                                    onChange(index);
                                    setOpen(false);
                                }}
                            >
                                {LocalizeText('navigator.filter.' + filter.name)}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

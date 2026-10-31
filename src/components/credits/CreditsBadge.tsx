import { FC } from 'react';
import { OLYMPUS_CREDITS } from '../../credits';

export const CREDITS_BADGE_ID = 'olympus-credits-badge';

export const CreditsBadge: FC = () =>
{
    return (
        <a className="olympus-credits-badge" data-credits="olympus" draggable={ false } href={ OLYMPUS_CREDITS.url } id={ CREDITS_BADGE_ID } rel="noreferrer" target="_blank" title={ `${ OLYMPUS_CREDITS.line } — ${ OLYMPUS_CREDITS.org }` }>
            { OLYMPUS_CREDITS.line }
        </a>
    );
};

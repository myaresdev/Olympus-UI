import { FC } from 'react';
import { FaArrowRight } from 'react-icons/fa';
import { CreateLinkEvent, LocalizeText } from '../../../api';
import { NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../../common';
import { useHelp } from '../../../hooks';

export const SanctionSatusView: FC<{}> = (props) => {
    const { sanctionInfo = null, setSanctionInfo = null } = useHelp();

    const sanctionLocalization = (param: string, sanctionName: string, length?: number) => {
        let localizationName = `help.sanction.${param}`;

        switch (sanctionName) {
            case 'ALERT':
                localizationName = localizationName + '.alert';
                break;
            case 'MUTE':
                localizationName = localizationName + '.mute';
                break;
            case 'BAN_PERMANENT':
                localizationName = localizationName + '.permban';
                break;
            default:
                localizationName = localizationName + '.ban';
                if (length > 24) {
                    localizationName = localizationName + '.days';
                    return LocalizeText(localizationName, ['days'], [(length / 24).toString()]);
                }
        }

        return LocalizeText(localizationName, ['hours'], [length.toString()]);
    };

    if (!sanctionInfo) return null;

    return (
        <NitroCardView className="nitro-help ui-flat min-w-0 w-[420px]" theme="primary-slim">
            <NitroCardHeaderView headerText={LocalizeText('help.sanction.info.title')} onCloseClick={() => setSanctionInfo(null)} />
            <NitroCardContentView>
                <div className="flex min-h-[170px] flex-col">
                    <div className="ui-pane nitro-help__sanction">
                        {sanctionInfo.sanctionReason === 'cfh.reason.EMPTY' ? (
                            <div className="font-bold">{LocalizeText('help.sanction.current.none')}</div>
                        ) : (
                            <>
                                {(sanctionInfo.probationHoursLeft > 0 || sanctionInfo.isSanctionActive) && (
                                    <div className="font-bold">{LocalizeText('help.sanction.probation.reminder')}</div>
                                )}
                                <div className={`font-bold ${sanctionInfo.isSanctionNew ? 'text-danger' : ''}`}>
                                    {LocalizeText('help.sanction.last.sanction')}{' '}
                                    {sanctionLocalization('current', sanctionInfo.sanctionName, sanctionInfo.sanctionLengthHours)}
                                </div>
                                <div>
                                    {LocalizeText('generic.start.time')} {sanctionInfo.sanctionCreationTime}
                                </div>
                                <div>
                                    {LocalizeText('generic.reason')} {sanctionInfo.sanctionReason}
                                </div>
                                <div>
                                    {LocalizeText('help.sanction.probation.days.left')} {Math.trunc(sanctionInfo.probationHoursLeft / 24) + 1}
                                </div>
                            </>
                        )}
                        {sanctionInfo.hasCustomMute && !sanctionInfo.isSanctionActive && (
                            <div className="font-bold">{LocalizeText('help.sanction.custom.mute')}</div>
                        )}
                        {sanctionInfo.tradeLockExpiryTime && sanctionInfo.tradeLockExpiryTime.length > 0 && (
                            <div className="font-bold">
                                {LocalizeText('trade.locked.until')} {sanctionInfo.tradeLockExpiryTime}
                            </div>
                        )}
                        {sanctionInfo.sanctionReason !== 'cfh.reason.EMPTY' && (
                            <div>{sanctionLocalization('next', sanctionInfo.nextSanctionName, sanctionInfo.nextSanctionLengthHours)}</div>
                        )}
                    </div>
                    <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                        <button type="button" className="ui-link" onClick={() => CreateLinkEvent('habbopages/help')}>
                            <FaArrowRight />
                            {LocalizeText('help.main.faq.link.text')}
                        </button>
                        <button type="button" className="ui-pill ui-pill--accent" onClick={() => setSanctionInfo(null)}>
                            {LocalizeText('habbo.way.ok.button')}
                        </button>
                    </div>
                </div>
            </NitroCardContentView>
        </NitroCardView>
    );
};

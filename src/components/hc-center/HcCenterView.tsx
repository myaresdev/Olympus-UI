import {
    AddLinkEventTracker,
    ClubGiftInfoEvent,
    CreateLinkEvent,
    GetClubGiftInfo,
    ILinkEventTracker,
    RemoveLinkEventTracker,
    ScrGetKickbackInfoMessageComposer,
    ScrKickbackData,
    ScrSendKickbackInfoMessageEvent
} from '@olympus/renderer';
import { FC, useEffect, useState } from 'react';
import { FaArrowRight } from 'react-icons/fa';
import { ClubStatus, FriendlyTime, GetClubBadge, GetConfigurationValue, GetHotelName, LocalizeText, SanitizeHtml, SendMessageComposer } from '../../api';
import benefitsBg from '../../assets/images/hc-center/benefits.png';
import clockIcon from '../../assets/images/hc-center/clock.png';
import hcLogo from '../../assets/images/hc-center/hc_logo.gif';
import { LayoutAvatarImageView, LayoutBadgeImageView, NitroCardContentView, NitroCardHeaderView, NitroCardView } from '../../common';
import { useInventoryBadges, useMessageEvent, usePurse, useSessionInfo } from '../../hooks';

export const HcCenterView: FC<{}> = (props) => {
    const [isVisible, setIsVisible] = useState(false);
    const [kickbackData, setKickbackData] = useState<ScrKickbackData>(null);
    const [unclaimedGifts, setUnclaimedGifts] = useState(0);
    const [badgeCode, setBadgeCode] = useState(null);
    const { userFigure = null } = useSessionInfo();
    const { purse = null, clubStatus = null } = usePurse();
    const { badgeCodes = [], activate = null, deactivate = null } = useInventoryBadges();

    const getClubText = () => {
        if (purse.clubDays <= 0) return LocalizeText('purse.clubdays.zero.amount.text');

        if (purse.minutesUntilExpiration > -1 && purse.minutesUntilExpiration < 60 * 24) {
            return FriendlyTime.shortFormat(purse.minutesUntilExpiration * 60);
        }

        return FriendlyTime.shortFormat((purse.clubPeriods * 31 + purse.clubDays) * 86400);
    };

    const getInfoText = () => {
        switch (clubStatus) {
            case ClubStatus.ACTIVE:
                return LocalizeText(
                    `hccenter.status.${clubStatus}.info`,
                    ['timeleft', 'joindate', 'streakduration'],
                    [getClubText(), kickbackData?.firstSubscriptionDate, FriendlyTime.shortFormat(kickbackData?.currentHcStreak * 86400)]
                );
            case ClubStatus.EXPIRED:
                return LocalizeText(`hccenter.status.${clubStatus}.info`, ['joindate'], [kickbackData?.firstSubscriptionDate]);
            default:
                return LocalizeText(`hccenter.status.${clubStatus}.info`);
        }
    };

    const getHcPaydayTime = () =>
        !kickbackData || kickbackData.timeUntilPayday < 60
            ? LocalizeText('hccenter.special.time.soon')
            : FriendlyTime.shortFormat(kickbackData.timeUntilPayday * 60);
    const getHcPaydayAmount = () =>
        LocalizeText('hccenter.special.sum', ['credits'], [(kickbackData?.creditRewardForStreakBonus + kickbackData?.creditRewardForMonthlySpent).toString()]);

    useMessageEvent<ClubGiftInfoEvent>(ClubGiftInfoEvent, (event) => {
        const parser = event.getParser();

        setUnclaimedGifts(parser.giftsAvailable);
    });

    useMessageEvent<ScrSendKickbackInfoMessageEvent>(ScrSendKickbackInfoMessageEvent, (event) => {
        const parser = event.getParser();

        setKickbackData(parser.data);
    });

    useEffect(() => {
        const linkTracker: ILinkEventTracker = {
            linkReceived: (url: string) => {
                const parts = url.split('/');

                if (parts.length < 2) return;

                switch (parts[1]) {
                    case 'open':
                        if (parts.length > 2) {
                            switch (parts[2]) {
                                case 'hccenter':
                                    setIsVisible(true);
                                    break;
                            }
                        }
                        return;
                }
            },
            eventUrlPrefix: 'habboUI/'
        };

        AddLinkEventTracker(linkTracker);

        return () => RemoveLinkEventTracker(linkTracker);
    }, []);

    useEffect(() => {
        setBadgeCode(GetClubBadge(badgeCodes));
    }, [badgeCodes]);

    useEffect(() => {
        if (!isVisible) return;

        const id = activate();

        return () => deactivate(id);
    }, [isVisible, activate, deactivate]);

    useEffect(() => {
        SendMessageComposer(new GetClubGiftInfo());
        SendMessageComposer(new ScrGetKickbackInfoMessageComposer());
    }, []);

    if (!isVisible) return null;

    const paydayPage = () => CreateLinkEvent('habbopages/' + GetConfigurationValue('hc.center')['payday.habbopage']);

    return (
        <NitroCardView className="nitro-hc-center ui-flat min-w-0 w-[430px] resize-none" theme="primary-slim">
            <NitroCardHeaderView headerText={LocalizeText('generic.hccenter')} onCloseClick={() => setIsVisible(false)} />
            <NitroCardContentView>
                <div className="ui-pane nitro-hc-center__hero">
                    <div className="nitro-hc-center__hero-copy">
                        <img src={hcLogo} alt={`${GetHotelName()} Club`} className="nitro-hc-center__logo" />
                        <div className="ui-row nitro-hc-center__status">
                            <LayoutBadgeImageView badgeCode={badgeCode} className="shrink-0" />
                            <span className="ui-row__copy">
                                <span className="ui-row__title">{LocalizeText('hccenter.status.' + clubStatus)}</span>
                                <span className="ui-row__desc" dangerouslySetInnerHTML={{ __html: SanitizeHtml(getInfoText()) }} />
                            </span>
                        </div>
                        <button
                            type="button"
                            className="ui-pill ui-pill--accent ui-pill--wide"
                            onClick={() => CreateLinkEvent('catalog/open/' + GetConfigurationValue('catalog.links')['hc.buy_hc'])}
                        >
                            {LocalizeText(clubStatus === ClubStatus.ACTIVE ? 'hccenter.btn.extend' : 'hccenter.btn.buy')}
                        </button>
                    </div>
                    <div className="nitro-hc-center__avatar">
                        <LayoutAvatarImageView direction={4} figure={userFigure} />
                    </div>
                </div>

                {GetConfigurationValue('hc.center')['payday.info'] && (
                    <div className="ui-pane nitro-hc-center__payday">
                        <div className="ui-brand__copy nitro-hc-center__payday-copy">
                            <span className="ui-pane__title">{LocalizeText('hccenter.special.title')}</span>
                            <span className="ui-note">{LocalizeText('hccenter.special.info')}</span>
                            <button type="button" className="ui-link" onClick={paydayPage}>
                                <FaArrowRight />
                                {LocalizeText('hccenter.special.infolink')}
                            </button>
                        </div>
                        <div className="ui-tile ui-tile--center nitro-hc-center__payday-box">
                            <span className="ui-tile__meta">{LocalizeText('hccenter.special.time.title')}</span>
                            <span className="nitro-hc-center__payday-time">
                                <img src={clockIcon} alt="" />
                                {getHcPaydayTime()}
                            </span>
                            {clubStatus === ClubStatus.ACTIVE && (
                                <>
                                    <span className="ui-tile__meta">{LocalizeText('hccenter.special.amount.title')}</span>
                                    <span className="ui-tile__name">{getHcPaydayAmount()}</span>
                                    <button type="button" className="ui-link" onClick={paydayPage}>
                                        <FaArrowRight />
                                        {LocalizeText('hccenter.breakdown.infolink')}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {GetConfigurationValue('hc.center')['gift.info'] && GetConfigurationValue<boolean>('hc.gifts.enabled', true) && (
                    <div className="ui-pane nitro-hc-center__gift">
                        <div className="ui-brand__copy ui-inline__grow">
                            <span className="ui-pane__title">{LocalizeText('hccenter.gift.title')}</span>
                            <span
                                className="ui-note"
                                dangerouslySetInnerHTML={{
                                    __html: SanitizeHtml(
                                        unclaimedGifts > 0
                                            ? LocalizeText('hccenter.unclaimedgifts', ['unclaimedgifts'], [unclaimedGifts.toString()])
                                            : LocalizeText('hccenter.gift.info')
                                    )
                                }}
                            />
                        </div>
                        <button
                            type="button"
                            className="ui-pill ui-pill--sm"
                            onClick={() => CreateLinkEvent('catalog/open/' + GetConfigurationValue('catalog.links')['hc.hc_gifts'])}
                        >
                            {LocalizeText(clubStatus === ClubStatus.ACTIVE ? 'hccenter.btn.gifts.redeem' : 'hccenter.btn.gifts.view')}
                        </button>
                    </div>
                )}

                {GetConfigurationValue('hc.center')['benefits.info'] && (
                    <div className="ui-pane nitro-hc-center__benefits" style={{ backgroundImage: `url(${benefitsBg})` }}>
                        <span className="ui-pane__title">{LocalizeText('hccenter.general.title')}</span>
                        <span className="ui-note" dangerouslySetInnerHTML={{ __html: SanitizeHtml(LocalizeText('hccenter.general.info')) }} />
                        <button
                            type="button"
                            className="ui-link"
                            onClick={() => CreateLinkEvent('habbopages/' + GetConfigurationValue('hc.center')['benefits.habbopage'])}
                        >
                            <FaArrowRight />
                            {LocalizeText('hccenter.general.infolink')}
                        </button>
                    </div>
                )}
            </NitroCardContentView>
        </NitroCardView>
    );
};

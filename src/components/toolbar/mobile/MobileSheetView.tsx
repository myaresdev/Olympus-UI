import { AddLinkEventTracker, ILinkEventTracker, RemoveLinkEventTracker } from '@olympus/renderer';
import { FC, TouchEvent, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaChevronUp } from 'react-icons/fa';
import { CreateLinkEvent, LocalizeText } from '../../../api';
import { LayoutItemCountView } from '../../../common';
import { MobileSheetProfile } from './MobileSheetProfile';
import { MobileSheetMentions } from './MobileSheetMentions';
import { MobileSheetNavigator } from './MobileSheetNavigator';
import { MobileSheetOwnActions } from './MobileSheetOwnActions';
import { MobileSheetPeerActions } from './MobileSheetPeerActions';
import { useMobileSheetPeer } from './mobileSheetPeerStore';
import { MobileSheetScroller } from './MobileSheetScroller';
import { MobileSheetSocial } from './MobileSheetSocial';
import { MobileSheetGroup, MobileSheetGroupId, countMobileSheetBadges, mobileSheetText } from './mobileSheetItems';
import { SwipeStart, isCloseSwipe, isOpenSwipe, isScrolledContent } from './mobileSheetSwipe';

type MobileSheetViewProps = {
    groups: MobileSheetGroup[];
    isInRoom: boolean;
};

export const MobileSheetView: FC<MobileSheetViewProps> = ({ groups, isInRoom }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [activeGroup, setActiveGroup] = useState<MobileSheetGroupId>('social');
    const touchStart = useRef<SwipeStart | null>(null);
    const peer = useMobileSheetPeer();
    const badgeTotal = countMobileSheetBadges(groups);
    const current = groups.find((group) => group.id === activeGroup) ?? groups[0];

    useEffect(() => {
        if (!groups.some((group) => group.id === activeGroup)) setActiveGroup(groups[0]?.id ?? 'social');
    }, [groups, activeGroup]);

    // Leaving or entering a room swaps the tab set; a stale open sheet would show the old one.
    useEffect(() => setIsOpen(false), [isInRoom]);

    // `mobile-sheet/open[/<tab>]`: the room widgets open the menu from a tap on the own avatar, on its tab.
    useEffect(() => {
        const tracker: ILinkEventTracker = {
            eventUrlPrefix: 'mobile-sheet/',
            linkReceived: (url: string) => {
                const [, action, tab] = url.split('/');

                if (action === 'open') {
                    setIsOpen(true);

                    if (tab) setActiveGroup(tab as MobileSheetGroupId);
                }
                if (action === 'close') setIsOpen(false);
            }
        };

        AddLinkEventTracker(tracker);

        return () => RemoveLinkEventTracker(tracker);
    }, []);

    const onTouchStart = (event: TouchEvent) => {
        const touch = event.touches[0];

        touchStart.current = touch ? { x: touch.clientX, y: touch.clientY, scrolled: isScrolledContent(event.target) } : null;
    };

    const swipe = (event: TouchEvent): { start: SwipeStart; end: { x: number; y: number } } | null => {
        const start = touchStart.current;
        const touch = event.changedTouches[0];

        touchStart.current = null;

        return start && touch ? { start, end: { x: touch.clientX, y: touch.clientY } } : null;
    };

    const onHandleTouchEnd = (event: TouchEvent) => {
        const gesture = swipe(event);

        if (gesture && isOpenSwipe(gesture.start, gesture.end)) setIsOpen(true);
    };

    /* Closing while it shows another avatar also drops that selection in the room,
       otherwise the next tap on the same avatar would not reopen it. */
    const close = useCallback(() => {
        setIsOpen(false);

        if (peer) CreateLinkEvent('avatar-info/hide');
    }, [peer]);

    const onSheetTouchEnd = (event: TouchEvent) => {
        const gesture = swipe(event);

        if (gesture && isCloseSwipe(gesture.start, gesture.end)) close();
    };

    const select = useCallback((onSelect: () => void) => {
        setIsOpen(false);
        onSelect();
    }, []);

    if (!current) return null;

    return (
        <>
            {!isOpen && (
                <button
                    type="button"
                    className="mobile-sheet__handle"
                    aria-label="Menu"
                    onClick={() => setIsOpen(true)}
                    onTouchStart={onTouchStart}
                    onTouchEnd={onHandleTouchEnd}
                >
                    <span className="mobile-sheet__handle-pill">
                        <FaChevronUp className="mobile-sheet__handle-arrow" />
                        <span>{mobileSheetText('mobile.sheet.open_hint', 'Scorri su per il menu')}</span>
                        {badgeTotal > 0 && <LayoutItemCountView skin="flat" count={badgeTotal} className="mobile-sheet__handle-badge" />}
                    </span>
                </button>
            )}
            {/* Portalled: inside the toolbar's stacking context the sheet sat under room tools and alerts. */}
            {isOpen && createPortal(
                <div className="mobile-sheet">
                    <div className="mobile-sheet__dismiss" onClick={close} />
                    <div className="mobile-sheet__panel" onTouchStart={onTouchStart} onTouchEnd={onSheetTouchEnd}>
                        <MobileSheetProfile peer={peer} onAction={close} />
                        {peer && (
                            <div className="mobile-sheet__main">
                                <div className="mobile-sheet__header">
                                    <h3 className="mobile-sheet__peer-name">{mobileSheetText('mobile.sheet.peer.actions', 'Azioni')}</h3>
                                </div>
                                <div className="mobile-sheet__body">
                                    <MobileSheetPeerActions peer={peer} onClose={close} />
                                </div>
                            </div>
                        )}
                        {!peer && <div className="mobile-sheet__main">
                            <div className="mobile-sheet__header">
                                <MobileSheetScroller className="mobile-sheet__tabs-scroller" trackClassName="mobile-sheet__tabs" trackProps={{ role: 'tablist' }}>
                                    {groups.map((group) => (
                                        <button
                                            key={group.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={group.id === current.id}
                                            className={`mobile-sheet__tab ${group.id === current.id ? 'is-active' : ''}`}
                                            onClick={() => setActiveGroup(group.id)}
                                        >
                                            {group.label}
                                            {(group.count ?? 0) > 0 && <LayoutItemCountView skin="flat" count={group.count} className="mobile-sheet__tab-badge" />}
                                        </button>
                                    ))}
                                </MobileSheetScroller>
                            </div>
                            <div className="mobile-sheet__body" role="tabpanel">
                                {current.items.length > 0 && <MobileSheetScroller className="mobile-sheet__chips-scroller" trackClassName="mobile-sheet__chips">
                                    {current.items.map((entry) => (
                                        <button key={entry.id} type="button" className="mobile-sheet__chip" onClick={() => select(entry.onSelect)}>
                                            <span className="mobile-sheet__chip-icon">
                                                <span className={`nitro-icon icon-${entry.icon}`} />
                                                {entry.count > 0 && <LayoutItemCountView skin="flat" count={entry.count} className="mobile-sheet__chip-badge" />}
                                            </span>
                                            <span className="mobile-sheet__chip-label">{entry.label}</span>
                                        </button>
                                    ))}
                                </MobileSheetScroller>}
                                {current.id === 'hotel' && <MobileSheetNavigator onVisit={() => setIsOpen(false)} />}
                                {current.id === 'social' && <MobileSheetSocial onAction={() => setIsOpen(false)} />}
                                {current.id === 'avatar' && <MobileSheetOwnActions onClose={close} />}
                                {current.id === 'mentions' && <MobileSheetMentions onAction={() => setIsOpen(false)} />}
                            </div>
                        </div>}
                        {/* One X for the whole panel, drawn as every window's close button. */}
                        <button type="button" className="mobile-sheet__close" aria-label={LocalizeText('generic.close')} onClick={close} />
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};

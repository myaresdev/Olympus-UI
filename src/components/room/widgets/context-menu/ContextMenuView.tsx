import { GetStage, GetTicker, NitroRectangle, NitroTicker, RoomObjectCategory, RoomObjectType } from '@olympus/renderer';
import { CSSProperties, FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AvatarHeadAnchor, FixedSizeStack, GetAvatarHeadAnchor, GetRoomObjectBounds, GetRoomObjectScreenLocation, GetRoomSession } from '../../../../api';
import { BaseProps } from '../../../../common';
import { ContextMenuCaretView } from './ContextMenuCaretView';

interface ContextMenuViewProps extends BaseProps<HTMLDivElement> {
    objectId: number;
    category: number;
    userType?: number;
    fades?: boolean;
    onClose: () => void;
    collapsable?: boolean;
    tallAvatarOffset?: number;
    /* Air between the bottom edge and the drawn head of a user, bot or rentable
       bot, read from the avatar texture; the menu is also centred on that head.
       tallAvatarOffset is the fallback when the texture cannot be read. */
    headGap?: number;
    /* Air between the bottom edge and the top of the bounding box for anything
       without a drawn head (pets, furniture). */
    boxGap?: number;
    maximumVerticalLeadRatio?: number;
    freezePositionOnHover?: boolean;
    repositionKey?: string | number;
    showCaretIcon?: boolean;
}

const LOCATION_STACK_SIZE = 25;
const BUBBLE_DROP_SPEED = 3;
const FADE_DELAY = 5000;
const FADE_LENGTH = 75;
const SPACE_AROUND_EDGES = 10;
/* The head read from the texture wobbles by a px while the avatar walks or
   talks; a shift up to this much keeps the last centre. */
const HEAD_X_JITTER = 1;

export const settleHeadX = (current: number | null, next: number) => (current === null || Math.abs(next - current) > HEAD_X_JITTER ? next : current);

export const ContextMenuView: FC<ContextMenuViewProps> = ({
    objectId = -1,
    category = -1,
    userType = -1,
    fades = false,
    onClose,
    classNames = [],
    style = {},
    children = null,
    collapsable = false,
    tallAvatarOffset = 15,
    headGap = null,
    boxGap = 14,
    maximumVerticalLeadRatio = null,
    freezePositionOnHover = false,
    repositionKey = null,
    showCaretIcon = true,
    onMouseEnter = null,
    onMouseLeave = null,
    ...rest
}) => {
    const [pos, setPos] = useState<{ x: number; y: number }>({ x: null, y: null });
    const [opacity, setOpacity] = useState(1);
    const [isFading, setIsFading] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const elementRef = useRef<HTMLDivElement>(null);
    const isPointerOverRef = useRef(false);
    const forcePositionUpdateRef = useRef(false);
    const stackRef = useRef<FixedSizeStack>(new FixedSizeStack(LOCATION_STACK_SIZE));
    const maxStackRef = useRef(-1000000);
    const headXRef = useRef<number>(null);

    const updatePosition = useCallback(
        (bounds: NitroRectangle, location: { x: number; y: number }, head: AvatarHeadAnchor) => {
            if (!bounds || !location || !elementRef.current || (freezePositionOnHover && isPointerOverRef.current && !forcePositionUpdateRef.current)) return;

            let offset = -elementRef.current.offsetHeight;
            let centerX = location.x;
            /* How far above the object's screen location the menu hangs from: the
               drawn head when known, else the top of the bounding box. The stack
               below smooths it the AIR way: it follows the highest of the last
               frames and drops BUBBLE_DROP_SPEED px a frame, so a walking or
               talking avatar's head bob does not shake the menu. */
            let lead = location.y - bounds.top;
            if (userType > -1 && [RoomObjectType.USER, RoomObjectType.BOT, RoomObjectType.RENTABLE_BOT].includes(userType)) {
                if (head) {
                    lead = head.top;
                    offset -= headGap;
                    headXRef.current = settleHeadX(headXRef.current, head.offsetX);
                    centerX += headXRef.current;
                } else {
                    offset += bounds.height > 50 ? tallAvatarOffset : 0;
                }
            } else {
                offset -= boxGap;
            }

            stackRef.current.addValue(lead);
            let maxStack = stackRef.current.getMax();
            if (maxStack < maxStackRef.current - BUBBLE_DROP_SPEED) {
                maxStack = maxStackRef.current - BUBBLE_DROP_SPEED;
            }
            maxStackRef.current = maxStack;

            const deltaY = location.y - maxStack;
            let x = Math.round(centerX - elementRef.current.offsetWidth / 2);
            let y = Math.round(deltaY + offset);

            if (maximumVerticalLeadRatio !== null) {
                const maximumVerticalLead = Math.trunc(bounds.height * maximumVerticalLeadRatio);
                const minimumY = Math.trunc(bounds.top + offset) - maximumVerticalLead;

                y = Math.max(y, minimumY);
            }

            const stage = GetStage();
            const maxLeft = stage.width - elementRef.current.offsetWidth - SPACE_AROUND_EDGES;
            const maxTop = stage.height - elementRef.current.offsetHeight - SPACE_AROUND_EDGES;

            x = Math.max(SPACE_AROUND_EDGES, Math.min(x, maxLeft));
            y = Math.max(SPACE_AROUND_EDGES, Math.min(y, maxTop));

            setPos({ x, y });
            forcePositionUpdateRef.current = false;
        },
        [boxGap, freezePositionOnHover, headGap, maximumVerticalLeadRatio, tallAvatarOffset, userType]
    );

    const getClassNames = useMemo(() => {
        const classes = ['nitro-context-menu', pos.x !== null ? 'visible' : 'invisible'];
        if (isCollapsed) classes.push('menu-hidden');
        return [...classes, ...classNames];
    }, [pos.x, isCollapsed, classNames]);

    const getStyle = useMemo(
        () => ({
            left: pos.x ?? 0,
            top: pos.y ?? 0,
            transition: isFading ? 'opacity 75ms linear' : undefined,
            opacity,
            ...style
        }),
        [pos, opacity, isFading, style]
    );

    useEffect(() => {
        if (!elementRef.current) return;

        const update = () => {
            if (!elementRef.current) return;
            const roomSession = GetRoomSession();

            if (!roomSession) {
                onClose();
                return;
            }

            const bounds = GetRoomObjectBounds(roomSession.roomId, objectId, category);
            const location = GetRoomObjectScreenLocation(roomSession.roomId, objectId, category);
            const head = headGap === null || category !== RoomObjectCategory.UNIT ? null : GetAvatarHeadAnchor(roomSession.roomId, objectId);
            updatePosition(bounds, location, head);
        };

        const ticker = GetTicker();
        ticker.add(update);

        return () => {
            ticker.remove(update);
        };
    }, [objectId, category, headGap, updatePosition, onClose]);

    useEffect(() => {
        if (!fades) return;

        const timeout = setTimeout(() => {
            setIsFading(true);
            setTimeout(onClose, FADE_LENGTH);
        }, FADE_DELAY);

        return () => clearTimeout(timeout);
    }, [fades, onClose]);

    useEffect(() => {
        if (!isFading) return;

        const frame = requestAnimationFrame(() => setOpacity(0));

        return () => cancelAnimationFrame(frame);
    }, [isFading]);

    useEffect(() => {
        forcePositionUpdateRef.current = true;
    }, [repositionKey]);

    return (
        <div
            ref={elementRef}
            className={getClassNames.join(' ')}
            style={getStyle}
            onMouseEnter={(event) => {
                isPointerOverRef.current = true;
                onMouseEnter?.(event);
            }}
            onMouseLeave={(event) => {
                isPointerOverRef.current = false;
                onMouseLeave?.(event);
            }}
            {...rest}
        >
            {!(collapsable && isCollapsed) && children}
            {collapsable && (
                <ContextMenuCaretView
                    collapsed={isCollapsed}
                    showIcon={showCaretIcon}
                    onClick={() => {
                        // AIR swaps to a separate 45x35 minimized bubble and explicitly
                        // forces a position update even while the pointer is hovering it.
                        forcePositionUpdateRef.current = true;
                        setIsCollapsed((prev) => !prev);
                    }}
                />
            )}
        </div>
    );
};

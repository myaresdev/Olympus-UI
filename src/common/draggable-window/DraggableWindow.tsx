import {
    CSSProperties,
    FC,
    Key,
    MouseEvent as ReactMouseEvent,
    ReactNode,
    TouchEvent as ReactTouchEvent,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState
} from 'react';
import { createPortal } from 'react-dom';
import { GetLocalStorage, SetLocalStorage, WindowSaveOptions } from '../../api';
import { resolveMeasuringWindow, resolveVisibleHeight } from '../../components/toolbar/keyboardInset';
import { useDevicePixelRatio } from '../../hooks/useDevicePixelRatio';
import { DraggableWindowPosition } from './DraggableWindowPosition';
import { isDragStartTarget, isInsideScroller } from './dragStart';

const CURRENT_WINDOWS: HTMLElement[] = [];
const POS_MEMORY: Map<Key, { x: number; y: number }> = new Map();
const BOUNDS_THRESHOLD_TOP: number = 0;
const BOUNDS_THRESHOLD_LEFT: number = 0;
const DRAG_OUTSIDE_PERCENT: number = 0.8;

/**
 * A window laid out for a monitor is positioned at its natural height, before the fit
 * zoom shrinks it. On a short viewport the fixed top offset would leave its bottom cut
 * off, so the window is slid up as far as the top edge allows.
 */
export const topOffsetThatFits = (preferredTop: number, windowHeight: number, viewportHeight: number) =>
    Math.max(BOUNDS_THRESHOLD_TOP, Math.min(preferredTop, viewportHeight - windowHeight));

const DRAG_START_THRESHOLD_PX: number = 3;

export interface DraggableWindowProps {
    uniqueKey?: Key;
    handleSelector?: string;
    windowPosition?: string;
    disableDrag?: boolean;
    dragStyle?: CSSProperties;
    offsetLeft?: number;
    offsetTop?: number;
    children?: ReactNode;
}

export const DraggableWindow: FC<DraggableWindowProps> = (props) => {
    const {
        uniqueKey = null,
        handleSelector = '.drag-handler',
        windowPosition = DraggableWindowPosition.CENTER,
        disableDrag = false,
        dragStyle = {},
        children = null,
        offsetLeft = 0,
        offsetTop = 0
    } = props;
    const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
    const devicePixelRatio = useDevicePixelRatio() || 1;
    const [isPositioned, setIsPositioned] = useState(false);
    const [dragHandler, setDragHandler] = useState<HTMLElement>(null);
    const elementRef = useRef<HTMLDivElement>(null);
    const offsetRef = useRef({ x: 0, y: 0 });
    const deltaRef = useRef({ x: 0, y: 0 });
    const dragRef = useRef<{ pointerId: number; startX: number; startY: number; active: boolean } | null>(null);
    // Once the user has dragged it, or a saved spot was restored, the window stays put.
    const settledRef = useRef(false);
    const bringToTop = useCallback(() => {
        let zIndex = 400;
        for (const existingWindow of CURRENT_WINDOWS) {
            zIndex += 1;
            existingWindow.style.zIndex = zIndex.toString();
        }
    }, []);

    const moveCurrentWindow = useCallback(() => {
        const index = CURRENT_WINDOWS.indexOf(elementRef.current);
        if (index === -1) {
            CURRENT_WINDOWS.push(elementRef.current);
        } else if (index === CURRENT_WINDOWS.length - 1) return;
        else if (index >= 0) {
            CURRENT_WINDOWS.splice(index, 1);
            CURRENT_WINDOWS.push(elementRef.current);
        }
        bringToTop();
    }, [bringToTop]);

    const onMouseDown = useCallback(
        (event: ReactMouseEvent<HTMLDivElement>) => {
            moveCurrentWindow();
        },
        [moveCurrentWindow]
    );

    const onTouchStart = useCallback(
        (event: ReactTouchEvent<HTMLDivElement>) => {
            moveCurrentWindow();
        },
        [moveCurrentWindow]
    );

    const clampPosition = useCallback((newX: number, newY: number) => {
        if (!elementRef.current) return { x: newX, y: newY };

        const windowWidth = elementRef.current.offsetWidth;
        const windowHeight = elementRef.current.offsetHeight;
        const viewportWidth = window.innerWidth;
        const viewportHeight = resolveVisibleHeight(window);
        const maxOutX = windowWidth * DRAG_OUTSIDE_PERCENT;
        const maxOutY = windowHeight * DRAG_OUTSIDE_PERCENT;
        const clampedX = Math.max(-maxOutX, Math.min(newX, viewportWidth - windowWidth + maxOutX));
        const clampedY = Math.max(BOUNDS_THRESHOLD_TOP, Math.min(newY, viewportHeight - windowHeight + maxOutY));

        return { x: clampedX, y: clampedY };
    }, []);

    useLayoutEffect(() => {
        const element = elementRef.current as HTMLElement;
        if (!element) return;

        CURRENT_WINDOWS.push(element);
        bringToTop();

        if (!disableDrag) {
            const handle = element.querySelector(handleSelector);
            if (handle) setDragHandler(handle as HTMLElement);
        }

        const place = () => {
            const windowWidth = element.offsetWidth || 340;
            const windowHeight = element.offsetHeight || 462;
            const viewportHeight = resolveVisibleHeight(window);
            let offsetX = 0;
            let offsetY = 0;

            switch (windowPosition) {
                case DraggableWindowPosition.TOP_CENTER:
                    offsetY = topOffsetThatFits(50 + offsetTop, windowHeight, viewportHeight);
                    offsetX = (window.innerWidth - windowWidth) / 2 + offsetLeft;
                    break;
                case DraggableWindowPosition.CENTER:
                    offsetY = (viewportHeight - windowHeight) / 2 + offsetTop;
                    offsetX = (window.innerWidth - windowWidth) / 2 + offsetLeft;
                    break;
                case DraggableWindowPosition.TOP_LEFT:
                    offsetY = topOffsetThatFits(50 + offsetTop, windowHeight, viewportHeight);
                    offsetX = 50 + offsetLeft;
                    break;
            }

            const clampedPos = clampPosition(offsetX, offsetY);
            offsetRef.current = { x: clampedPos.x, y: clampedPos.y };
            deltaRef.current = { x: 0, y: 0 };
            setOffset({ x: clampedPos.x, y: clampedPos.y });
        };

        // A spot chosen on one screen can be off the next: a pear phone left low in
        // portrait restored at y=315 on a 283px landscape screen.
        const keepInView = () => {
            const clampedPos = clampPosition(offsetRef.current.x, offsetRef.current.y);

            if (clampedPos.x === offsetRef.current.x && clampedPos.y === offsetRef.current.y) return;

            offsetRef.current = clampedPos;
            setOffset(clampedPos);
        };

        const fit = () => (settledRef.current ? keepInView() : place());

        place();
        setIsPositioned(true);

        // The window is placed at the size it mounts with; a fit zoom (useWindowFitZoom)
        // lands a frame later and shrinks it, so a pear phone centred at 480x671 sat left
        // of centre and against the top of a phone screen. Until the user moves it, it
        // follows its size.
        const observer = new ResizeObserver(fit);
        const outer = resolveMeasuringWindow(window);

        observer.observe(element);
        window.addEventListener('resize', fit);
        if (outer !== window) outer.addEventListener('resize', fit);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', fit);
            if (outer !== window) outer.removeEventListener('resize', fit);

            const index = CURRENT_WINDOWS.indexOf(element);
            if (index >= 0) CURRENT_WINDOWS.splice(index, 1);
        };
    }, [handleSelector, windowPosition, uniqueKey, disableDrag, offsetLeft, offsetTop, bringToTop]);


    // translate3d promotes the window to its own layer: an offset that is a
    // whole CSS pixel but a fraction of a device pixel (any integer on a 125%
    // screen) makes the compositor resample the whole texture bilinearly, which
    // blurs text and pixel-art sprites alike.
    const snapToDevicePixel = useCallback((value: number) => Math.round(value * devicePixelRatio) / devicePixelRatio, [devicePixelRatio]);
    const translate = useCallback((x: number, y: number) => `translate3d(${snapToDevicePixel(x)}px, ${snapToDevicePixel(y)}px, 0)`, [snapToDevicePixel]);

    useEffect(() => {
        if (!dragHandler) return;

        const begin = (pointerId: number, clientX: number, clientY: number) => {
            dragRef.current = { pointerId, startX: clientX, startY: clientY, active: false };
            deltaRef.current = { x: 0, y: 0 };
        };

        // Returns whether the drag is active, so a touch move can be kept from the browser.
        const move = (pointerId: number, clientX: number, clientY: number): boolean => {
            const drag = dragRef.current;
            if (!drag || pointerId !== drag.pointerId) return false;

            if (!drag.active) {
                if (Math.abs(clientX - drag.startX) + Math.abs(clientY - drag.startY) < DRAG_START_THRESHOLD_PX) return false;

                drag.active = true;

                if (elementRef.current) elementRef.current.style.willChange = 'transform';
            }

            const clampedPos = clampPosition(offsetRef.current.x + (clientX - drag.startX), offsetRef.current.y + (clientY - drag.startY));

            deltaRef.current = { x: clampedPos.x - offsetRef.current.x, y: clampedPos.y - offsetRef.current.y };

            // Move the layer directly: a React render per pointer event (with the
            // whole window subtree diffed) is what made dragging feel heavy over
            // the room canvas. State is committed once, on release.
            if (elementRef.current) elementRef.current.style.transform = translate(clampedPos.x, clampedPos.y);

            return true;
        };

        const end = (pointerId: number) => {
            const drag = dragRef.current;
            if (!drag || pointerId !== drag.pointerId) return;

            dragRef.current = null;

            if (!drag.active) return;

            const clampedPos = clampPosition(offsetRef.current.x + deltaRef.current.x, offsetRef.current.y + deltaRef.current.y);

            deltaRef.current = { x: 0, y: 0 };
            offsetRef.current = clampedPos;
            settledRef.current = true;
            if (elementRef.current) elementRef.current.style.willChange = '';
            setOffset(clampedPos);

            if (uniqueKey !== null) {
                const newStorage = { ...GetLocalStorage<WindowSaveOptions>(`nitro.windows.${uniqueKey}`) };
                newStorage.offset = { x: clampedPos.x, y: clampedPos.y };
                SetLocalStorage<WindowSaveOptions>(`nitro.windows.${uniqueKey}`, newStorage);
            }
        };

        // Mouse and pen come through pointer events. A finger does not: the browser can
        // claim the touch as a pan after pointerdown (pointercancel, and the window never
        // moves - seen on Android with the pear phone), so touches are driven by the touch
        // events, where the move can be kept with preventDefault.
        const onPointerDown = (event: PointerEvent) => {
            if (event.pointerType === 'touch') return;
            if (!isDragStartTarget(event.target as HTMLElement, event.offsetX)) return;
            if (event.pointerType === 'mouse' && event.button !== 0) return;

            begin(event.pointerId, event.clientX, event.clientY);
        };

        const onPointerMove = (event: PointerEvent) => {
            if (event.pointerType === 'touch') return;

            const wasActive = dragRef.current?.active;

            if (move(event.pointerId, event.clientX, event.clientY) && !wasActive) {
                try {
                    dragHandler.setPointerCapture(event.pointerId);
                } catch {}
            }
        };

        const onPointerEnd = (event: PointerEvent) => {
            if (event.pointerType === 'touch') return;

            try {
                dragHandler.releasePointerCapture(event.pointerId);
            } catch {}

            end(event.pointerId);
        };

        const onTouchStart = (event: TouchEvent) => {
            if (event.touches.length !== 1 || dragRef.current) return;

            const touch = event.touches[0];
            const target = event.target as HTMLElement;

            if (!isDragStartTarget(target) || isInsideScroller(target, dragHandler)) return;

            begin(touch.identifier, touch.clientX, touch.clientY);
        };

        const onTouchMove = (event: TouchEvent) => {
            for (const touch of Array.from(event.changedTouches)) {
                if (move(touch.identifier, touch.clientX, touch.clientY) && event.cancelable) event.preventDefault();
            }
        };

        const onTouchEnd = (event: TouchEvent) => {
            for (const touch of Array.from(event.changedTouches)) end(touch.identifier);
        };

        dragHandler.addEventListener('pointerdown', onPointerDown);
        dragHandler.addEventListener('pointermove', onPointerMove);
        dragHandler.addEventListener('pointerup', onPointerEnd);
        dragHandler.addEventListener('pointercancel', onPointerEnd);
        dragHandler.addEventListener('touchstart', onTouchStart, { passive: true });
        dragHandler.addEventListener('touchmove', onTouchMove, { passive: false });
        dragHandler.addEventListener('touchend', onTouchEnd);
        dragHandler.addEventListener('touchcancel', onTouchEnd);

        return () => {
            dragHandler.removeEventListener('pointerdown', onPointerDown);
            dragHandler.removeEventListener('pointermove', onPointerMove);
            dragHandler.removeEventListener('pointerup', onPointerEnd);
            dragHandler.removeEventListener('pointercancel', onPointerEnd);
            dragHandler.removeEventListener('touchstart', onTouchStart);
            dragHandler.removeEventListener('touchmove', onTouchMove);
            dragHandler.removeEventListener('touchend', onTouchEnd);
            dragHandler.removeEventListener('touchcancel', onTouchEnd);
        };
    }, [dragHandler, uniqueKey, clampPosition, translate]);

    useEffect(() => {
        if (!uniqueKey) return;

        const localStorage = GetLocalStorage<WindowSaveOptions>(`nitro.windows.${uniqueKey}`);
        if (!localStorage || !localStorage.offset) return;

        const clampedPos = clampPosition(localStorage.offset.x, localStorage.offset.y);
        offsetRef.current = { x: clampedPos.x, y: clampedPos.y };
        deltaRef.current = { x: 0, y: 0 };
        settledRef.current = true;
        setOffset({ x: clampedPos.x, y: clampedPos.y });
        setIsPositioned(true);
    }, [uniqueKey, clampPosition]);

    return createPortal(
        <div
            ref={elementRef}
            className="absolute draggable-window"
            data-window-key={uniqueKey ?? undefined}
            style={{
                ...dragStyle,
                left: 0,
                top: 0,
                transform: translate(offset.x, offset.y),
                backfaceVisibility: 'hidden',
                visibility: isPositioned ? 'visible' : 'hidden'
            }}
            onMouseDownCapture={onMouseDown}
            onTouchStartCapture={onTouchStart}
        >
            {children}
        </div>,
        document.getElementById('draggable-windows-container')
    );
};

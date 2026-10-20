import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BuildersToolView } from './BuildersToolView';

const mocks = vi.hoisted(() => ({
    allowedDirections: [0, 90, 180, 270] as number[],
    canEditFurni: false,
    composers: [] as number[][],
    createLinkEvent: vi.fn(),
    customAlpha: undefined as number | undefined,
    styleComposers: [] as [number, Record<string, number>][],
    roomStyleComposers: [] as [number, Record<string, number>][],
    roomWalkComposers: [] as number[],
    tileHeight: 0.2,
    walkComposers: [] as number[][],
    customTint: undefined as number | undefined,
    direction: 90,
    furniInfo: null as Record<string, unknown> | null,
    location: { x: 3, y: 4, z: 0.2 },
    onObjectSelected: null as ((event: { id: number; category: number }) => void) | null,
    roomObjectMissing: false,
    selectedRoomObjectData: null as { id: number; category: number } | null,
    sendMessageComposer: vi.fn(),
    trackers: [] as { eventUrlPrefix: string; linkReceived: (url: string) => void }[]
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.allowedDirections = [0, 90, 180, 270];
    mocks.canEditFurni = false;
    mocks.composers = [];
    mocks.customAlpha = undefined;
    mocks.styleComposers = [];
    mocks.roomStyleComposers = [];
    mocks.roomWalkComposers = [];
    mocks.tileHeight = 0.2;
    mocks.walkComposers = [];
    mocks.customTint = undefined;
    mocks.direction = 90;
    mocks.furniInfo = null;
    mocks.location = { x: 3, y: 4, z: 0.2 };
    mocks.onObjectSelected = null;
    mocks.roomObjectMissing = false;
    mocks.selectedRoomObjectData = null;
    mocks.trackers = [];
});

vi.mock('../../assets/images/toolbar-2x/air/buildersclub.png', () => ({ default: 'buildersclub.png' }));

vi.mock('@olympus/renderer', () => ({
    AddLinkEventTracker: (tracker: { eventUrlPrefix: string; linkReceived: (url: string) => void }) => mocks.trackers.push(tracker),
    BuildersToolRoomStyleComposer: class {
        constructor(mask: number, style: Record<string, number>) {
            mocks.roomStyleComposers.push([mask, style]);
        }
    },
    BuildersToolRoomWalkTileComposer: class {
        constructor(height: number) {
            mocks.roomWalkComposers.push(height);
        }
    },
    BuildersToolStyleComposer: class {
        constructor(itemId: number, style: Record<string, number>) {
            mocks.styleComposers.push([itemId, style]);
        }
    },
    BuildersToolWalkTileComposer: class {
        constructor(...args: number[]) {
            mocks.walkComposers.push(args);
        }
    },
    CreateLinkEvent: mocks.createLinkEvent,
    DEFAULT_FURNI_STYLE: { alpha: 100, offsetX: 0, offsetY: 0, scale: 100, tint: -1 },
    furniStyleMaskOf: (changes: Record<string, number>) =>
        ('alpha' in changes ? 1 : 0) | ('scale' in changes ? 2 : 0) | ('offsetX' in changes || 'offsetY' in changes ? 4 : 0) | ('tint' in changes ? 8 : 0),
    FurniStyleEvent: class {},
    FurnitureFloorUpdateEvent: class {},
    GetRoomEngine: () => ({
        activeRoomId: 58,
        getRoomObject: () =>
            mocks.roomObjectMissing
                ? null
                : {
                      getDirection: () => ({ x: mocks.direction }),
                      getLocation: () => mocks.location,
                      model: {
                          getValue: (key: string) => {
                              if (key === 'furniture_allowed_directions') return mocks.allowedDirections;
                              if (key === 'furniture_custom_alpha') return mocks.customAlpha;
                              if (key === 'furniture_custom_tint') return mocks.customTint;
                              if (key.startsWith('furniture_custom_')) return undefined;
                              return 4091;
                          }
                      }
                  },
        getFurnitureStackingHeightMap: () => ({ getTileHeight: () => mocks.tileHeight }),
        getSelectedRoomObjectData: () => mocks.selectedRoomObjectData
    }),
    RemoveLinkEventTracker: vi.fn(),
    RoomControllerLevel: { GUEST: 1, NONE: 0 },
    RoomEngineEvent: { DISPOSED: 'disposed' },
    RoomObjectCategory: { FLOOR: 10, UNIT: 100, WALL: 20 },
    RoomObjectVariable: {
        FURNITURE_CUSTOM_ALPHA: 'furniture_custom_alpha',
        FURNITURE_CUSTOM_OFFSET_X: 'furniture_custom_offset_x',
        FURNITURE_CUSTOM_OFFSET_Y: 'furniture_custom_offset_y',
        FURNITURE_CUSTOM_SCALE: 'furniture_custom_scale',
        FURNITURE_CUSTOM_TINT: 'furniture_custom_tint',
        FURNITURE_TYPE_ID: 'furniture_type_id'
    },
    UpdateFurniturePositionComposer: class {
        constructor(...args: number[]) {
            mocks.composers.push(args);
        }
    }
}));

vi.mock('../../api', () => ({
    AvatarInfoUtilities: { getFurniInfo: (id: number, category: number) => (mocks.furniInfo ? { ...mocks.furniInfo, category, id } : null) },
    LocalizeText: (key: string) => key,
    localizeWithFallback: (_key: string, fallback: string) => fallback,
    SendMessageComposer: mocks.sendMessageComposer
}));

vi.mock('../../common', () => ({
    DraggableWindowPosition: { TOP_LEFT: 'top-left' },
    LayoutRoomObjectImageView: () => <div className="furni-image" />,
    NitroCardContentView: ({ children, className }: { children: ReactNode; className?: string }) => <div className={className}>{children}</div>,
    NitroCardHeaderView: ({ children, onCloseClick }: { children: ReactNode; onCloseClick: () => void }) => (
        <div className="nitro-card-header-shell">
            {children}
            <button type="button" className="nitro-card-close-button" onClick={onCloseClick} />
        </div>
    ),
    NitroCardTabsItemView: ({
        children,
        classNames,
        isActive,
        onClick
    }: {
        children: ReactNode;
        classNames?: string[];
        isActive?: boolean;
        onClick: () => void;
    }) => (
        <div className={`nitro-card-tab-item${isActive ? ' nitro-card-tab-item-active' : ''} ${(classNames ?? []).join(' ')}`} onClick={onClick}>
            {children}
        </div>
    ),
    NitroCardTabsView: ({ children, classNames }: { children: ReactNode; classNames?: string[] }) => (
        <div className={(classNames ?? []).join(' ')}>{children}</div>
    ),
    NitroCardView: ({ children, className }: { children: ReactNode; className?: string }) => <div className={className}>{children}</div>
}));

vi.mock('../../hooks', () => ({
    useHasPermission: () => mocks.canEditFurni,
    useMessageEvent: vi.fn(),
    useNitroEvent: vi.fn(),
    useObjectSelectedEvent: (handler: (event: { id: number; category: number }) => void) => {
        mocks.onObjectSelected = handler;
    }
}));

const floorFurni = {
    isAnyRoomController: false,
    isOwner: false,
    isRoomOwner: false,
    isWallItem: false,
    name: 'Divano rosso',
    roomControllerLevel: 0
};

const open = () =>
    act(() =>
        mocks.trackers
            .filter((tracker) => tracker.eventUrlPrefix === 'builders-tool/')
            .at(-1)
            .linkReceived('builders-tool/toggle')
    );
const selectFurni = (id = 5, category = 10) => act(() => mocks.onObjectSelected({ category, id }));
const key = (label: string) => document.querySelector(`[aria-label="${label}"]`) as HTMLElement;
const scopeOption = (label: string) =>
    Array.from(document.querySelectorAll('.nitro-builders-tool__scope-option')).find((el) => el.textContent === label) as HTMLElement;
const openTab = (label: string) => fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__tab')).find((el) => el.textContent === label));

describe('builders tool window', () => {
    it('stays hidden until the dock link toggles it, then asks for a furni', () => {
        render(<BuildersToolView />);

        expect(document.querySelector('.nitro-builders-tool')).toBeNull();

        open();

        expect(document.querySelector('.nitro-builders-tool')).not.toBeNull();
        expect(document.querySelector('.nitro-builders-tool__brand-title')).toHaveTextContent('Builders Tool');
        expect(document.querySelector('.nitro-builders-tool__hint')).not.toBeNull();
        expect(document.querySelector('.nitro-builders-tool__dpad')).toBeNull();

        open();

        expect(document.querySelector('.nitro-builders-tool')).toBeNull();
    });

    it('picks up the furni already selected when it opens', () => {
        mocks.furniInfo = { ...floorFurni, isOwner: true };
        mocks.selectedRoomObjectData = { category: 10, id: 7 };
        render(<BuildersToolView />);

        open();

        expect(document.querySelector('.nitro-builders-tool__name')).toHaveTextContent('Divano rosso');
        expect(document.querySelector('.nitro-builders-tool__coords')).toHaveTextContent('X 3 · Y 4 · H 0.2');
        expect(document.querySelector('.nitro-builders-tool__ident')).toBeNull();
        expect(document.querySelector('.nitro-builders-tool__dpad')).not.toBeNull();
    });

    it('shows the controls only to someone with rights and only for floor items', () => {
        mocks.furniInfo = { ...floorFurni };
        render(<BuildersToolView />);
        open();
        selectFurni();

        expect(document.querySelector('.nitro-builders-tool__dpad')).toBeNull();
        expect(document.querySelector('.nitro-builders-tool__note')).toHaveTextContent('Servono i diritti della stanza');

        mocks.furniInfo = { ...floorFurni, isWallItem: true, roomControllerLevel: 1 };
        selectFurni(6, 20);

        expect(document.querySelector('.nitro-builders-tool__dpad')).toBeNull();
        expect(document.querySelector('.nitro-builders-tool__note')).toHaveTextContent('Gli oggetti a parete');

        mocks.furniInfo = { ...floorFurni, roomControllerLevel: 1 };
        selectFurni();

        expect(document.querySelector('.nitro-builders-tool__dpad')).not.toBeNull();
        expect(
            ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'].map((side) => document.querySelector(`.nitro-builders-tool__key--${side}`)?.getAttribute('aria-label'))
        ).toEqual([
            'Su-sinistra (X -1, Y +1)',
            'Su (X -1)',
            'Su-destra (X -1, Y -1)',
            'Sinistra (Y +1)',
            'Destra (Y -1)',
            'Giù-sinistra (X +1, Y +1)',
            'Giù (X +1)',
            'Giù-destra (X +1, Y -1)'
        ]);
        expect(document.querySelectorAll('.nitro-builders-tool__key--round')).toHaveLength(2);
        expect(Array.from(document.querySelectorAll('.nitro-builders-tool__tab')).map((el) => el.textContent)).toEqual([
            'Sposta',
            'Altezza',
            'Opacità',
            'Misura',
            'Casella',
            'Colore',
            'Avatar'
        ]);

        openTab('Altezza');
        expect(document.querySelector('.nitro-builders-tool__dpad')).toBeNull();
        expect(document.querySelector('.nitro-builders-tool__height-input')).toHaveValue(0.2);
    });

    it('moves, lifts and rotates the furni through UpdateFurniturePositionComposer', () => {
        mocks.furniInfo = { ...floorFurni, isRoomOwner: true };
        render(<BuildersToolView />);
        open();
        selectFurni();

        fireEvent.click(key('Destra (Y -1)'));
        expect(mocks.composers.at(-1)).toEqual([5, 3, 3, 2000, 2]);

        fireEvent.click(key('Su (X -1)'));
        expect(mocks.composers.at(-1)).toEqual([5, 2, 4, 2000, 2]);

        fireEvent.click(key('Giù-destra (X +1, Y -1)'));
        expect(mocks.composers.at(-1)).toEqual([5, 4, 3, 2000, 2]);

        openTab('Altezza');
        fireEvent.click(key('+1'));
        expect(mocks.composers.at(-1)).toEqual([5, 3, 4, 12000, 2]);

        fireEvent.click(key('-0.1'));
        expect(mocks.composers.at(-1)).toEqual([5, 3, 4, 1000, 2]);

        openTab('Sposta');
        fireEvent.click(key('Rotate right'));
        expect(mocks.composers.at(-1)).toEqual([5, 3, 4, 2000, 4]);

        mocks.allowedDirections = [0, 180];
        fireEvent.click(key('Rotate left'));
        expect(mocks.composers.at(-1)).toEqual([5, 3, 4, 2000, 0]);

        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(7);
    });

    it('clamps a typed height between 0 and 40 and sends it on Enter', () => {
        mocks.furniInfo = { ...floorFurni, isAnyRoomController: true };
        render(<BuildersToolView />);
        open();
        selectFurni();

        expect(document.querySelector('.nitro-builders-tool__ident')).toHaveTextContent('ID 5 · Sprite 4091');

        openTab('Altezza');
        const input = document.querySelector('.nitro-builders-tool__height-input') as HTMLInputElement;

        fireEvent.change(input, { target: { value: '99' } });
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(mocks.composers.at(-1)).toEqual([5, 3, 4, 400000, 2]);
        expect(input).toHaveValue(40);

        fireEvent.change(input, { target: { value: '-3' } });
        fireEvent.blur(input);
        expect(mocks.composers.at(-1)).toEqual([5, 3, 4, 0, 2]);
        expect(input).toHaveValue(0);
    });

    it('offers Edit Furni only to staff and opens the editor on the furni sprite', () => {
        mocks.furniInfo = { ...floorFurni, isOwner: true };
        render(<BuildersToolView />);
        open();
        selectFurni();

        expect(document.querySelector('.nitro-builders-tool__pill')).toBeNull();

        cleanup();
        mocks.canEditFurni = true;
        const dispatched = vi.fn();
        window.addEventListener('furni-editor:open', dispatched);
        render(<BuildersToolView />);
        open();
        selectFurni();

        const pill = document.querySelector('.nitro-builders-tool__pill') as HTMLElement;

        expect(pill).toHaveTextContent('Edit Furni');

        fireEvent.click(pill);

        expect(mocks.createLinkEvent).toHaveBeenCalledWith('furni-editor/show');
        expect(dispatched).toHaveBeenCalledTimes(1);
        expect((dispatched.mock.calls[0][0] as CustomEvent).detail).toEqual({ spriteId: 4091 });
        window.removeEventListener('furni-editor:open', dispatched);
    });

    it('shows the stored opacity and sends the full style through BuildersToolStyleComposer', () => {
        mocks.furniInfo = { ...floorFurni, isRoomOwner: true };
        mocks.customAlpha = 40;
        render(<BuildersToolView />);
        open();
        selectFurni();
        openTab('Opacità');

        const slider = document.querySelector('.nitro-builders-tool__slider') as HTMLInputElement;

        expect(slider).toHaveValue('40');
        expect(document.querySelector('.nitro-builders-tool__value')).toHaveTextContent('40%');

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__chip')).find((el) => el.textContent === '75%'));
        expect(mocks.styleComposers.at(-1)).toEqual([5, { alpha: 75, offsetX: 0, offsetY: 0, scale: 100, tint: -1 }]);
        expect(slider).toHaveValue('75');

        fireEvent.change(slider, { target: { value: '12' } });
        expect(mocks.styleComposers).toHaveLength(1);
        fireEvent.pointerUp(slider);
        expect(mocks.styleComposers.at(-1)).toEqual([5, { alpha: 12, offsetX: 0, offsetY: 0, scale: 100, tint: -1 }]);

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__pill')).find((el) => el.textContent === 'Reset'));
        expect(mocks.styleComposers.at(-1)).toEqual([5, { alpha: 100, offsetX: 0, offsetY: 0, scale: 100, tint: -1 }]);
        expect(mocks.sendMessageComposer).toHaveBeenCalledTimes(3);
    });

    it('scales, nudges and tints the furni through the same style composer', () => {
        mocks.furniInfo = { ...floorFurni, isRoomOwner: true };
        mocks.customTint = 0xff4b4b;
        render(<BuildersToolView />);
        open();
        selectFurni();

        openTab('Misura');
        const slider = document.querySelector('.nitro-builders-tool__slider') as HTMLInputElement;

        expect(slider).toHaveValue('100');
        fireEvent.change(slider, { target: { value: '999' } });
        fireEvent.pointerUp(slider);
        expect(mocks.styleComposers.at(-1)).toEqual([5, { alpha: 100, offsetX: 0, offsetY: 0, scale: 300, tint: 0xff4b4b }]);

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__chip')).find((el) => el.textContent === '50%'));
        expect(mocks.styleComposers.at(-1)).toEqual([5, { alpha: 100, offsetX: 0, offsetY: 0, scale: 50, tint: 0xff4b4b }]);

        openTab('Casella');
        fireEvent.click(key('Su-destra (X -10%, Y -10%)'));
        expect(mocks.styleComposers.at(-1)).toEqual([5, { alpha: 100, offsetX: -10, offsetY: -10, scale: 50, tint: 0xff4b4b }]);

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__chip')).find((el) => el.textContent === '25%'));
        fireEvent.click(key('Sinistra (Y +25%)'));
        expect(mocks.styleComposers.at(-1)).toEqual([5, { alpha: 100, offsetX: -10, offsetY: 15, scale: 50, tint: 0xff4b4b }]);
        expect(document.querySelector('.nitro-builders-tool__offset-readout')).toHaveTextContent('X -10% · Y +15%');

        for (let i = 0; i < 5; i++) fireEvent.click(key('Sinistra (Y +25%)'));
        expect(mocks.styleComposers.at(-1)[1].offsetY).toBe(99);

        openTab('Colore');
        expect(document.querySelector('.nitro-builders-tool__swatch--active')).toHaveAttribute('aria-label', 'Rosso');
        expect(document.querySelector('.nitro-builders-tool__value')).toHaveTextContent('#ff4b4b');

        fireEvent.click(key('Blu'));
        expect(mocks.styleComposers.at(-1)[1].tint).toBe(0x4b7bff);

        const hex = key('Colore esadecimale') as HTMLInputElement;

        fireEvent.change(hex, { target: { value: '#00ff00' } });
        fireEvent.keyDown(hex, { key: 'Enter' });
        expect(mocks.styleComposers.at(-1)[1].tint).toBe(0x00ff00);

        fireEvent.change(hex, { target: { value: 'zzz' } });
        fireEvent.keyDown(hex, { key: 'Enter' });
        expect(mocks.styleComposers.at(-1)[1].tint).toBe(0x00ff00);

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__pill')).find((el) => el.textContent === 'Nessun colore'));
        expect(mocks.styleComposers.at(-1)[1].tint).toBe(-1);
        expect(document.querySelector('.nitro-builders-tool__value')).toHaveTextContent('Nessuno');
    });

    it('applies a style to the whole room with a mask of the changed fields only', () => {
        mocks.furniInfo = { ...floorFurni, isRoomOwner: true };
        render(<BuildersToolView />);
        open();
        selectFurni();

        expect(scopeOption('Tutta la stanza')).toBeUndefined();

        openTab('Colore');
        expect(scopeOption('Solo questo furni')).toHaveAttribute('aria-checked', 'true');
        fireEvent.click(scopeOption('Tutta la stanza'));
        expect(scopeOption('Tutta la stanza')).toHaveAttribute('aria-checked', 'true');
        expect(document.querySelector('.nitro-builders-tool__scope .nitro-builders-tool__note')).toHaveTextContent(
            'Ogni modifica vale per tutti i furni della stanza.'
        );

        fireEvent.click(key('Blu'));
        expect(mocks.roomStyleComposers.at(-1)).toEqual([8, { alpha: 100, offsetX: 0, offsetY: 0, scale: 100, tint: 0x4b7bff }]);
        expect(mocks.styleComposers).toHaveLength(0);

        openTab('Casella');
        expect(scopeOption('Tutta la stanza')).toHaveAttribute('aria-checked', 'true');
        fireEvent.click(key('Su (X -10%)'));
        expect(mocks.roomStyleComposers.at(-1)).toEqual([4, { alpha: 100, offsetX: -10, offsetY: 0, scale: 100, tint: 0x4b7bff }]);

        fireEvent.click(scopeOption('Solo questo furni'));
        fireEvent.click(key('Su (X -10%)'));
        expect(mocks.styleComposers.at(-1)).toEqual([5, { alpha: 100, offsetX: -20, offsetY: 0, scale: 100, tint: 0x4b7bff }]);
        expect(mocks.roomStyleComposers).toHaveLength(2);
    });

    it('sets and removes the avatar walk height of the furni tile', () => {
        mocks.furniInfo = { ...floorFurni, isRoomOwner: true };
        mocks.tileHeight = 1.5;
        render(<BuildersToolView />);
        open();
        selectFurni();
        openTab('Avatar');

        const input = key('Altezza Avatar') as HTMLInputElement;

        expect(input).toHaveValue(1.5);
        expect(document.querySelector('.nitro-builders-tool__value')).toHaveTextContent('Casella 3,4');

        fireEvent.change(input, { target: { value: '0.25' } });
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(mocks.walkComposers.at(-1)).toEqual([3, 4, 0.25]);

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__chip')).find((el) => el.textContent === '2'));
        expect(mocks.walkComposers.at(-1)).toEqual([3, 4, 2]);
        expect(input).toHaveValue(2);

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__pill')).find((el) => el.textContent === 'Elimina Altezza Avatar'));
        expect(mocks.walkComposers.at(-1)).toEqual([3, 4, -1]);
        expect(input).toHaveValue(2);
        expect(mocks.styleComposers).toHaveLength(0);
    });

    it('applies the avatar walk height to the whole room through its own composer', () => {
        mocks.furniInfo = { ...floorFurni, isRoomOwner: true };
        render(<BuildersToolView />);
        open();
        selectFurni();
        openTab('Avatar');

        expect(scopeOption('Solo questa casella')).toHaveAttribute('aria-checked', 'true');
        fireEvent.click(scopeOption('Tutta la stanza'));
        expect(document.querySelector('.nitro-builders-tool__value')).toHaveTextContent('Tutta la stanza');
        expect(document.querySelector('.nitro-builders-tool__scope .nitro-builders-tool__note')).toHaveTextContent('porta esclusa');

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__chip')).find((el) => el.textContent === '1.5'));
        expect(mocks.roomWalkComposers.at(-1)).toBe(1.5);
        expect(key('Altezza Avatar')).toHaveValue(1.5);

        fireEvent.click(Array.from(document.querySelectorAll('.nitro-builders-tool__pill')).find((el) => el.textContent === 'Elimina Altezza Avatar'));
        expect(mocks.roomWalkComposers.at(-1)).toBe(-1);
        expect(mocks.walkComposers).toHaveLength(0);

        openTab('Colore');
        expect(scopeOption('Solo questo furni')).not.toBeUndefined();
        expect(scopeOption('Tutta la stanza')).toHaveAttribute('aria-checked', 'true');
    });
});

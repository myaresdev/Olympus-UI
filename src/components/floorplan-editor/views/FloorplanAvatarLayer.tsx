import { FC, memo } from 'react';
import { FloorplanAvatar } from '../../../hooks/rooms/widgets/useFloorplanAvatars';
import { tileToScreen } from '../hooks/usePointerToTile';
import { AVATAR_MARKER_COLOR } from '../state/constants';
import { Tile } from '../state/types';
import { HEIGHT_LIFT } from './FloorplanTile';

type Props = {
    avatars: readonly FloorplanAvatar[];
    tiles: Tile[][];
};

const FloorplanAvatarLayerImpl: FC<Props> = ({ avatars, tiles }) => {
    if (!avatars.length) return null;

    return (
        <g data-testid="avatar-layer" pointerEvents="none">
            {avatars.map(({ id, row, col }) => {
                const tile = tiles[row]?.[col];
                const [cx, cyBase] = tileToScreen(row, col);
                const cy = cyBase - (tile && !tile.blocked ? tile.h : 0) * HEIGHT_LIFT;

                return (
                    <g key={id} data-testid="avatar-marker" data-row={row} data-col={col} className="nitro-floorplan-editor__avatar" style={{ transform: `translate(${cx}px, ${cy}px)` }}>
                        <ellipse cx={0} cy={0} rx={7} ry={3.5} fill="rgba(16, 24, 40, 0.35)" />
                        <path d="M -5 0 L -6 -10 Q -6 -15 0 -15 Q 6 -15 6 -10 L 5 0 Z" fill={AVATAR_MARKER_COLOR} stroke="#7c2d12" strokeWidth={1} />
                        <circle cx={0} cy={-20} r={6.5} fill={AVATAR_MARKER_COLOR} stroke="#7c2d12" strokeWidth={1} />
                    </g>
                );
            })}
        </g>
    );
};

export const FloorplanAvatarLayer = memo(FloorplanAvatarLayerImpl);

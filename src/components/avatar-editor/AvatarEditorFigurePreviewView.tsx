import { AvatarDirectionAngle } from '@olympus/renderer';
import { CSSProperties, FC, useEffect, useRef, useState } from 'react';
import { FaRedo } from 'react-icons/fa';
import { LayoutAvatarImageView } from '../../common';
import stageRoom from '../../assets/images/avatareditor/stage-room.webp';
import { useAvatarEditor, useDevicePixelRatio } from '../../hooks';
import { AvatarEditorText } from './AvatarEditorLabels';
import { getStageFigureDevicePixels, getStageFigureMaxHeight } from './AvatarEditorStageScale';

const DEFAULT_DIRECTION: number = 4;
const DIRECTIONS = Array.from({ length: AvatarDirectionAngle.MAX_DIRECTION + 1 }, (_, index) => index);

export const AvatarEditorFigurePreviewView: FC<{}> = (props) => {
    const [direction, setDirection] = useState<number>(DEFAULT_DIRECTION);
    const [stageHeight, setStageHeight] = useState<number>(0);
    const stageRef = useRef<HTMLDivElement>(null);
    const { getFigureString = null, gender = 'M' } = useAvatarEditor();
    const devicePixelRatio = useDevicePixelRatio() || 1;
    const figurePixels = getStageFigureDevicePixels(devicePixelRatio, getStageFigureMaxHeight(stageHeight));
    const figureScale = figurePixels / devicePixelRatio;

    // A short window shrinks the stage (container query); the figure steps down to fit it.
    useEffect(() => {
        const stage = stageRef.current;

        if (!stage || (typeof ResizeObserver === 'undefined')) return;

        const observer = new ResizeObserver((entries) => setStageHeight(entries[0]?.contentRect.height ?? 0));

        observer.observe(stage);

        return () => observer.disconnect();
    }, []);

    const rotateFigure = (newDirection: number) => {
        if (newDirection < AvatarDirectionAngle.MIN_DIRECTION) {
            newDirection = AvatarDirectionAngle.MAX_DIRECTION + (newDirection + 1);
        }

        if (newDirection > AvatarDirectionAngle.MAX_DIRECTION) {
            newDirection -= AvatarDirectionAngle.MAX_DIRECTION + 1;
        }

        setDirection(newDirection);
    };

    return (
        <div className="nitro-avatar-editor__preview">
            <div ref={stageRef} className="nitro-avatar-editor__stage">
                <img alt="" className="nitro-avatar-editor__stage-room" draggable={false} src={stageRoom} />
                <div className="nitro-avatar-editor__stage-podium" />
                <div className="nitro-avatar-editor__stage-figure" style={{ '--ae-figure-scale': figureScale } as CSSProperties}>
                    <LayoutAvatarImageView direction={direction} figure={getFigureString} gender={gender} pixelScale={figurePixels} />
                </div>
                <button
                    type="button"
                    className="nitro-avatar-editor__rotate"
                    aria-label={AvatarEditorText('avatareditor.rotate', 'Ruota')}
                    title={AvatarEditorText('avatareditor.rotate', 'Ruota')}
                    onClick={() => rotateFigure(direction + 1)}
                >
                    <FaRedo />
                </button>
            </div>
            <div className="nitro-avatar-editor__dots" role="tablist" aria-label={AvatarEditorText('avatareditor.direction', 'Direzione')}>
                {DIRECTIONS.map((value) => (
                    <button
                        key={value}
                        type="button"
                        role="tab"
                        aria-selected={value === direction}
                        className={`nitro-avatar-editor__dot${value === direction ? ' is-active' : ''}`}
                        onClick={() => setDirection(value)}
                    />
                ))}
            </div>
        </div>
    );
};

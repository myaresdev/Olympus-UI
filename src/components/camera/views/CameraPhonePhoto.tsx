import { CSSProperties, FC, PropsWithChildren, RefObject, useEffect, useRef } from 'react';
import { paintRoomPhoto } from '../../../api';
import { CAPTURE_SIZE } from '../../../common/phone/pearPhoneShape';

export interface CameraPhonePhotoProps {
    src: string;
    frameBox: CSSProperties;
    photoStyle: CSSProperties;
    devicePixelRatio: number;
    boxRef?: RefObject<HTMLDivElement>;
    onClick?: () => void;
    onLoad?: () => void;
    onError?: () => void;
}

/** The photograph at room scale through the frame, painted like the room itself (see paintRoomPhoto). */
export const CameraPhonePhoto: FC<PropsWithChildren<CameraPhonePhotoProps>> = (props) => {
    const { src = '', frameBox, photoStyle, devicePixelRatio = 1, boxRef = null, onClick = null, onLoad = null, onError = null, children = null } = props;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const callbacksRef = useRef({ onLoad, onError });

    callbacksRef.current = { onLoad, onError };

    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas || !src) return;

        let cancelled = false;
        const image = new Image();

        image.onload = () => {
            if (cancelled) return;

            paintRoomPhoto(canvas, image, CAPTURE_SIZE, devicePixelRatio);
            callbacksRef.current.onLoad?.();
        };
        image.onerror = () => {
            if (!cancelled) callbacksRef.current.onError?.();
        };
        image.src = src;

        return () => {
            cancelled = true;
        };
    }, [src, devicePixelRatio]);

    return (
        <div ref={boxRef} className="nitro-camera-phone__photo" style={frameBox} onClick={onClick}>
            <canvas ref={canvasRef} style={photoStyle} />
            {children}
        </div>
    );
};

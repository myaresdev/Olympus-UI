import { FC, SyntheticEvent } from 'react';

export interface LoginBackdropImages {
    background?: string;
    sun?: string;
    drape?: string;
    left?: string;
    rightRepeat?: string;
    right?: string;
}

const hideBrokenLayer = (event: SyntheticEvent<HTMLImageElement>) => {
    event.currentTarget.hidden = true;
};

export const LoginBackdrop: FC<LoginBackdropImages> = ({ background, sun, drape, left, rightRepeat, right }) => (
    <div className="login-backdrop">
        {background ? (
            <img className="login-background login-layer login-layer-img" src={background} alt="" draggable={false} onError={hideBrokenLayer} />
        ) : null}
        {sun ? <img className="login-sun login-layer login-layer-img" src={sun} alt="" draggable={false} onError={hideBrokenLayer} /> : null}
        {drape ? <img className="login-drape login-layer login-layer-img" src={drape} alt="" draggable={false} onError={hideBrokenLayer} /> : null}
        {left ? <img className="login-left login-layer login-layer-img" src={left} alt="" draggable={false} onError={hideBrokenLayer} /> : null}
        {rightRepeat ? <div className="login-right-repeat login-layer" style={{ backgroundImage: `url(${rightRepeat})` }} /> : null}
        {right ? <img className="login-right login-layer login-layer-img" src={right} alt="" draggable={false} onError={hideBrokenLayer} /> : null}
    </div>
);

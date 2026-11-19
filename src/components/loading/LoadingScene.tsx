import { CSSProperties, FC } from 'react';
import cityCenter from '@/assets/images/loading/city-center.webp';
import cityLeft from '@/assets/images/loading/city-left.webp';
import cityRight from '@/assets/images/loading/city-right.webp';
import cityTower from '@/assets/images/loading/city-tower.webp';
import olympusLogo from '@/assets/images/loading/olympus-logo.webp';
import skyBalloonBlue from '@/assets/images/loading/sky/balloon-blue.webp';
import skyBalloonCoral from '@/assets/images/loading/sky/balloon-coral.webp';
import skyBalloonYellow from '@/assets/images/loading/sky/balloon-yellow.webp';
import skyBlimp from '@/assets/images/loading/sky/blimp.webp';
import skyCloudL from '@/assets/images/loading/sky/cloud-l.webp';
import skyCloudM from '@/assets/images/loading/sky/cloud-m.webp';
import skyCloudS from '@/assets/images/loading/sky/cloud-s.webp';
import skyCloudXl from '@/assets/images/loading/sky/cloud-xl.webp';
import skyMoon from '@/assets/images/loading/sky/moon.webp';
import skyPlane from '@/assets/images/loading/sky/plane.webp';
import vignetteLeft from '@/assets/images/loading/vignette-left.webp';
import vignetteRight from '@/assets/images/loading/vignette-right.webp';

// The part of the loading screen that does not depend on the load. Besides the
// client, scripts/prerender-loading.mjs renders it at build time into the
// shipped index.html, so the first paint already shows the whole scene while
// the bundle downloads. Keep it free of runtime dependencies (configuration,
// window, renderer) or that step breaks.

const CITY_PANELS = [
    { src: cityLeft, className: 'nitro-loading__city-side nitro-loading__city-side--left' },
    { src: cityCenter, className: 'nitro-loading__city-center' },
    { src: cityRight, className: 'nitro-loading__city-side nitro-loading__city-side--right' }
];

// Odd count: the middle loop's centre panel lands on the page axis, and three
// loops of three 3:2 panels cover any realistic viewport width.
const CITY_LOOPS = 3;

// The left and centre panels end on two different cut towers, so every loop
// gets a full tower drawn over that seam: --tower-seam counts the panels
// before it (1 in the first loop, 4 in the second...) and the CSS turns that
// into the seam's x from the strip's start.
const towerStyle = (loop: number): CSSProperties => ({ '--tower-seam': loop * CITY_PANELS.length + 1 }) as CSSProperties;

// Sky sprites, in drawing order. x is a share of the viewport width, y a share
// of the free sky above the city, both pointing at the sprite's centre; h is
// the sprite's native height over the 1024px city panel, so its pixels stay
// as big as the city's at any viewport. Positions live only here.
type SkySprite = { src: string; x: number; y: number; h: number; hideNarrow?: boolean; glow?: boolean };

const SKY_SPRITES: SkySprite[] = [
    { src: skyMoon, x: 82, y: 0.37, h: 0.34, glow: true },
    { src: skyCloudL, x: 37, y: 0.44, h: 0.23 },
    { src: skyCloudXl, x: 13, y: 0.67, h: 0.27 },
    { src: skyCloudL, x: 76, y: 0.52, h: 0.23 },
    { src: skyCloudS, x: 86, y: 0.54, h: 0.17, hideNarrow: true },
    { src: skyCloudM, x: 60, y: 0.77, h: 0.22 },
    { src: skyCloudS, x: 94, y: 0.85, h: 0.17, hideNarrow: true },
    { src: skyBlimp, x: 24, y: 0.39, h: 0.23, hideNarrow: true },
    { src: skyPlane, x: 63, y: 0.24, h: 0.17, hideNarrow: true },
    { src: skyBalloonCoral, x: 50, y: 0.28, h: 0.26 },
    { src: skyBalloonYellow, x: 70, y: 0.92, h: 0.3 },
    { src: skyBalloonBlue, x: 92, y: 0.88, h: 0.32 }
];

const skySpriteStyle = (sprite: SkySprite): CSSProperties =>
    ({
        '--sx': `${sprite.x}%`,
        '--sy': `calc((100vh - var(--loading-city-h)) * ${sprite.y})`,
        '--sh': `calc(var(--loading-city-h) * ${sprite.h})`
    }) as CSSProperties;

export const LoadingScene: FC = () => (
    <>
        <div className="nitro-loading__sky" aria-hidden="true">
            {SKY_SPRITES.map((sprite, index) => (
                <img
                    key={index}
                    src={sprite.src}
                    alt=""
                    draggable={false}
                    className={`nitro-loading__sprite${sprite.hideNarrow ? ' nitro-loading__sprite--hide-narrow' : ''}${sprite.glow ? ' nitro-loading__sprite--glow' : ''}`}
                    style={skySpriteStyle(sprite)}
                />
            ))}
        </div>
        <div className="nitro-loading__skyline" aria-hidden="true" />
        <div className="nitro-loading__city" aria-hidden="true">
            {Array.from({ length: CITY_LOOPS }, (_, loop) => [
                ...CITY_PANELS.map((panel, index) => <img key={`${loop}-${index}`} src={panel.src} alt="" draggable={false} className={panel.className} />),
                <img key={`${loop}-tower`} src={cityTower} alt="" draggable={false} className="nitro-loading__city-tower" style={towerStyle(loop)} />
            ])}
        </div>
        <div className="nitro-loading__vignette" aria-hidden="true">
            <img src={vignetteLeft} alt="" draggable={false} className="nitro-loading__vignette-img nitro-loading__vignette-img--left" />
            <img src={vignetteRight} alt="" draggable={false} className="nitro-loading__vignette-img nitro-loading__vignette-img--right" />
        </div>
        <div className="nitro-loading__ground" aria-hidden="true" />
    </>
);

interface LoadingLogoProps {
    src?: string;
    message?: string;
}

export const LoadingLogo: FC<LoadingLogoProps> = ({ src = olympusLogo, message = '' }) => (
    <div className="nitro-loading__logo">
        <img src={src} alt="" draggable={false} />
        {message.length ? <div className="nitro-loading__message">{message}</div> : null}
    </div>
);

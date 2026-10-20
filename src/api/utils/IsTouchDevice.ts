export const IsTouchDevice = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse), (hover: none)').matches;

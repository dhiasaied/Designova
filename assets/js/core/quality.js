// Picks a rendering budget from what the device tells us about itself.
const media = (query) => window.matchMedia(query).matches;

export const reducedMotion = media('(prefers-reduced-motion: reduce)');
export const coarsePointer = media('(pointer: coarse)');

const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 700;
const fewCores = (navigator.hardwareConcurrency || 4) <= 4;

export const tier = smallScreen || (coarsePointer && fewCores) ? 'low' : fewCores ? 'medium' : 'high';

export const quality = {
    high: { pixelRatio: 1.75, texture: 1024, shadow: 1536, pile: 26, detail: 1 },
    medium: { pixelRatio: 1.5, texture: 1024, shadow: 1024, pile: 20, detail: 0.8 },
    low: { pixelRatio: 1.75, texture: 640, shadow: 1024, pile: 13, detail: 0.6 },
}[tier];

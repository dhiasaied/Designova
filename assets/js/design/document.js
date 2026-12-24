// Pure helpers that return new documents. Nothing here touches the page.
import { catalogue } from '../core/catalogue.js';
import { formatOf, heightOf } from './render.js';

export const clone = (doc) => structuredClone(doc);

export const blankDocument = (format = 'poster') => ({
    format,
    palette: [...catalogue.palettes[0].colours],
    elements: [],
});

export const withPalette = (doc, palette) => ({ ...doc, palette: [...palette] });

/**
 * Moves a design to another format. Full-bleed shapes stretch with the page;
 * everything else keeps its proportions, is scaled as one group, and is then
 * spread along the longer direction so the page does not look half empty.
 */
export function resizeDocument(doc, format) {
    if (doc.format === format) return clone(doc);
    const from = formatOf(doc);
    const to = catalogue.formats[format];
    const ratioX = to.width / from.width;
    const ratioY = to.height / from.height;
    const scale = Math.min(ratioX, ratioY) * (1 + 0.22 * (1 - Math.min(ratioX, ratioY) / Math.max(ratioX, ratioY)));
    const fit = Math.min(scale, Math.max(ratioX, ratioY));
    const spread = (ratio) => fit + (ratio - fit) * 0.72;

    const margin = to.width * 0.065;
    const elements = doc.elements.map((element) => {
        const height = heightOf(element);
        if (element.bleed) {
            return { ...element, x: element.x * ratioX, y: element.y * ratioY, w: element.w * ratioX, h: element.h * ratioY };
        }
        // What had a margin before keeps one, so text never ends up against the edge.
        const clearLeft = element.x > from.width * 0.03;
        const clearRight = element.x + element.w < from.width * 0.97;
        const size = clearLeft && clearRight ? Math.min(fit, (to.width - margin * 2) / element.w) : fit;
        const w = element.w * size;
        const next = {
            ...element,
            w,
            x: to.width / 2 + (element.x + element.w / 2 - from.width / 2) * spread(ratioX) - w / 2,
            y: to.height / 2 + (element.y + height / 2 - from.height / 2) * spread(ratioY) - (height * size) / 2,
        };
        if (clearRight) next.x = Math.min(next.x, to.width - margin - w);
        if (clearLeft) next.x = Math.max(next.x, margin);
        if (element.type === 'text') next.size = element.size * size;
        else next.h = element.h * size;
        return next;
    });
    return { ...doc, palette: [...doc.palette], format, elements };
}

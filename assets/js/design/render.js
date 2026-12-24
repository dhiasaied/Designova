// Draws a design document on a 2D canvas. The editor, the thumbnails, the PNG
// export and every 3D surface use this one renderer, so they always agree.
import { catalogue } from '../core/catalogue.js';
import { shapes } from './shapes.js';

const FALLBACK = '"Onest", sans-serif';
const scratch = document.createElement('canvas').getContext('2d');

export const formatOf = (doc) => catalogue.formats[doc.format];

export function fontString(element, size = element.size) {
    const font = catalogue.fonts[element.font];
    const weight = font.variable ? element.weight ?? 400 : 400;
    return `${font.italic ? 'italic ' : ''}${weight} ${size}px "${font.family}", ${FALLBACK}`;
}

const applyFont = (ctx, element) => {
    ctx.font = fontString(element);
    ctx.letterSpacing = `${(element.track ?? 0) * element.size}px`;
};

/** Splits a text element into lines: explicit breaks first, then word wrap. */
export function textLines(element) {
    applyFont(scratch, element);
    const lines = [];
    for (const paragraph of element.text.split('\n')) {
        let line = '';
        for (const word of paragraph.split(' ')) {
            const next = line === '' ? word : `${line} ${word}`;
            if (line !== '' && scratch.measureText(next).width > element.w) {
                lines.push(line);
                line = word;
            } else {
                line = next;
            }
        }
        lines.push(line);
    }
    return lines;
}

export const heightOf = (element) =>
    element.type === 'text' ? textLines(element).length * element.size * (element.line ?? 1.1) : element.h;

export function drawElement(ctx, element, palette) {
    const h = heightOf(element);
    ctx.save();
    ctx.globalAlpha *= element.opacity ?? 1;
    ctx.translate(element.x + element.w / 2, element.y + h / 2);
    ctx.rotate(((element.rotation ?? 0) * Math.PI) / 180);
    ctx.translate(-element.w / 2, -h / 2);
    ctx.fillStyle = palette[element.fill];
    if (element.type === 'shape') {
        ctx.beginPath();
        shapes[element.shape](ctx, element.w, h);
        ctx.fill();
    } else {
        applyFont(ctx, element);
        ctx.textAlign = element.align ?? 'left';
        ctx.textBaseline = 'alphabetic';
        const x = { left: 0, center: element.w / 2, right: element.w }[ctx.textAlign];
        const step = element.size * (element.line ?? 1.1);
        textLines(element).forEach((line, index) => ctx.fillText(line, x, (index + 0.5) * step + element.size * 0.355));
    }
    ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{format: string, palette: string[], elements: object[]}} doc
 * @param {{width: number, background?: boolean, skip?: object, only?: object[]}} options
 */
export function drawDocument(ctx, doc, { width, background = true, skip = null, only = doc.elements }) {
    const format = formatOf(doc);
    const scale = width / format.width;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, format.width, format.height);
    ctx.clip();
    if (background) {
        ctx.fillStyle = doc.palette[0];
        ctx.fillRect(0, 0, format.width, format.height);
    } else {
        ctx.clearRect(0, 0, format.width, format.height);
    }
    for (const element of only) if (element !== skip) drawElement(ctx, element, doc.palette);
    ctx.restore();
}

/** Renders a whole document into a canvas whose longer side is `size` pixels. */
export function toCanvas(doc, size, options = {}, canvas = document.createElement('canvas')) {
    const { width, height } = formatOf(doc);
    const scale = size / Math.max(width, height);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    drawDocument(canvas.getContext('2d'), doc, { ...options, width: canvas.width });
    return canvas;
}

/** Canvas text silently falls back when a font is not loaded yet, so load them first. */
export function loadFonts(keys = Object.keys(catalogue.fonts)) {
    return Promise.all(keys.flatMap((font) => {
        const weights = catalogue.fonts[font].variable ? [400, 700] : [400];
        return weights.map((weight) => document.fonts.load(fontString({ font, weight, size: 40 })).catch(() => []));
    }));
}

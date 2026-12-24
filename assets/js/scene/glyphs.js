// Turns any character of any loaded web font into a real 3D solid: the glyph is
// drawn on a small canvas, its outline is traced with marching squares, and the
// outline is extruded.
import * as THREE from 'three';
import { solid } from './geometry.js';

const SIZE = 120;
const PAD = 24;
const cache = new Map();

function rasterise(character, font) {
    const canvas = document.createElement('canvas');
    let ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.font = font(SIZE);
    const advance = Math.max(8, ctx.measureText(character).width);
    canvas.width = Math.ceil(advance) + PAD * 2;
    canvas.height = Math.ceil(SIZE * 1.5);
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.font = font(SIZE);
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(character, PAD, SIZE * 1.08);
    return { pixels: ctx.getImageData(0, 0, canvas.width, canvas.height), advance };
}

/** Marching squares with linear interpolation. Returns closed loops of [x, y]. */
function trace({ data, width, height }) {
    const at = (x, y) => data[(y * width + x) * 4 + 3] / 255 - 0.5;
    const next = new Map();
    const points = new Map();
    for (let y = 0; y < height - 1; y += 1) {
        for (let x = 0; x < width - 1; x += 1) {
            const [a, b, c, d] = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)];
            const code = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
            if (code === 0 || code === 15) continue;
            const edges = {
                top: [`h${x},${y}`, () => [x + a / (a - b), y]],
                right: [`v${x + 1},${y}`, () => [x + 1, y + b / (b - c)]],
                bottom: [`h${x},${y + 1}`, () => [x + d / (d - c), y + 1]],
                left: [`v${x},${y}`, () => [x, y + a / (a - d)]],
            };
            // Directed so that the filled side always stays on the same hand.
            const table = {
                1: ['left', 'bottom'], 2: ['bottom', 'right'], 3: ['left', 'right'], 4: ['right', 'top'],
                5: ['left', 'top', 'right', 'bottom'], 6: ['bottom', 'top'], 7: ['left', 'top'], 8: ['top', 'left'],
                9: ['top', 'bottom'], 10: ['top', 'right', 'bottom', 'left'], 11: ['top', 'right'], 12: ['right', 'left'],
                13: ['right', 'bottom'], 14: ['bottom', 'left'],
            }[code];
            for (let i = 0; i < table.length; i += 2) {
                const [from, to] = [edges[table[i]], edges[table[i + 1]]];
                points.set(from[0], from[1]());
                points.set(to[0], to[1]());
                next.set(from[0], to[0]);
            }
        }
    }
    const loops = [];
    while (next.size) {
        const [start] = next.keys();
        const loop = [];
        let key = start;
        while (next.has(key)) {
            loop.push(points.get(key));
            const following = next.get(key);
            next.delete(key);
            key = following;
        }
        if (loop.length > 8) loops.push(loop);
    }
    return loops;
}

/** Ramer–Douglas–Peucker, to turn hundreds of pixel steps into a few dozen points. */
function simplify(points, tolerance) {
    if (points.length < 3) return points;
    const [first, last] = [points[0], points.at(-1)];
    const [dx, dy] = [last[0] - first[0], last[1] - first[1]];
    const length = Math.hypot(dx, dy);
    let [furthest, index] = [0, 0];
    for (let i = 1; i < points.length - 1; i += 1) {
        const [px, py] = [points[i][0] - first[0], points[i][1] - first[1]];
        const distance = length < 1e-6 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / length;
        if (distance > furthest) [furthest, index] = [distance, i];
    }
    if (furthest <= tolerance) return [first, last];
    return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

const contains = (loop, [x, y]) => {
    let inside = false;
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i, i += 1) {
        const [[ax, ay], [bx, by]] = [loop[i], loop[j]];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
};

/** @returns {{geometry: THREE.BufferGeometry|null, advance: number}} one unit is one font size */
export function glyph(character, font, depth = 0.34) {
    const key = `${font(10)}|${character}`;
    if (cache.has(key)) return cache.get(key);
    const { pixels, advance } = rasterise(character, font);
    const loops = trace(pixels).map((loop) => simplify([...loop, loop[0]], 0.32).slice(0, -1)).filter((loop) => loop.length > 2);
    const depthOf = loops.map((loop, i) => loops.filter((other, j) => j !== i && contains(other, loop[0])).length);
    const toUnits = ([x, y]) => new THREE.Vector2((x - PAD - advance / 2) / SIZE, (SIZE * 1.08 - y) / SIZE);
    const shapes = [];
    loops.forEach((loop, i) => {
        if (depthOf[i] % 2) return;
        const shape = new THREE.Shape(loop.map(toUnits));
        loops.forEach((hole, j) => {
            if (depthOf[j] === depthOf[i] + 1 && contains(loop, hole[0])) shape.holes.push(new THREE.Path(hole.map(toUnits)));
        });
        shapes.push(shape);
    });
    const result = {
        geometry: shapes.length ? solid(shapes, depth, { bevel: 0.022, segments: 3, curve: 1 }) : null,
        advance: advance / SIZE,
    };
    cache.set(key, result);
    return result;
}

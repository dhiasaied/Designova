import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { toCanvas } from '../design/render.js';

/** Turns a design document into a texture. Pass the old texture to redraw it in place. */
export function designTexture(doc, { size = quality.texture, ...options } = {}, previous = null) {
    const canvas = toCanvas(doc, size, options, previous?.image);
    if (previous) {
        // dispose() lets the new canvas have different dimensions.
        previous.dispose();
        previous.needsUpdate = true;
        return previous;
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

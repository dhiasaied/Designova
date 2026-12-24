// Tracks one pointer over an element in the coordinates Three.js raycasting expects.
import * as THREE from 'three';

export class Pointer {
    constructor(element, { onDown, onMove, onUp, onTap, onLeave } = {}) {
        this.element = element;
        this.ndc = new THREE.Vector2(0, 0);
        this.inside = false;
        this.down = false;
        this.delta = new THREE.Vector2();
        let start = null;

        element.addEventListener('pointermove', (event) => {
            this.read(event);
            this.inside = true;
            if (this.down && start) start.travel += Math.abs(event.movementX) + Math.abs(event.movementY);
            onMove?.(event);
        });
        element.addEventListener('pointerdown', (event) => {
            if (event.button !== 0) return;
            this.read(event);
            this.inside = true;
            this.down = true;
            start = { travel: 0 };
            if (onDown?.(event) !== false && event.pointerType === 'mouse') element.setPointerCapture(event.pointerId);
        });
        const release = (event) => {
            if (!this.down) return;
            this.down = false;
            onUp?.(event);
            if (event.type === 'pointerup' && start && start.travel < 8) onTap?.(event);
            start = null;
        };
        element.addEventListener('pointerup', release);
        element.addEventListener('pointercancel', (event) => {
            release(event);
            this.inside = false;
        });
        element.addEventListener('pointerleave', () => {
            this.inside = false;
            onLeave?.();
        });
    }

    read(event) {
        const rect = this.element.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const y = 1 - ((event.clientY - rect.top) / rect.height) * 2;
        this.delta.set(x - this.ndc.x, y - this.ndc.y);
        this.ndc.set(x, y);
    }
}

const raycaster = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

/** Where the pointer meets the plane z = depth. */
export function pointOnPlane(ndc, camera, depth = 0, target = new THREE.Vector3()) {
    raycaster.setFromCamera(ndc, camera);
    plane.constant = -depth;
    return raycaster.ray.intersectPlane(plane, target) ?? target;
}

export function pick(ndc, camera, objects) {
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects(objects, true)[0] ?? null;
}

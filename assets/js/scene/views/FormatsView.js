// One design flips over and comes back laid out for another format.
import * as THREE from 'three';
import gsap from 'gsap';
import { catalogue, templateBySlug } from '../../core/catalogue.js';
import { quality } from '../../core/quality.js';
import { resizeDocument } from '../../design/document.js';
import { addLights, gloss, shadowCatcher } from '../materials.js';
import { slab } from '../geometry.js';
import { designTexture } from '../textures.js';
import { Pointer } from '../pointer.js';

const TEMPLATE = 'thank-you';

const sizeOf = (format) => {
    const { width, height } = catalogue.formats[format];
    const scale = 3.3 / Math.sqrt(width * height);
    return { w: width * scale, h: height * scale };
};

export class FormatsView {
    constructor(element, format = 'square') {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 60);
        addLights(this.scene, { position: [-4, 6, 9], extent: 5, size: quality.shadow, softness: 8 });
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), shadowCatcher(0.24, '#4a0050'));
        wall.position.z = -1.1;
        wall.receiveShadow = true;
        this.scene.add(wall);

        this.format = format;
        this.size = sizeOf(format);
        this.group = new THREE.Group();
        this.face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }));
        this.body = new THREE.Mesh(new THREE.BufferGeometry(), gloss('#ffffff', 0.4));
        this.body.castShadow = true;
        this.handles = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
            const handle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), gloss('#ffffff', 0.2));
            handle.castShadow = true;
            handle.userData.corner = [x, y];
            this.group.add(handle);
            return handle;
        });
        this.group.add(this.face, this.body);
        this.scene.add(this.group);
        this.flip = { angle: 0 };
        this.moving = 1;
        this.shape();
        this.pointer = new Pointer(element, { onMove: () => this.wake(0.8), onLeave: () => this.wake(1) });
    }

    paint() {
        this.face.material.map = designTexture(resizeDocument(templateBySlug(TEMPLATE).document, this.format), {}, this.face.material.map);
        this.face.material.needsUpdate = true;
        this.wake();
    }

    shape() {
        const { w, h } = this.size;
        this.body.geometry.dispose();
        this.body.geometry = slab(w + 0.12, h + 0.12, 0.1, 0.06, 0.03);
        this.face.scale.set(w, h, 1);
        this.face.position.z = 0.056;
        for (const handle of this.handles) {
            const [x, y] = handle.userData.corner;
            handle.position.set((x * (w + 0.12)) / 2, (y * (h + 0.12)) / 2, 0.08);
        }
    }

    setFormat(format) {
        if (format === this.format) return;
        this.format = format;
        const next = sizeOf(format);
        let painted = false;
        this.wake(1.7);
        gsap.killTweensOf([this.flip, this.size]);
        gsap.to(this.size, { ...next, duration: 0.9, ease: 'power3.inOut', onUpdate: () => this.shape() });
        gsap.fromTo(this.flip, { angle: 0 }, {
            angle: Math.PI * 2, duration: 1.1, ease: 'power2.inOut',
            // Swap the artwork while the back of the board faces the viewer.
            onUpdate: () => {
                if (!painted && this.flip.angle > Math.PI * 0.75) {
                    painted = true;
                    this.paint();
                }
            },
            onComplete: () => { this.flip.angle = 0; },
        });
    }

    wake(seconds = 1) {
        this.moving = Math.max(this.moving, seconds);
    }

    resize(width, height) {
        const need = Math.max(5.3, 4.9 / (width / height));
        this.camera.position.set(0, 0, need / 2 / Math.tan((12 * Math.PI) / 180));
        this.wake(0.3);
    }

    update(delta) {
        const lean = this.pointer.inside ? this.pointer.ndc : { x: -0.35, y: 0.2 };
        this.lean ??= { x: -0.1, y: 0 };
        this.lean.x += (lean.x * 0.4 - this.lean.x) * Math.min(1, delta * 6);
        this.lean.y += (-lean.y * 0.25 - this.lean.y) * Math.min(1, delta * 6);
        this.group.rotation.set(this.lean.y, this.lean.x + this.flip.angle, 0);
        if (this.moving <= 0) return false;
        this.moving -= delta;
        return true;
    }
}

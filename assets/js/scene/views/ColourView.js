// Five swatches fan out in front of a poster and recolour it.
import * as THREE from 'three';
import gsap from 'gsap';
import { templateBySlug } from '../../core/catalogue.js';
import { quality } from '../../core/quality.js';
import { withPalette } from '../../design/document.js';
import { addLights, gloss, metal } from '../materials.js';
import { slab } from '../geometry.js';
import { designTexture } from '../textures.js';
import { Pointer } from '../pointer.js';

const TEMPLATE = 'loud-colour';

export class ColourView {
    constructor(element, palette) {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 60);
        addLights(this.scene, { position: [-3, 6, 10], extent: 4.5, size: quality.shadow, softness: 6 });
        this.palette = palette;
        this.moving = 2;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.poster = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.6), new THREE.MeshStandardMaterial({ roughness: 0.75 }));
        this.poster.receiveShadow = true;
        const board = new THREE.Mesh(slab(2.82, 3.72, 0.1, 0.06, 0.03), gloss('#ffffff', 0.4));
        board.position.z = -0.056;
        board.castShadow = true;
        this.sheet = new THREE.Group();
        this.sheet.add(this.poster, board);
        this.sheet.position.set(0, 0.55, -0.4);
        this.sheet.rotation.set(-0.08, 0.16, 0.05);
        this.group.add(this.sheet);

        this.fan = { open: 1 };
        this.blades = palette.map((colour, index) => {
            const blade = new THREE.Group();
            const card = new THREE.Mesh(slab(0.92, 2.1, 0.05, 0.12, 0.02), gloss('#ffffff', 0.3));
            card.position.y = 0.95;
            const chip = new THREE.Mesh(slab(0.78, 1.5, 0.03, 0.08, 0.01), new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.3, clearcoat: 0.6 }));
            chip.position.set(0, 1.16, 0.026);
            for (const mesh of [card, chip]) {
                mesh.castShadow = true;
                mesh.receiveShadow = true;
            }
            blade.add(card, chip);
            blade.position.set(0, -2.35, 0.5 + index * 0.07);
            blade.userData.chip = chip;
            this.group.add(blade);
            return blade;
        });
        const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 28), metal('#e4e2f0'));
        rivet.rotation.x = Math.PI / 2;
        rivet.position.set(0, -2.35, 0.68);
        this.group.add(rivet);

        this.pointer = new Pointer(element, { onMove: () => this.wake(0.8), onLeave: () => this.wake(1) });
    }

    paint() {
        this.poster.material.map = designTexture(withPalette(templateBySlug(TEMPLATE).document, this.palette));
        this.poster.material.needsUpdate = true;
        this.wake();
    }

    wake(seconds = 1) {
        this.moving = Math.max(this.moving, seconds);
    }

    setPalette(palette) {
        this.palette = palette;
        this.wake(2.2);
        gsap.timeline({ defaults: { overwrite: 'auto' } })
            .to(this.fan, { open: 0, duration: 0.32, ease: 'power3.in' })
            .add(() => {
                this.poster.material.map = designTexture(withPalette(templateBySlug(TEMPLATE).document, this.palette), {}, this.poster.material.map);
                this.blades.forEach((blade, i) => blade.userData.chip.material.color.set(this.palette[i]));
            })
            .to(this.fan, { open: 1, duration: 1.1, ease: 'elastic.out(1, 0.55)' })
            .fromTo(this.sheet.scale, { x: 0.94, y: 0.94 }, { x: 1, y: 1, duration: 0.9, ease: 'elastic.out(1, 0.5)' }, '<');
    }

    resize(width, height) {
        const need = Math.max(6.4, 4.5 / (width / height));
        this.camera.position.set(0, -0.35, need / 2 / Math.tan((12 * Math.PI) / 180));
        this.wake(0.3);
    }

    update(delta) {
        const lean = this.pointer.inside ? this.pointer.ndc : { x: 0, y: 0 };
        this.group.rotation.y += (lean.x * 0.28 - this.group.rotation.y) * Math.min(1, delta * 6);
        this.group.rotation.x += (-lean.y * 0.12 - this.group.rotation.x) * Math.min(1, delta * 6);
        this.blades.forEach((blade, i) => { blade.rotation.z = (2 - i) * 0.36 * this.fan.open; });
        if (this.moving <= 0) return false;
        this.moving -= delta;
        return true;
    }
}

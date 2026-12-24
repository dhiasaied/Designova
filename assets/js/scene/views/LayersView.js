// A real template pulled apart: every sheet is one group of its elements.
import * as THREE from 'three';
import gsap from 'gsap';
import { templateBySlug } from '../../core/catalogue.js';
import { quality } from '../../core/quality.js';
import { addLights, gloss } from '../materials.js';
import { slab } from '../geometry.js';
import { designTexture } from '../textures.js';
import { Pointer, pick } from '../pointer.js';

const TEMPLATE = 'slow-sunday';
const SHEETS = [
    { name: 'Paper', elements: null },
    { name: 'Plate', elements: [0] },
    { name: 'Egg', elements: [1, 2] },
    { name: 'Headline', elements: [3] },
    { name: 'Details', elements: [4, 5] },
];

export class LayersView {
    constructor(element, { onHover } = {}) {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 60);
        addLights(this.scene, { position: [-3, 7, 10], extent: 5, size: quality.shadow, power: 2.1, softness: 7 });
        this.group = new THREE.Group();
        this.scene.add(this.group);
        this.state = { spread: 0.1 };
        this.turn = { x: 0.12, y: -0.62 };
        this.goal = { ...this.turn };
        this.hovered = -1;
        this.onHover = onHover;
        this.moving = 2;

        this.pointer = new Pointer(element, {
            onMove: () => {
                if (this.pointer.down) {
                    this.goal.y = THREE.MathUtils.clamp(this.goal.y + this.pointer.delta.x * 1.6, -1.25, 1.25);
                    this.goal.x = THREE.MathUtils.clamp(this.goal.x - this.pointer.delta.y * 0.6, -0.35, 0.6);
                }
                const hit = pick(this.pointer.ndc, this.camera, this.sheets ?? []);
                this.hover(hit ? hit.object.userData.sheet : -1);
            },
            onLeave: () => this.hover(-1),
        });
        element.style.cursor = 'grab';
    }

    paint() {
        const { document: doc } = templateBySlug(TEMPLATE);
        const paper = new THREE.Mesh(slab(4.02, 4.02, 0.07, 0.05, 0.02), gloss('#ffffff', 0.5));
        paper.position.z = -0.045;
        paper.receiveShadow = true;
        paper.castShadow = true;
        this.sheets = SHEETS.map(({ elements }, index) => {
            const texture = elements
                ? designTexture(doc, { background: false, only: elements.map((i) => doc.elements[i]) })
                : designTexture({ ...doc, elements: [] }, { size: 32 });
            const sheet = new THREE.Mesh(
                new THREE.PlaneGeometry(4, 4),
                new THREE.MeshStandardMaterial({ map: texture, transparent: index > 0, alphaTest: index ? 0.04 : 0, roughness: 0.7, side: THREE.DoubleSide }),
            );
            sheet.castShadow = index > 0;
            sheet.receiveShadow = true;
            sheet.userData.sheet = index;
            sheet.userData.lift = 0;
            this.group.add(sheet);
            return sheet;
        });
        // Thin glass panes make the empty parts of each sheet visible once they separate.
        const pane = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.2, depthWrite: false });
        const rim = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 });
        const square = new THREE.PlaneGeometry(4, 4);
        const outline = new THREE.EdgesGeometry(square);
        this.sheets.slice(1).forEach((sheet) => {
            const glass = new THREE.Mesh(square, pane);
            glass.position.z = -0.012;
            glass.raycast = () => {};
            const edge = new THREE.LineSegments(outline, rim);
            edge.raycast = () => {};
            sheet.add(glass, edge);
        });
        this.sheets[0].add(paper);
        this.wake();
    }

    wake(seconds = 1.2) {
        this.moving = Math.max(this.moving, seconds);
    }

    hover(index) {
        if (index === this.hovered) return;
        this.hovered = index;
        this.onHover?.(index < 0 ? null : SHEETS[index].name);
        this.sheets?.forEach((sheet, i) => gsap.to(sheet.userData, { lift: i === index && i > 0 ? 1 : 0, duration: 0.45, ease: 'power3.out' }));
        this.wake();
    }

    spread(value, duration = 1) {
        gsap.to(this.state, { spread: value, duration, ease: 'expo.out', overwrite: true });
        this.wake(duration + 0.3);
    }

    resize(width, height) {
        const need = Math.max(5.7, 7.2 / (width / height));
        this.camera.position.set(0, 0.2, need / 2 / Math.tan((12 * Math.PI) / 180));
        this.wake(0.3);
    }

    update(delta) {
        if (!this.sheets) return false;
        this.turn.x += (this.goal.x - this.turn.x) * Math.min(1, delta * 8);
        this.turn.y += (this.goal.y - this.turn.y) * Math.min(1, delta * 8);
        if (this.pointer.down) this.wake(0.8);
        this.group.rotation.set(this.turn.x, this.turn.y, 0);
        const gap = 0.06 + this.state.spread * 0.95;
        this.sheets.forEach((sheet, i) => { sheet.position.z = (i - (SHEETS.length - 1) / 2) * gap + sheet.userData.lift * 0.35; });
        if (this.moving <= 0) return false;
        this.moving -= delta;
        return true;
    }
}

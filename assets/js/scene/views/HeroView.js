// Two rows of tools floating in the sky. While the page scrolls they fly onto a
// blank poster and finish it.
import * as THREE from 'three';
import gsap from 'gsap';
import { quality, reducedMotion } from '../../core/quality.js';
import { Confetti } from '../Confetti.js';
import { addLights, gloss } from '../materials.js';
import { slab } from '../geometry.js';
import { designTexture } from '../textures.js';
import { Pointer, pointOnPlane } from '../pointer.js';
import { toolNames, tools } from '../props/tools.js';

const HEIGHT = 10; // World units visible from top to bottom at z = 0.
const FOV = 26;
const ORDER = ['pencil', 'heart', 'picture', 'wand', 'cursor', 'bucket', 'letter', 'cup', 'swatches'];
const TILT = { pencil: 0, heart: 0.12, picture: -0.12, wand: 0, cursor: 0.05, bucket: 0, letter: -0.1, cup: 0, swatches: 0.05 };
// Where each tool lands on the poster, as a fraction of its width and height.
const SLOTS = [[-0.32, 0.38], [0.01, 0.385], [0.32, 0.375], [-0.33, -0.115], [0.0, -0.12], [0.32, -0.115], [-0.32, -0.355], [0.01, -0.36], [0.31, -0.345]];

const POSTER = {
    format: 'poster',
    palette: ['#2a1a8a', '#ffffff', '#ff4fa0', '#ffd23f', '#4a34c8'],
    elements: [
        { type: 'shape', shape: 'circle', x: -260, y: -300, w: 1000, h: 1000, fill: 4 },
        { type: 'shape', shape: 'circle', x: 520, y: 930, w: 980, h: 980, fill: 4 },
        { type: 'text', text: 'Made\ntoday', x: 60, y: 372, w: 1080, fill: 1, font: 'unbounded', size: 220, weight: 800, line: 0.98, track: -0.05, align: 'center' },
    ],
};

const smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

export class HeroView {
    constructor(element) {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60);
        this.camera.position.z = HEIGHT / 2 / Math.tan((FOV * Math.PI) / 360);
        this.progress = 0;
        this.intro = 0;
        this.light = addLights(this.scene, { position: [-5, 8, 11], extent: 7.5, size: quality.shadow });

        this.board = new THREE.Group();
        this.poster = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }));
        this.poster.receiveShadow = true;
        this.back = new THREE.Mesh(slab(3.12, 4.12, 0.12, 0.09, 0.03), gloss('#ffffff'));
        this.board.add(this.poster, this.back);
        this.scene.add(this.board);

        this.items = ORDER.filter((name) => toolNames.includes(name)).map((name, index) => {
            const model = tools[name]();
            const holder = new THREE.Group();
            holder.add(model);
            this.scene.add(holder);
            return {
                name, model, holder, index,
                home: new THREE.Vector3(), slot: new THREE.Vector3(),
                offset: new THREE.Vector3(), velocity: new THREE.Vector3(), tilt: new THREE.Vector2(),
                hover: 0, pop: { spin: 0, scale: 1 }, appear: reducedMotion ? 1 : 0,
            };
        });
        this.confetti = new Confetti(this.scene);
        this.grabbed = null;
        this.hovered = null;
        this.point = new THREE.Vector3();

        this.pointer = new Pointer(element, {
            onDown: () => {
                this.grabbed = this.nearest();
                return this.grabbed !== null;
            },
            onMove: () => {
                this.hovered = this.nearest();
                element.style.cursor = this.grabbed ? 'grabbing' : this.hovered ? 'grab' : '';
            },
            onUp: () => { this.grabbed = null; },
            onTap: () => this.pop(this.nearest()),
            onLeave: () => { this.hovered = null; },
        });
    }

    paint() {
        this.poster.material.map = designTexture(POSTER);
        this.poster.material.needsUpdate = true;
    }

    enter() {
        if (reducedMotion) return;
        gsap.to(this.items, { appear: 1, duration: 1.1, ease: 'back.out(1.7)', stagger: { each: 0.07, from: 'center' }, delay: 0.15 });
    }

    resize(width, height) {
        const aspect = width / height;
        const w = HEIGHT * aspect;
        const wide = aspect > 0.95;
        this.scale = wide ? Math.min(0.92, w / 11) : Math.min(0.95, (w * 0.3) / 1.75);
        this.items.forEach((item, i) => {
            if (wide) {
                const row = i < 4 ? 0 : 1;
                const [count, position] = row ? [5, i - 4] : [4, i];
                const step = Math.min(w * 0.165, 2.9);
                item.home.set((position - (count - 1) / 2) * step, row ? -3.8 : -1.95, 0);
            } else {
                item.home.set(((i % 3) - 1) * w * 0.31, [-0.75, -2.35, -3.95][Math.floor(i / 3)], 0);
            }
        });
        const boardHeight = wide ? 7.4 : Math.min(6.1, (w * 0.84) / 0.75);
        this.boardSize = [boardHeight * 0.75, boardHeight];
        this.boardHome = new THREE.Vector3(wide ? Math.min(w * 0.2, 3.6) : 0, wide ? -0.35 : -1.35, -0.6);
        this.poster.scale.set(...this.boardSize, 1);
        this.poster.position.z = 0.065;
        this.back.scale.set((this.boardSize[0] + 0.16) / 3.12, (this.boardSize[1] + 0.16) / 4.12, 1);
        this.items.forEach((item, i) => item.slot.set(SLOTS[i][0] * this.boardSize[0], SLOTS[i][1] * this.boardSize[1], 0.5));
        this.slotScale = (this.boardSize[0] / 5.55) * 0.74;
    }

    nearest() {
        pointOnPlane(this.pointer.ndc, this.camera, 0, this.point);
        let best = null;
        let distance = 0.95 * this.scale;
        for (const item of this.items) {
            const gap = item.holder.position.distanceTo(this.point);
            if (gap < distance) [best, distance] = [item, gap];
        }
        return best;
    }

    pop(item) {
        if (!item) return;
        this.confetti.burst(item.holder.position, 26);
        gsap.killTweensOf(item.pop);
        gsap.fromTo(item.pop, { spin: 0 }, { spin: Math.PI * 2, duration: 1, ease: 'power3.out' });
        gsap.fromTo(item.pop, { scale: 0.7 }, { scale: 1, duration: 1.1, ease: 'elastic.out(1.1, 0.4)' });
    }

    update(delta, time) {
        const p = this.progress;
        const board = smooth((p - 0.06) / 0.4);
        const lean = this.pointer.inside ? this.pointer.ndc : { x: 0, y: 0 };
        this.board.visible = board > 0;
        this.board.position.set(this.boardHome.x, this.boardHome.y - (1 - board) * 11, this.boardHome.z);
        this.board.rotation.set(-0.5 * (1 - board) - lean.y * 0.05, -0.24 * board + lean.x * 0.08, 0.02);
        this.board.updateMatrixWorld();

        const pointer = pointOnPlane(this.pointer.ndc, this.camera, 0, this.point);
        for (const item of this.items) {
            const start = 0.3 + item.index * 0.036;
            const t = smooth((p - start) / 0.3);
            const drift = reducedMotion ? 0 : 1 - t;

            // A spring brings a dragged tool back to its place.
            const target = this.grabbed === item ? new THREE.Vector3().subVectors(pointer, item.home).setZ(0.9) : new THREE.Vector3();
            if (t > 0.02) target.set(0, 0, 0);
            item.velocity.addScaledVector(target.sub(item.offset), delta * (this.grabbed === item ? 210 : 90));
            item.velocity.multiplyScalar(Math.exp(-delta * (this.grabbed === item ? 20 : 7.5)));
            item.offset.addScaledVector(item.velocity, delta);
            item.hover += ((this.hovered === item && t < 0.05 ? 1 : 0) - item.hover) * Math.min(1, delta * 10);

            const { holder } = item;
            holder.position.copy(item.home).add(item.offset);
            holder.position.y += Math.sin(time * 1.1 + item.index * 1.7) * 0.09 * drift;
            if (t > 0) {
                const landing = this.board.localToWorld(item.slot.clone());
                holder.position.lerp(landing, t);
                holder.position.z += Math.sin(t * Math.PI) * 3;
            }
            const size = THREE.MathUtils.lerp(this.scale, this.slotScale, t) * item.appear * item.pop.scale * (1 + item.hover * 0.12);
            holder.scale.setScalar(Math.max(0.0001, size));

            const wantX = this.hovered === item ? -(pointer.y - holder.position.y) * 0.45 : 0;
            const wantY = this.hovered === item ? (pointer.x - holder.position.x) * 0.6 : 0;
            item.tilt.x += (wantX - item.tilt.x) * Math.min(1, delta * 9);
            item.tilt.y += (wantY - item.tilt.y) * Math.min(1, delta * 9);
            holder.rotation.set(
                item.tilt.x * (1 - t) + Math.sin(time * 0.8 + item.index) * 0.07 * drift - item.velocity.y * 0.02 + this.board.rotation.x * t,
                item.tilt.y * (1 - t) + Math.sin(time * 0.7 + item.index * 2) * 0.2 * drift + item.pop.spin + t * Math.PI * 2 + this.board.rotation.y * t,
                TILT[item.name] - item.velocity.x * 0.03,
            );
        }
        this.confetti.update(delta);
        return true;
    }
}

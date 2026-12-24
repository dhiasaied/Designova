// Two curved rows of templates moving in opposite directions. Drag, fling or open one.
import * as THREE from 'three';
import gsap from 'gsap';
import { catalogue } from '../../core/catalogue.js';
import { reducedMotion } from '../../core/quality.js';
import { gloss } from '../materials.js';
import { slab } from '../geometry.js';
import { designTexture } from '../textures.js';
import { Pointer, pick } from '../pointer.js';

const CARD_HEIGHT = 3.1;
const GAP = 0.34;
const RADIUS = 17;

export class GalleryView {
    constructor(element, { onOpen } = {}) {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 80);
        const key = new THREE.DirectionalLight('#ffffff', 1.9);
        key.position.set(-3, 6, 12);
        this.scene.add(key, new THREE.HemisphereLight('#ffffff', '#e6dcff', 1));
        this.rows = [{ y: (CARD_HEIGHT + GAP) / 2, speed: -0.34 }, { y: -(CARD_HEIGHT + GAP) / 2, speed: 0.34 }]
            .map((row) => ({ ...row, offset: 0, fling: 0, cards: [], total: 1 }));
        this.span = 24;
        this.kind = null;
        this.scrollPush = 0;
        this.dragging = null;
        this.hovered = null;
        this.textures = new Map();
        this.element = element;

        this.pointer = new Pointer(element, {
            onDown: () => {
                this.dragging = this.rowAt();
                if (this.dragging) this.dragging.fling = 0;
            },
            onMove: () => {
                if (this.pointer.down && this.dragging) {
                    const moved = this.pointer.delta.x * this.halfWidth;
                    this.dragging.offset += moved;
                    this.dragging.fling = moved * 42;
                }
                this.hover(this.pointer.down ? null : this.cardAt());
                element.style.cursor = this.pointer.down ? 'grabbing' : this.hovered ? 'pointer' : 'grab';
            },
            onUp: () => { this.dragging = null; },
            onTap: () => {
                const card = this.cardAt();
                if (card) onOpen?.(card.userData.template);
            },
            onLeave: () => this.hover(null),
        });
    }

    paint() {
        for (const template of catalogue.templates) this.textures.set(template.slug, designTexture(template.document, { size: 640 }));
        this.fill();
    }

    /** Shows one kind of template, or all of them. */
    setKind(kind) {
        if (kind === this.kind) return;
        this.kind = kind;
        const cards = this.rows.flatMap((row) => row.cards);
        gsap.to(cards.map((card) => card.scale), {
            x: 0.001, y: 0.001, duration: 0.25, ease: 'power2.in', stagger: 0.01,
            onComplete: () => {
                this.fill();
                gsap.from(this.rows.flatMap((row) => row.cards).map((card) => card.scale), { x: 0.001, y: 0.001, duration: 0.6, ease: 'back.out(1.5)', stagger: 0.02 });
            },
        });
    }

    fill() {
        if (!this.textures.size) return;
        this.hover(null);
        const matches = catalogue.templates.filter((template) => !this.kind || template.kind === this.kind);
        this.rows.forEach((row, index) => {
            for (const card of row.cards) this.scene.remove(card);
            row.cards = [];
            row.offset = 0;
            const own = matches.length > 3 ? matches.filter((_, i) => i % 2 === index) : index ? [...matches].reverse() : matches;
            let x = 0;
            while (x < this.span) {
                for (const template of own) {
                    const card = this.card(template);
                    card.userData.at = x + card.userData.width / 2;
                    x += card.userData.width + GAP;
                    row.cards.push(card);
                    this.scene.add(card);
                }
            }
            row.total = x;
        });
    }

    card(template) {
        const { width, height } = catalogue.formats[template.document.format];
        const w = (CARD_HEIGHT * width) / height;
        const card = new THREE.Group();
        const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, CARD_HEIGHT - 0.08), new THREE.MeshStandardMaterial({ map: this.textures.get(template.slug), roughness: 0.6 }));
        face.position.z = 0.041;
        card.add(new THREE.Mesh(slab(w, CARD_HEIGHT, 0.08, 0.07, 0.025), gloss('#ffffff', 0.35)), face);
        card.userData = { template, width: w, lift: 0 };
        return card;
    }

    rowAt() {
        return this.rows[this.pointer.ndc.y > 0 ? 0 : 1];
    }

    cardAt() {
        const hit = pick(this.pointer.ndc, this.camera, this.rows.flatMap((row) => row.cards));
        return hit?.object.parent ?? null;
    }

    hover(card) {
        if (card === this.hovered) return;
        if (this.hovered) gsap.to(this.hovered.userData, { lift: 0, duration: 0.5, ease: 'power3.out' });
        this.hovered = card;
        if (card) gsap.to(card.userData, { lift: 1, duration: 0.4, ease: 'power3.out' });
    }

    nudge(direction) {
        for (const row of this.rows) row.fling = direction * 9;
    }

    resize(width, height) {
        const half = Math.tan((15 * Math.PI) / 180);
        const tall = 2 * CARD_HEIGHT + GAP + 0.9;
        this.camera.position.set(0, 0, tall / 2 / half);
        this.halfWidth = (tall / 2) * (width / height);
        const span = this.halfWidth * 2 + 6;
        if (span > this.span) {
            this.span = span;
            this.fill();
        }
    }

    update(delta) {
        this.scrollPush *= Math.exp(-delta * 4);
        for (const row of this.rows) {
            const idle = reducedMotion || this.hovered || this.dragging === row ? 0 : row.speed;
            if (this.dragging !== row) {
                row.offset += (idle + row.fling + this.scrollPush * Math.sign(row.speed)) * delta;
                row.fling *= Math.exp(-delta * 2.6);
            }
            for (const card of row.cards) {
                const { at, lift } = card.userData;
                const x = THREE.MathUtils.euclideanModulo(at + row.offset, row.total) - row.total / 2;
                const angle = x / RADIUS;
                const radius = RADIUS - lift * 0.55;
                card.visible = Math.abs(x) < this.halfWidth + 3;
                card.position.set(Math.sin(angle) * radius, row.y, RADIUS - Math.cos(angle) * radius);
                card.rotation.set(lift * -0.04, -angle + lift * this.pointer.ndc.x * -0.12, 0);
            }
        }
        return true;
    }
}

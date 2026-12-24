// The visitor types a word and it lands as solid 3D letters, in the font they pick.
import * as THREE from 'three';
import gsap from 'gsap';
import { quality } from '../../core/quality.js';
import { fontString } from '../../design/render.js';
import { addLights, gloss, shadowCatcher } from '../materials.js';
import { glyph } from '../glyphs.js';
import { Pointer, pick } from '../pointer.js';

const COLOURS = ['#7a3cff', '#ff3d86', '#ff7a3d', '#1fb67f', '#23a6e8', '#ffb21e'];

export class TypeView {
    constructor(element) {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(24, 1, 0.5, 60);
        addLights(this.scene, { position: [-3, 7, 8], extent: 5, size: quality.shadow, softness: 6 });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), shadowCatcher(0.2, '#7a1040'));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.scene.add(floor);
        this.word = new THREE.Group();
        this.scene.add(this.word);
        this.letters = [];
        this.font = 'londrina';
        this.moving = 1;
        this.width = 3;
        this.pointer = new Pointer(element, {
            onMove: () => {
                const hit = pick(this.pointer.ndc, this.camera, this.letters.filter((letter) => letter.mesh).map((letter) => letter.mesh));
                element.style.cursor = hit ? 'pointer' : '';
                if (hit && !gsap.isTweening(hit.object.rotation)) this.hop(hit.object);
                this.wake(0.8);
            },
            onLeave: () => this.wake(1),
        });
    }

    wake(seconds = 1) {
        this.moving = Math.max(this.moving, seconds);
    }

    hop(mesh) {
        gsap.timeline()
            .to(mesh.position, { y: 0.55, duration: 0.28, ease: 'power2.out' })
            .to(mesh.position, { y: 0, duration: 0.5, ease: 'bounce.out' });
        gsap.fromTo(mesh.rotation, { y: 0 }, { y: Math.PI * 2, duration: 0.75, ease: 'power2.inOut' });
        this.wake(1.2);
    }

    /** Keeps the letters that did not change, so typing only drops the new one. */
    setText(text, font = this.font) {
        const restyle = font !== this.font;
        this.font = font;
        const face = (size) => fontString({ font, weight: 800 }, size);
        const characters = [...text];
        this.letters.splice(characters.length).forEach((letter) => this.remove(letter));
        characters.forEach((character, index) => {
            const current = this.letters[index];
            if (current && current.character === character && !restyle) return;
            if (current) this.remove(current);
            const { geometry, advance } = glyph(character, face);
            const letter = { character, advance: Math.max(0.24, advance) + 0.04, mesh: null };
            if (geometry) {
                letter.mesh = new THREE.Mesh(geometry, gloss(COLOURS[index % COLOURS.length], 0.26));
                letter.mesh.castShadow = true;
                letter.mesh.receiveShadow = true;
                this.word.add(letter.mesh);
                const delay = restyle || !current ? index * (restyle ? 0.05 : 0.03) : 0;
                gsap.fromTo(letter.mesh.position, { y: 3.4 }, { y: 0, duration: 0.85, delay, ease: 'bounce.out' });
                gsap.fromTo(letter.mesh.rotation, { z: (index % 2 ? 1 : -1) * 0.5 }, { z: 0, duration: 0.8, delay, ease: 'power2.out' });
            }
            this.letters[index] = letter;
        });
        const total = this.letters.reduce((sum, letter) => sum + letter.advance, 0);
        let x = -total / 2;
        for (const letter of this.letters) {
            if (letter.mesh) gsap.to(letter.mesh.position, { x: x + letter.advance / 2, duration: letter.placed ? 0.4 : 0, ease: 'power3.out' });
            letter.placed = true;
            x += letter.advance;
        }
        this.total = total;
        this.fit();
        this.wake(1.6 + characters.length * 0.06);
    }

    remove({ mesh }) {
        if (!mesh) return;
        gsap.killTweensOf([mesh.position, mesh.rotation]);
        this.word.remove(mesh);
    }

    fit() {
        const size = Math.min(2.5, (this.width * 0.86) / Math.max(1, this.total ?? 1));
        gsap.to(this.word.scale, { x: size, y: size, z: size, duration: 0.5, ease: 'power3.out' });
    }

    resize(width, height) {
        const need = 4.6;
        this.width = need * (width / height);
        this.camera.position.set(0, 1.9, need / 2 / Math.tan((12 * Math.PI) / 180));
        this.camera.lookAt(0, 0.8, 0);
        this.fit();
        this.wake(0.8);
    }

    update(delta) {
        const lean = this.pointer.inside ? this.pointer.ndc.x : -0.35;
        this.word.rotation.y += (lean * 0.5 - this.word.rotation.y) * Math.min(1, delta * 6);
        if (this.moving <= 0) return false;
        this.moving -= delta;
        return true;
    }
}

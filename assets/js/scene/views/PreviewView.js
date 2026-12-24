// The studio's side panel: the open design on one object that can be turned.
import * as THREE from 'three';
import gsap from 'gsap';
import { quality } from '../../core/quality.js';
import { addLights, shadowCatcher } from '../materials.js';
import { surfaces } from '../props/surfaces.js';
import { Pointer } from '../pointer.js';

const BOX = { poster: [2.9, 3.7], laptop: [3.6, 2.7], phone: [1.7, 2.5], mug: [2.1, 1.7] };

export class PreviewView {
    constructor(element) {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(26, 1, 0.3, 60);
        addLights(this.scene, { position: [-3, 7, 7], extent: 4, size: quality.shadow });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), shadowCatcher(0.22));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.scene.add(floor);
        this.turntable = new THREE.Group();
        this.scene.add(this.turntable);
        this.props = {};
        this.angle = -0.35;
        this.goal = -0.35;
        this.moving = 1;
        this.pointer = new Pointer(element, {
            onMove: () => {
                if (!this.pointer.down) return;
                this.goal += this.pointer.delta.x * 2;
                this.wake(1);
            },
        });
        element.style.cursor = 'grab';
    }

    wake(seconds = 1) {
        this.moving = Math.max(this.moving, seconds);
    }

    select(name) {
        this.current = name;
        this.props[name] ??= surfaces[name]();
        this.turntable.clear();
        this.turntable.add(this.props[name].group);
        if (this.doc) this.props[name].show(this.doc);
        this.goal = -0.35;
        gsap.fromTo(this, { angle: -1.6 }, { angle: -0.35, duration: 0.9, ease: 'power3.out' });
        gsap.fromTo(this.turntable.scale, { x: 0.8, y: 0.8, z: 0.8 }, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'back.out(1.6)' });
        this.frameUp();
        this.wake(1.4);
    }

    show(doc) {
        this.doc = doc;
        if (this.current) this.props[this.current].show(doc);
        this.wake(0.3);
    }

    frameUp() {
        const [w, h] = BOX[this.current ?? 'poster'];
        const half = Math.tan((13 * Math.PI) / 180);
        const distance = Math.max(h / 2 / half, w / 2 / (half * this.camera.aspect)) * 1.18;
        this.camera.position.set(0, h * 0.62 + distance * 0.14, distance);
        this.camera.lookAt(0, h * 0.46, 0);
    }

    resize() {
        this.frameUp();
        this.wake(0.4);
    }

    update(delta) {
        if (this.moving <= 0) return false;
        this.moving -= delta;
        if (!gsap.isTweening(this)) this.angle += (this.goal - this.angle) * Math.min(1, delta * 10);
        this.turntable.rotation.y = this.angle;
        return true;
    }
}

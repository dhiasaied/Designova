// The tools tumble into a heap at the end of the page. The pointer pushes them around.
import * as THREE from 'three';
import { quality, reducedMotion } from '../../core/quality.js';
import { addLights, shadowCatcher } from '../materials.js';
import { Pointer, pointOnPlane } from '../pointer.js';
import { toolNames, tools } from '../props/tools.js';

const HEIGHT = 8;
const RADIUS = 0.9;
const GRAVITY = 17;

export class PileView {
    constructor(element) {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(22, 1, 1, 80);
        this.camera.position.set(0, HEIGHT / 2 + 0.4, HEIGHT / 2 / Math.tan((11 * Math.PI) / 180));
        this.camera.lookAt(0, HEIGHT / 2 - 0.45, 0);
        addLights(this.scene, { position: [-4, 12, 10], extent: 10, size: quality.shadow, softness: 5 });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), shadowCatcher(0.28));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.scene.add(floor);

        const models = toolNames.map((name) => tools[name]());
        this.bodies = Array.from({ length: quality.pile }, (_, i) => {
            const model = models[i % models.length].clone();
            const size = 0.72 + ((i * 37) % 10) * 0.03;
            model.scale.setScalar(size);
            this.scene.add(model);
            return { model, r: RADIUS * size, position: new THREE.Vector3(), velocity: new THREE.Vector3(), spin: new THREE.Vector3() };
        });
        this.push = { position: new THREE.Vector3(0, -50, 0), previous: new THREE.Vector3(0, -50, 0), velocity: new THREE.Vector3() };
        this.halfWidth = 6;
        this.still = 0;
        this.pointer = new Pointer(element, {
            onMove: () => { this.still = 0; },
            onTap: () => this.kick(),
        });
    }

    drop() {
        this.bodies.forEach((body, i) => {
            body.position.set(((i * 0.618) % 1 - 0.5) * this.halfWidth * 1.7, 6 + i * (reducedMotion ? 0.2 : 0.62), ((i * 0.37) % 1 - 0.5) * 0.9);
            body.velocity.set(0, 0, 0);
            body.spin.set(Math.sin(i) * 2, Math.cos(i * 2) * 2, Math.sin(i * 3) * 2);
            body.model.rotation.set(0, Math.sin(i * 5) * 0.6, Math.sin(i * 7) * 1.2);
        });
        this.dropped = true;
        this.still = 0;
    }

    kick() {
        const point = pointOnPlane(this.pointer.ndc, this.camera);
        for (const body of this.bodies) {
            const away = body.position.clone().sub(point);
            const force = Math.max(0, 4 - away.length()) * 3.2;
            body.velocity.addScaledVector(away.normalize(), force);
            body.velocity.y += force * 0.8;
        }
        this.still = 0;
    }

    onVisible(visible) {
        if (visible && !this.dropped) this.drop();
    }

    resize(width, height) {
        this.halfWidth = (HEIGHT * (width / height)) / 2;
        this.still = 0;
    }

    step(dt) {
        const gap = new THREE.Vector3();
        for (const body of this.bodies) {
            body.velocity.y -= GRAVITY * dt;
            body.velocity.multiplyScalar(1 - 0.35 * dt);
            body.position.addScaledVector(body.velocity, dt);
        }
        for (let i = 0; i < this.bodies.length; i += 1) {
            const a = this.bodies[i];
            for (let j = i + 1; j < this.bodies.length; j += 1) {
                const b = this.bodies[j];
                gap.subVectors(b.position, a.position);
                const distance = gap.length() || 0.001;
                const overlap = a.r + b.r - distance;
                if (overlap <= 0) continue;
                gap.divideScalar(distance);
                a.position.addScaledVector(gap, -overlap * 0.5);
                b.position.addScaledVector(gap, overlap * 0.5);
                const closing = (b.velocity.x - a.velocity.x) * gap.x + (b.velocity.y - a.velocity.y) * gap.y + (b.velocity.z - a.velocity.z) * gap.z;
                if (closing < 0) {
                    a.velocity.addScaledVector(gap, closing * 0.62);
                    b.velocity.addScaledVector(gap, -closing * 0.62);
                }
            }
            if (this.pointer.inside) {
                gap.subVectors(a.position, this.push.position);
                gap.z *= 0.4;
                const distance = gap.length() || 0.001;
                const overlap = a.r + 0.75 - distance;
                if (overlap > 0) {
                    gap.divideScalar(distance);
                    a.position.addScaledVector(gap, overlap * 0.5);
                    a.velocity.addScaledVector(gap, 3 * overlap).addScaledVector(this.push.velocity, 0.05);
                }
            }
            const wall = this.halfWidth - a.r * 0.9;
            if (Math.abs(a.position.x) > wall) {
                a.position.x = Math.sign(a.position.x) * wall;
                a.velocity.x *= -0.4;
            }
            if (Math.abs(a.position.z) > 0.9) {
                a.position.z = Math.sign(a.position.z) * 0.9;
                a.velocity.z *= -0.3;
            }
            if (a.position.y < a.r) {
                a.position.y = a.r;
                if (a.velocity.y < 0) a.velocity.y *= a.velocity.y < -1.5 ? -0.34 : 0;
                a.velocity.x *= 1 - 3.5 * dt;
                a.velocity.z *= 1 - 3.5 * dt;
                a.spin.z += (-a.velocity.x / a.r - a.spin.z) * Math.min(1, 10 * dt);
                a.spin.x += (a.velocity.z / a.r - a.spin.x) * Math.min(1, 10 * dt);
            }
        }
    }

    update(delta) {
        if (!this.dropped || this.still > 1) return false;
        if (this.pointer.inside) {
            pointOnPlane(this.pointer.ndc, this.camera, 0, this.push.position);
            this.push.velocity.subVectors(this.push.position, this.push.previous).divideScalar(Math.max(0.008, delta)).clampLength(0, 14);
            this.push.previous.copy(this.push.position);
        }
        for (let i = 0; i < 2; i += 1) this.step(delta / 2);
        let fastest = 0;
        for (const body of this.bodies) {
            const speed = body.velocity.length();
            fastest = Math.max(fastest, speed);
            body.spin.multiplyScalar(Math.exp(-delta * (speed < 0.6 ? 6 : 0.8)));
            // Rolling is free, but tools always turn their best side back to the viewer.
            const settle = Math.exp(-delta * 2.2);
            body.model.rotation.x = (body.model.rotation.x + body.spin.x * delta) * settle;
            body.model.rotation.y = (body.model.rotation.y + body.spin.y * delta) * settle;
            body.model.rotation.z += body.spin.z * delta;
            body.model.position.copy(body.position);
        }
        this.still = fastest < 0.35 ? this.still + delta : 0;
        return true;
    }
}

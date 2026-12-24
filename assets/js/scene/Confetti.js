// A burst of paper pieces, drawn as one instanced mesh.
import * as THREE from 'three';

const COUNT = 90;
const COLOURS = ['#ff3d86', '#ffd23f', '#23c4d8', '#7a3cff', '#ff7a3d', '#1fb67f', '#ffffff'];

export class Confetti {
    constructor(scene) {
        this.mesh = new THREE.InstancedMesh(
            new THREE.PlaneGeometry(0.16, 0.09),
            new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }),
            COUNT,
        );
        this.mesh.frustumCulled = false;
        this.pieces = Array.from({ length: COUNT }, (_, i) => {
            this.mesh.setColorAt(i, new THREE.Color(COLOURS[i % COLOURS.length]));
            return { life: 0, position: new THREE.Vector3(), velocity: new THREE.Vector3(), rotation: new THREE.Euler(), spin: new THREE.Vector3() };
        });
        this.dummy = new THREE.Object3D();
        this.cursor = 0;
        this.active = false;
        this.write();
        scene.add(this.mesh);
    }

    burst(origin, amount = 24) {
        for (let i = 0; i < amount; i += 1) {
            const piece = this.pieces[this.cursor];
            this.cursor = (this.cursor + 1) % COUNT;
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 4;
            piece.life = 1.4 + Math.random() * 0.6;
            piece.position.copy(origin);
            piece.velocity.set(Math.cos(angle) * speed, Math.sin(angle) * speed + 2.5, Math.random() * 4);
            piece.spin.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
        }
        this.active = true;
    }

    update(delta) {
        if (!this.active) return false;
        this.active = false;
        for (const piece of this.pieces) {
            if (piece.life <= 0) continue;
            this.active = true;
            piece.life -= delta;
            piece.velocity.y -= 9 * delta;
            piece.velocity.multiplyScalar(1 - 1.6 * delta);
            piece.position.addScaledVector(piece.velocity, delta);
            piece.rotation.x += piece.spin.x * delta;
            piece.rotation.y += piece.spin.y * delta;
        }
        this.write();
        return true;
    }

    write() {
        this.pieces.forEach((piece, i) => {
            this.dummy.position.copy(piece.position);
            this.dummy.rotation.copy(piece.rotation);
            this.dummy.scale.setScalar(piece.life > 0 ? Math.min(1, piece.life * 2.5) : 0);
            this.dummy.updateMatrix();
            this.mesh.setMatrixAt(i, this.dummy.matrix);
        });
        this.mesh.instanceMatrix.needsUpdate = true;
    }
}

// A small photo studio built from glowing panels, baked once into a reflection map.
import * as THREE from 'three';

export function createStudioEnvironment(renderer) {
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(
        new THREE.SphereGeometry(20, 24, 16),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.34, 0.33, 0.42), side: THREE.BackSide }),
    ));
    const panel = (colour, power, width, height, position) => {
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(width, height),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }),
        );
        mesh.position.set(...position);
        mesh.lookAt(0, 0, 0);
        room.add(mesh);
    };
    panel('#ffffff', 7, 9, 5, [-4, 11, 7]);
    panel('#fff4e6', 4.5, 3, 10, [-12, 2, 5]);
    panel('#e8e4ff', 4, 3, 11, [12, 3, 3]);
    panel('#a7f0ff', 1.4, 12, 3, [0, -9, 6]);
    panel('#c9a8ff', 1.5, 12, 6, [0, 4, -13]);

    const generator = new THREE.PMREMGenerator(renderer);
    const { texture } = generator.fromScene(room, 0.03);
    generator.dispose();
    room.traverse((node) => {
        node.geometry?.dispose();
        node.material?.dispose();
    });
    return texture;
}

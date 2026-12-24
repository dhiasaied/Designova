// The studio tools: nine glossy models built entirely from code. Each function
// returns a merged group about 1.7 units tall, centred on the origin.
import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { gloss, matte, metal } from '../materials.js';
import { lathe, mergeByMaterial, polygon, slab, solid, starShape } from '../geometry.js';

const round = (segments) => Math.max(14, Math.round(segments * quality.detail));

const mesh = (geometry, material, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1) => {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(...position);
    item.rotation.set(...rotation);
    item.scale.setScalar(scale);
    return item;
};

const build = (...children) => {
    const group = new THREE.Group();
    group.add(...children);
    return mergeByMaterial(group);
};

const sparkle = (position, size) =>
    mesh(solid(starShape(4, 0.5, 0.17), 0.22, { bevel: 0.07, segments: 3 }), gloss('#ffd23f', 0.22), position, [0, 0, 0], size);

const heartShape = () => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.78);
    shape.bezierCurveTo(-0.62, -0.32, -0.92, 0, -0.9, 0.34);
    shape.bezierCurveTo(-0.88, 0.82, -0.24, 0.92, 0, 0.42);
    shape.bezierCurveTo(0.24, 0.92, 0.88, 0.82, 0.9, 0.34);
    shape.bezierCurveTo(0.92, 0, 0.62, -0.32, 0, -0.78);
    return shape;
};

function pencilParts(colour) {
    const wood = matte('#f3c892', 0.7);
    const barrel = new THREE.CylinderGeometry(0.25, 0.25, 1.15, 6);
    const group = new THREE.Group();
    group.add(
        mesh(creased(barrel), gloss(colour), [0, 0.05, 0]),
        mesh(new THREE.CylinderGeometry(0.245, 0.09, 0.36, round(28)), wood, [0, -0.7, 0]),
        mesh(new THREE.ConeGeometry(0.09, 0.15, round(24)), gloss('#2a0f6b'), [0, -0.953, 0], [Math.PI, 0, 0]),
        mesh(lathe([[0, 0], [0.262, 0], [0.262, 0.05], [0.235, 0.07], [0.262, 0.09], [0.262, 0.15], [0.235, 0.17], [0.262, 0.19], [0.262, 0.24], [0, 0.24]], round(32)), metal('#d9dce6'), [0, 0.6, 0]),
        mesh(lathe([[0.235, 0], [0.24, 0.12], [0.2, 0.2], [0.1, 0.245], [0, 0.25]], round(32)), gloss('#ff7aa8', 0.5), [0, 0.83, 0]),
    );
    return group;
}

// Cylinders with six sides should look faceted, not smoothed.
function creased(geometry) {
    const flat = geometry.toNonIndexed();
    flat.computeVertexNormals();
    return flat;
}

export const tools = {
    pencil() {
        const group = pencilParts('#ffb21e');
        group.rotation.z = -0.6;
        return build(group);
    },

    heart() {
        return build(
            mesh(solid(heartShape(), 0.66, { bevel: 0.24, segments: round(9), curve: round(20), puff: 1.25 }), gloss('#ff3d86', 0.24)),
            sparkle([0.72, 0.66, 0.34], 0.66),
            sparkle([-0.6, -0.5, 0.4], 0.8),
        );
    },

    picture() {
        const [w, h] = [1.72, 1.36];
        const hill = (points, colour, z) => mesh(solid(polygon(points), 0.12, { bevel: 0.03 }), gloss(colour), [0, 0, z]);
        return build(
            mesh(slab(w, h, 0.22, 0.2, 0.08), gloss('#ffffff', 0.28)),
            mesh(slab(w - 0.26, h - 0.26, 0.06, 0.1, 0.02), gloss('#5cc8ff'), [0, 0, 0.1]),
            hill([[-0.72, -0.54], [-0.26, 0.2], [0.26, -0.54]], '#1fa67a', 0.17),
            hill([[-0.2, -0.54], [0.3, 0.02], [0.72, -0.54]], '#0d7f62', 0.24),
            mesh(new THREE.SphereGeometry(0.17, round(24), 16), gloss('#ffd23f'), [0.38, 0.26, 0.16]),
        );
    },

    wand() {
        const stick = new THREE.Group();
        const pole = (from, to, material) => mesh(new THREE.CylinderGeometry(0.085, 0.085, to - from, round(22)), material, [0, (from + to) / 2, 0]);
        stick.add(
            pole(-0.72, 0.1, gloss('#2a1a8a')),
            mesh(new THREE.SphereGeometry(0.088, round(20), 12), gloss('#ffffff'), [0, -0.95, 0]),
            pole(-0.95, -0.72, gloss('#ffffff')),
            mesh(solid(starShape(5, 0.56, 0.29), 0.36, { bevel: 0.12, segments: 5, puff: 1.2 }), gloss('#ffc22e', 0.22), [0, 0.42, 0]),
        );
        stick.rotation.z = -0.55;
        return build(stick, sparkle([-0.3, 0.72, 0.1], 0.42), sparkle([0.78, -0.12, 0.1], 0.34));
    },

    cursor() {
        const arrow = polygon([[-0.62, 0.86], [-0.62, -0.42], [-0.3, -0.14], [-0.06, -0.68], [0.2, -0.56], [-0.02, -0.04], [0.42, -0.04]]);
        const dot = new THREE.SphereGeometry(0.075, round(16), 12);
        return build(
            mesh(solid(arrow, 0.36, { bevel: 0.07, segments: 5 }), gloss('#7a3cff', 0.24)),
            mesh(slab(0.98, 0.46, 0.3, 0.23, 0.1), gloss('#23c4d8', 0.26), [0.44, -0.72, 0.12]),
            ...[-0.24, 0, 0.24].map((x) => mesh(dot, gloss('#ffffff'), [0.44 + x, -0.72, 0.27])),
        );
    },

    bucket() {
        const paint = gloss('#ff5a36', 0.18);
        const drip = (angle, length) => mesh(new THREE.CapsuleGeometry(0.085, length, 6, round(14)), paint,
            [Math.sin(angle) * 0.645, 0.62 - length / 2, Math.cos(angle) * 0.645], [0, 0, 0]);
        const group = new THREE.Group();
        group.add(
            mesh(lathe([[0, -0.7], [0.5, -0.7], [0.53, -0.66], [0.64, 0.6], [0.68, 0.62], [0.68, 0.69], [0.62, 0.7], [0.58, 0.6], [0.56, 0.4]], round(48)), gloss('#f4f1ff', 0.28)),
            mesh(lathe([[0.68, 0.6], [0.7, 0.68], [0.66, 0.715], [0.6, 0.69], [0.55, 0.61], [0, 0.61]], round(48)), paint),
            ...[[-0.75, 0.32], [-0.42, 0.62], [-0.05, 0.24], [0.28, 0.5], [0.62, 0.2], [2.4, 0.4], [3.4, 0.28]].map(([angle, length]) => drip(angle, length)),
            mesh(new THREE.TorusGeometry(0.7, 0.03, 10, round(40), Math.PI), metal('#c8ccda'), [0, 0.5, 0], [-0.75, 0, 0]),
            mesh(new THREE.TorusGeometry(0.625, 0.022, 8, round(48)), metal('#c8ccda'), [0, -0.36, 0], [Math.PI / 2, 0, 0], 0.9),
        );
        group.rotation.set(0.34, 0, 0.16);
        return build(group);
    },

    letter() {
        const shape = polygon([[-0.88, -0.8], [-0.3, 0.82], [0.3, 0.82], [0.88, -0.8], [0.4, -0.8], [0.28, -0.42], [-0.28, -0.42], [-0.4, -0.8]]);
        shape.holes.push(polygon([[-0.15, -0.04], [0.15, -0.04], [0, 0.42]]));
        return build(mesh(solid(shape, 0.5, { bevel: 0.075, segments: 5 }), gloss('#1fb67f', 0.26)));
    },

    cup() {
        const group = new THREE.Group();
        const brush = new THREE.Group();
        brush.add(
            mesh(new THREE.CylinderGeometry(0.05, 0.035, 1.1, round(18)), gloss('#ff4b6e')),
            mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.2, round(18)), metal('#e2c27a'), [0, 0.63, 0]),
            mesh(lathe([[0.072, 0], [0.105, 0.12], [0.08, 0.26], [0, 0.42]], round(20)), gloss('#23c4d8'), [0, 0.72, 0]),
        );
        brush.position.set(0.16, 0.32, 0);
        brush.rotation.z = -0.24;
        const pencil = pencilParts('#7a3cff');
        pencil.scale.setScalar(0.62);
        pencil.position.set(-0.2, 0.44, 0.06);
        pencil.rotation.z = Math.PI + 0.22;
        const ruler = mesh(slab(0.24, 1.3, 0.05, 0.04, 0.012), gloss('#ffd23f'), [-0.02, 0.36, -0.2], [0, 0, 0.03]);
        group.add(
            mesh(lathe([[0, -0.82], [0.46, -0.82], [0.52, -0.76], [0.55, 0.12], [0.52, 0.16], [0.48, 0.12], [0.45, -0.7], [0, -0.7]], round(48)), gloss('#4a5bff', 0.26)),
            mesh(new THREE.TorusGeometry(0.542, 0.035, 10, round(48)), gloss('#ffffff'), [0, -0.3, 0], [Math.PI / 2, 0, 0]),
            brush, pencil, ruler,
        );
        group.rotation.x = 0.2;
        group.position.y = -0.12;
        return build(group);
    },

    swatches() {
        const colours = ['#7a3cff', '#ff4fa0', '#ff7a3d', '#ffd23f', '#1fb6a0'];
        const group = new THREE.Group();
        colours.forEach((colour, index) => {
            const blade = new THREE.Group();
            blade.add(
                mesh(slab(0.5, 1.5, 0.055, 0.09, 0.02), gloss('#ffffff'), [0, 0.6, 0]),
                mesh(slab(0.42, 0.96, 0.03, 0.06, 0.01), gloss(colour), [0, 0.8, 0.026]),
            );
            blade.rotation.z = 0.78 - index * 0.39;
            blade.position.z = index * 0.066;
            group.add(blade);
        });
        group.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, round(24)), metal('#d9dce6'), [0, 0, 0.13], [Math.PI / 2, 0, 0]));
        group.position.y = -0.62;
        return build(group);
    },
};

export const toolNames = Object.keys(tools);

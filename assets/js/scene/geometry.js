// Geometry helpers shared by every model.
import * as THREE from 'three';

/** Rounds shading across soft edges and keeps edges sharper than `crease` degrees crisp. */
export function creaseNormals(source, crease = 40) {
    const geometry = source.index ? source.toNonIndexed() : source;
    const position = geometry.attributes.position;
    const limit = Math.cos((crease * Math.PI) / 180);
    const faces = [];
    const shared = new Map();
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const keyOf = (i) => `${Math.round(position.getX(i) * 1e4)},${Math.round(position.getY(i) * 1e4)},${Math.round(position.getZ(i) * 1e4)}`;
    for (let i = 0; i < position.count; i += 3) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1).sub(a);
        c.fromBufferAttribute(position, i + 2).sub(a);
        const area = new THREE.Vector3().crossVectors(b, c);
        const face = { area, unit: area.clone().normalize() };
        faces.push(face);
        for (let k = 0; k < 3; k += 1) {
            const key = keyOf(i + k);
            if (!shared.has(key)) shared.set(key, []);
            shared.get(key).push(face);
        }
    }
    const normals = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i += 1) {
        const own = faces[Math.floor(i / 3)].unit;
        a.set(0, 0, 0);
        for (const face of shared.get(keyOf(i))) if (face.unit.dot(own) >= limit) a.add(face.area);
        if (a.lengthSq() === 0) a.copy(own);
        a.normalize().toArray(normals, i * 3);
    }
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    return geometry;
}

export function roundedRectShape(width, height, radius) {
    const [x, y, r] = [width / 2, height / 2, Math.min(radius, width / 2, height / 2)];
    const shape = new THREE.Shape();
    shape.moveTo(-x + r, -y);
    shape.lineTo(x - r, -y);
    shape.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    shape.lineTo(x, y - r);
    shape.absarc(x - r, y - r, r, 0, Math.PI / 2);
    shape.lineTo(-x + r, y);
    shape.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    shape.lineTo(-x, -y + r);
    shape.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    return shape;
}

/** Extrudes a shape into a solid centred on z = 0 whose outline matches the shape. */
export function solid(shape, depth, { bevel = 0.04, segments = 4, curve = 10, puff = 1 } = {}) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.001, depth - bevel * 2 * puff),
        bevelEnabled: bevel > 0,
        bevelThickness: bevel * puff,
        bevelSize: bevel,
        bevelOffset: -bevel,
        bevelSegments: segments,
        curveSegments: curve,
    });
    geometry.translate(0, 0, -Math.max(0.001, depth - bevel * 2 * puff) / 2);
    return creaseNormals(geometry, 48);
}

export const slab = (width, height, depth, radius, bevel = Math.min(0.03, depth / 2.2)) =>
    solid(roundedRectShape(width, height, radius), depth, { bevel, segments: 3, curve: 8 });

/** A flat face with 0–1 texture coordinates and rounded corners. */
export function roundedFace(width, height, radius) {
    const geometry = new THREE.ShapeGeometry(roundedRectShape(width, height, radius), 10);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5);
    return geometry;
}

export const lathe = (points, segments = 40) =>
    creaseNormals(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments), 42);

export function polygon(points) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], index) => (index ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    shape.closePath();
    return shape;
}

export const starShape = (points, outer, inner) => polygon(Array.from({ length: points * 2 }, (_, i) => {
    const angle = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const radius = i % 2 ? inner : outer;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}));

/** Joins all meshes that share a material, so a detailed model costs only a few draw calls. */
export function mergeByMaterial(group) {
    group.updateMatrixWorld(true);
    const buckets = new Map();
    const inverse = group.matrixWorld.clone().invert();
    group.traverse((node) => {
        if (!node.isMesh) return;
        const geometry = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
        geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, node.matrixWorld));
        if (!buckets.has(node.material)) buckets.set(node.material, []);
        buckets.get(node.material).push(geometry);
    });
    const merged = new THREE.Group();
    for (const [material, geometries] of buckets) {
        const geometry = new THREE.BufferGeometry();
        for (const name of ['position', 'normal']) {
            const arrays = geometries.map((item) => item.attributes[name].array);
            const data = new Float32Array(arrays.reduce((total, array) => total + array.length, 0));
            let offset = 0;
            for (const array of arrays) {
                data.set(array, offset);
                offset += array.length;
            }
            geometry.setAttribute(name, new THREE.BufferAttribute(data, 3));
        }
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        merged.add(mesh);
    }
    return merged;
}

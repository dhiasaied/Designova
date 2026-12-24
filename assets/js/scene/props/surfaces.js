// Things a design can be printed on or shown on. Every prop has the same small
// interface: { group, format, show(doc) }, and stands on y = 0 facing +z.
import * as THREE from 'three';
import { resizeDocument } from '../../design/document.js';
import { quality } from '../../core/quality.js';
import { gloss, matte, metal } from '../materials.js';
import { designTexture } from '../textures.js';
import { lathe, roundedFace, slab } from '../geometry.js';

class Surface {
    constructor(format, material) {
        this.group = new THREE.Group();
        this.format = format;
        this.material = material;
    }

    show(doc) {
        this.texture = designTexture(resizeDocument(doc, this.format), {}, this.texture);
        if (this.material.map !== this.texture) {
            this.material.map = this.texture;
            this.material.needsUpdate = true;
        }
    }

    add(geometry, material, position = [0, 0, 0], rotation = [0, 0, 0], parent = this.group) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(...position);
        mesh.rotation.set(...rotation);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }
}

const paper = () => new THREE.MeshStandardMaterial({ roughness: 0.82 });
// Screens emit light, so they are not shaded by the room.
const screen = () => new THREE.MeshBasicMaterial({ toneMapped: false });

function poster() {
    const surface = new Surface('poster', paper());
    const [w, h, bar] = [2.4, 3.2, 0.11];
    const frame = gloss('#20183f', 0.35);
    surface.add(slab(w + bar * 2, bar, 0.16, 0.02, 0.015), frame, [0, h + bar * 1.5, 0]);
    surface.add(slab(w + bar * 2, bar, 0.16, 0.02, 0.015), frame, [0, bar / 2, 0]);
    surface.add(slab(bar, h + bar * 2, 0.16, 0.02, 0.015), frame, [-(w + bar) / 2, h / 2 + bar, 0]);
    surface.add(slab(bar, h + bar * 2, 0.16, 0.02, 0.015), frame, [(w + bar) / 2, h / 2 + bar, 0]);
    surface.add(new THREE.BoxGeometry(w, h, 0.03), matte('#ffffff'), [0, h / 2 + bar, -0.05]);
    surface.add(new THREE.PlaneGeometry(w, h), surface.material, [0, h / 2 + bar, -0.03]);
    return surface;
}

function phone() {
    const surface = new Surface('story', screen());
    const [w, h] = [1.15, 2.06];
    const body = new THREE.Group();
    surface.add(slab(w, h, 0.13, 0.17, 0.045), metal('#b9a9f5', 0.32), [0, 0, 0], [0, 0, 0], body);
    surface.add(roundedFace(w - 0.05, h - 0.05, 0.15), gloss('#08060f', 0.12), [0, 0, 0.0665], [0, 0, 0], body);
    const display = surface.add(roundedFace(w - 0.1, h - 0.1, 0.13), surface.material, [0, 0, 0.075], [0, 0, 0], body);
    display.castShadow = false;
    // The story format is a touch wider than the display: crop the sides, never stretch.
    const visible = ((w - 0.1) / (h - 0.1)) / (1080 / 1920);
    const { uv } = display.geometry.attributes;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, (uv.getX(i) - 0.5) * Math.min(1, visible) + 0.5);
    surface.add(roundedFace(0.24, 0.07, 0.035), matte('#000000', 0.3), [0, h / 2 - 0.13, 0.081], [0, 0, 0], body).castShadow = false;
    surface.add(slab(0.03, 0.24, 0.05, 0.012, 0.008), metal('#b9a9f5', 0.32), [w / 2 + 0.005, 0.35, 0], [0, 0, 0], body);
    body.rotation.x = -0.2;
    body.position.set(0, 1.06, 0);
    surface.group.add(body);
    // A little wedge stand.
    surface.add(slab(0.7, 0.16, 0.5, 0.06, 0.04), gloss('#ffffff'), [0, 0.08, 0.12]);
    surface.add(slab(0.44, 1.0, 0.09, 0.06, 0.03), gloss('#ffffff'), [0, 0.5, -0.24], [-0.2, 0, 0]);
    return surface;
}

function mug() {
    const surface = new Surface('square', new THREE.MeshStandardMaterial({ roughness: 0.3, transparent: false }));
    const glaze = gloss('#ffffff', 0.2);
    const segments = Math.round(64 * quality.detail);
    surface.add(lathe([[0, 0.02], [0.5, 0.02], [0.56, 0.05], [0.6, 0.12], [0.6, 1.24], [0.585, 1.28], [0.555, 1.28], [0.54, 1.24], [0.54, 0.16], [0, 0.12]], segments), glaze);
    surface.add(new THREE.CircleGeometry(0.54, 40), gloss('#3a1a10', 0.1), [0, 1.08, 0], [-Math.PI / 2, 0, 0]);
    const curve = new THREE.CatmullRomCurve3([[0.57, 1.04], [0.86, 1.05], [1.02, 0.86], [1.0, 0.52], [0.82, 0.32], [0.57, 0.36]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    surface.add(new THREE.TubeGeometry(curve, 40, 0.075, 14), glaze);
    const height = 0.98;
    const angle = height / 0.603;
    surface.add(new THREE.CylinderGeometry(0.603, 0.603, height, 40, 1, true, -angle / 2, angle), surface.material, [0, 0.68, 0]).castShadow = false;
    surface.group.rotation.y = -0.1;
    return surface;
}

function laptop() {
    const surface = new Surface('slide', screen());
    const shell = metal('#d8d4e6', 0.36);
    const [w, d] = [3.0, 1.95];
    surface.add(slab(w, d, 0.1, 0.12, 0.035), shell, [0, 0.06, 0], [-Math.PI / 2, 0, 0]);
    surface.add(roundedFace(w - 0.36, 0.86, 0.05), matte('#1b1730', 0.7), [0, 0.112, -0.3], [-Math.PI / 2, 0, 0]);
    surface.add(roundedFace(0.98, 0.58, 0.05), matte('#c9c4db', 0.4), [0, 0.112, 0.55], [-Math.PI / 2, 0, 0]);
    const [columns, rows] = [13, 5];
    const keys = new THREE.InstancedMesh(slab(0.17, 0.135, 0.03, 0.025, 0.008), matte('#3a3357', 0.6), columns * rows);
    const place = new THREE.Object3D();
    place.rotation.x = -Math.PI / 2;
    for (let i = 0; i < columns * rows; i += 1) {
        place.position.set((i % columns - (columns - 1) / 2) * 0.198, 0.12, -0.63 + Math.floor(i / columns) * 0.165);
        place.updateMatrix();
        keys.setMatrixAt(i, place.matrix);
    }
    surface.group.add(keys);
    const lid = new THREE.Group();
    const height = 1.86;
    surface.add(slab(w, height, 0.07, 0.12, 0.028), shell, [0, height / 2, 0], [0, 0, 0], lid);
    surface.add(roundedFace(w - 0.06, height - 0.06, 0.1), gloss('#08060f', 0.12), [0, height / 2, 0.037], [0, 0, 0], lid);
    const display = surface.add(roundedFace(w - 0.2, (w - 0.2) * 0.5625, 0.03), surface.material, [0, height / 2 + 0.02, 0.046], [0, 0, 0], lid);
    display.castShadow = false;
    lid.position.set(0, 0.1, -d / 2 + 0.05);
    lid.rotation.x = -0.24;
    surface.group.add(lid);
    return surface;
}

export const surfaces = { poster, phone, mug, laptop };

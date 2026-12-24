// A long table with four objects on it. The camera walks along as the page scrolls.
import * as THREE from 'three';
import { quality } from '../../core/quality.js';
import { addLights, gloss, shadowCatcher } from '../materials.js';
import { slab } from '../geometry.js';
import { surfaces } from '../props/surfaces.js';
import { tools } from '../props/tools.js';
import { Pointer } from '../pointer.js';

const PLACES = {
    poster: { x: -3.7, z: -0.95, turn: 0.1, lean: -0.075 },
    laptop: { x: -0.15, z: 0.3, turn: 0.06 },
    phone: { x: 2.55, z: 0.35, turn: -0.12 },
    mug: { x: 4.45, z: 0.3, turn: -0.2 },
};

const APART = { prop: 6.5, extra: 9 };

// What each scroll stop frames: a centre, the box to fit and the camera angle.
export const STOPS = [
    { name: 'all', centre: [0.35, 1.35, 0], box: [10.4, 4.3], yaw: 0, pitch: 0.12 },
    { name: 'poster', centre: [-3.7, 1.75, -0.8], box: [3.5, 4.2], yaw: 0.34, pitch: 0.04 },
    { name: 'laptop', centre: [-0.15, 0.95, 0], box: [3.9, 2.7], yaw: -0.3, pitch: 0.2 },
    { name: 'phone', centre: [2.55, 1.1, 0.3], box: [2.1, 2.8], yaw: 0.36, pitch: 0.08 },
    { name: 'mug', centre: [4.5, 0.66, 0.3], box: [2.3, 1.9], yaw: -0.3, pitch: 0.24 },
];

export class SurfacesView {
    constructor(element) {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(26, 1, 1.5, 70);
        addLights(this.scene, { position: [-4.5, 9, 8], extent: 8, size: Math.max(1536, quality.shadow), power: 2.5, softness: 5 });
        this.stop = 0;
        this.moving = 1;
        this.ease = { x: 0, y: 0 };

        const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), shadowCatcher(0.2, '#5a1200'));
        wall.position.z = -1.45;
        wall.receiveShadow = true;
        const table = new THREE.Mesh(slab(60, 16, 4.4, 0.1, 0.06), gloss('#fff1e2', 0.42));
        table.position.set(0, -8, 0.75);
        table.receiveShadow = true;
        this.scene.add(wall, table);

        this.props = Object.entries(PLACES).map(([name, place]) => {
            const prop = surfaces[name]();
            const holder = new THREE.Group();
            holder.add(prop.group);
            holder.position.set(place.x, 0, place.z);
            holder.rotation.set(place.lean ?? 0, place.turn, 0);
            this.scene.add(holder);
            return { name, ...place, prop, holder };
        });
        // Everything that slides along the table, with its place in the order of the stops.
        this.movers = this.props.map(({ holder, x }, i) => ({ node: holder, x, order: i + 1, apart: APART.prop }));

        // A few studio tools keep the table from looking like a shop shelf.
        const extras = [['cup', [-1.95, 0.62, 1.0], 0.7, 0.4, 1.5], ['heart', [1.5, 0.42, 1.35], 0.5, -0.3, 2.5], ['swatches', [6.2, 0.62, -0.2], 0.85, -0.3, 5], ['bucket', [-6.3, 0.62, 0.1], 0.9, 0.5, 0]];
        for (const [name, position, scale, turn, order] of extras) {
            const tool = tools[name]();
            tool.position.set(...position);
            tool.scale.setScalar(scale);
            tool.rotation.y = turn;
            this.scene.add(tool);
            this.movers.push({ node: tool, x: position[0], order, apart: APART.extra });
        }
        this.pointer = new Pointer(element, { onMove: () => this.wake(0.9), onLeave: () => this.wake(1.2) });
    }

    show(doc) {
        for (const { prop } of this.props) prop.show(doc);
        this.wake(0.5);
    }

    wake(seconds = 1) {
        this.moving = Math.max(this.moving, seconds);
    }

    setStop(value) {
        if (value === this.stop) return;
        this.stop = value;
        this.wake(0.4);
    }

    resize(width, height) {
        this.narrow = width / height < 0.95;
        this.wake(0.3);
    }

    pose(index) {
        const { centre, box, yaw, pitch } = STOPS[index];
        const half = Math.tan((this.camera.fov * Math.PI) / 360);
        const { aspect } = this.camera;
        // Leave room for the caption: on the left on wide screens, above on phones.
        const [roomX, roomY] = this.narrow ? [1, 0.56] : [index ? 0.56 : 0.94, index ? 0.86 : 0.66];
        const distance = Math.max(box[1] / roomY / 2 / half, box[0] / roomX / 2 / (half * aspect));
        const shiftX = !this.narrow && index ? -distance * half * aspect * 0.4 : 0;
        const shiftY = this.narrow ? distance * half * 0.24 : index ? 0 : distance * half * 0.24;
        const target = new THREE.Vector3(centre[0] + shiftX * Math.cos(yaw), centre[1] + shiftY, centre[2] - shiftX * Math.sin(yaw));
        const position = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance).add(target);
        return { position, target };
    }

    update(delta) {
        const lean = this.pointer.inside ? this.pointer.ndc : { x: 0, y: 0 };
        this.ease.x += (lean.x - this.ease.x) * Math.min(1, delta * 5);
        this.ease.y += (lean.y - this.ease.y) * Math.min(1, delta * 5);
        if (this.moving <= 0) return false;
        this.moving -= delta;
        const from = Math.min(STOPS.length - 1, Math.floor(this.stop));
        const to = Math.min(STOPS.length - 1, from + 1);
        const t = this.stop - from;
        const a = this.pose(from);
        const b = this.pose(to);
        const mix = t * t * (3 - 2 * t);
        // While one object is in focus, the others make room for the caption.
        const focus = from + mix;
        const room = Math.min(1, focus) * (this.narrow ? 0.35 : 1);
        for (const { node, x, order, apart } of this.movers) node.position.x = x + (order - focus) * apart * room;
        const target = a.target.lerp(b.target, mix);
        this.camera.position.copy(a.position.lerp(b.position, mix));
        this.camera.position.x += this.ease.x * 0.5;
        this.camera.position.y = Math.max(0.35, this.camera.position.y + this.ease.y * 0.3);
        this.camera.lookAt(target);
        return true;
    }
}

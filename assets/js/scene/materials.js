import * as THREE from 'three';
import { tier } from '../core/quality.js';

const cache = new Map();
const remember = (key, build) => {
    if (!cache.has(key)) cache.set(key, build());
    return cache.get(key);
};

/** Smooth, slightly glossy plastic: the look of all the studio tools. */
export const gloss = (colour, roughness = 0.32) => remember(`gloss${colour}${roughness}`, () => {
    if (tier === 'low') return new THREE.MeshStandardMaterial({ color: colour, roughness });
    return new THREE.MeshPhysicalMaterial({ color: colour, roughness, clearcoat: 0.7, clearcoatRoughness: 0.16 });
});

export const matte = (colour, roughness = 0.78) => remember(`matte${colour}${roughness}`,
    () => new THREE.MeshStandardMaterial({ color: colour, roughness }));

export const metal = (colour, roughness = 0.25) => remember(`metal${colour}${roughness}`,
    () => new THREE.MeshStandardMaterial({ color: colour, roughness, metalness: 1 }));

/** An invisible surface that only shows the shadows falling on it. */
export const shadowCatcher = (opacity = 0.25, colour = '#1a0b45') =>
    new THREE.ShadowMaterial({ opacity, color: colour, transparent: true });

/** Key light with a soft shadow, plus a gentle sky fill. */
export function addLights(scene, { position = [-4, 8, 9], extent = 7, size = 1024, power = 2.4, fill = 0.55, softness = 5 } = {}) {
    const key = new THREE.DirectionalLight('#fff6ea', power);
    key.position.set(...position);
    key.castShadow = true;
    key.shadow.mapSize.set(size, size);
    key.shadow.radius = softness;
    key.shadow.normalBias = 0.03;
    key.shadow.bias = -0.0004;
    Object.assign(key.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent, near: 0.5, far: 40 });
    scene.add(key, key.target, new THREE.HemisphereLight('#ffffff', '#b9a5ff', fill));
    return key;
}

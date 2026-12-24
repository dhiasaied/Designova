// One WebGL canvas for the whole page. Each "view" owns a scene and a camera and
// is drawn into the rectangle of a normal HTML element, using the scissor test.
import * as THREE from 'three';
import { quality } from '../core/quality.js';
import { createStudioEnvironment } from './environment.js';

export class Stage {
    constructor(canvas, { followScroll = true } = {}) {
        this.canvas = canvas;
        this.followScroll = followScroll;
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.toneMapping = THREE.NeutralToneMapping;
        this.renderer.toneMappingExposure = 1.02;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        this.renderer.setScissorTest(true);
        this.environment = createStudioEnvironment(this.renderer);
        this.entries = [];
        this.last = performance.now();
        this.dirty = true;
        this.lastScroll = -1;

        new ResizeObserver(() => this.resize()).observe(canvas);
        this.resize();
        canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => { this.dirty = true; });
    }

    /** `view` implements { scene, camera, resize(w, h), update(dt, time) => boolean }. */
    add(element, view) {
        view.scene.environment = this.environment;
        view.scene.environmentIntensity = view.environmentIntensity ?? 0.62;
        const entry = { element, view, width: 0, height: 0, visible: false, warm: false };
        this.entries.push(entry);
        return view;
    }

    resize() {
        const { clientWidth: width, clientHeight: height } = this.canvas;
        if (!width || !height) return;
        this.width = width;
        this.height = height;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
        this.renderer.setSize(width, height, false);
        this.dirty = true;
    }

    /** Compiles shaders and uploads textures ahead of the first visit to a view. */
    async warmUp() {
        for (const entry of this.entries) {
            if (entry.warm) continue;
            await this.renderer.compileAsync(entry.view.scene, entry.view.camera).catch(() => {});
            entry.warm = true;
        }
    }

    /** Called by the page's ticker right after the smooth scroll has moved the page. */
    frame(now = performance.now()) {
        const delta = Math.min(0.05, (now - this.last) / 1000);
        this.last = now;
        // The canvas travels with the page, so scrolling never detaches a model from its card.
        const scroll = window.scrollY;
        if (this.followScroll && scroll !== this.lastScroll) {
            this.canvas.style.transform = `translate3d(0, ${scroll}px, 0)`;
            this.lastScroll = scroll;
            this.dirty = true;
        }

        const origin = this.canvas.getBoundingClientRect();
        let draw = this.dirty;
        for (const entry of this.entries) {
            const box = entry.element.getBoundingClientRect();
            const rect = new DOMRect(box.left - origin.left, box.top - origin.top, box.width, box.height);
            const visible = rect.width > 0 && rect.bottom > 0 && rect.top < this.height && rect.right > 0 && rect.left < this.width;
            if (visible !== entry.visible) {
                entry.visible = visible;
                entry.view.onVisible?.(visible);
                draw = true;
            }
            if (!visible) continue;
            entry.rect = rect;
            if (rect.width !== entry.width || rect.height !== entry.height) {
                entry.width = rect.width;
                entry.height = rect.height;
                entry.view.camera.aspect = rect.width / rect.height;
                entry.view.resize?.(rect.width, rect.height);
                entry.view.camera.updateProjectionMatrix();
                draw = true;
            }
            if (entry.view.update(delta, now / 1000)) draw = true;
        }
        if (!draw) return;
        this.dirty = false;
        this.renderer.setViewport(0, 0, this.width, this.height);
        this.renderer.setScissor(0, 0, this.width, this.height);
        this.renderer.clear();
        for (const { visible, rect, view } of this.entries) {
            if (!visible) continue;
            const bottom = this.height - rect.bottom;
            this.renderer.setViewport(rect.left, bottom, rect.width, rect.height);
            this.renderer.setScissor(rect.left, bottom, rect.width, rect.height);
            this.renderer.render(view.scene, view.camera);
        }
    }
}

// The 2D page: draws the design and handles selecting, moving, resizing,
// rotating and writing directly on it.
import { drawDocument, fontString, formatOf, heightOf } from '../design/render.js';

const SNAP = 9; // Screen pixels within which an element sticks to the centre lines.

export class Artboard {
    constructor(root, model) {
        const find = (name) => root.querySelector(`[data-${name}]`);
        this.model = model;
        this.area = find('area');
        this.board = find('artboard');
        this.canvas = find('canvas');
        this.box = find('selection');
        this.writer = find('writer');
        this.guides = { x: find('guide-x'), y: find('guide-y') };
        this.ctx = this.canvas.getContext('2d');
        this.scale = 1;

        model.addEventListener('change', () => this.refresh());
        model.addEventListener('draw', () => this.draw());
        model.addEventListener('select', () => { this.stopWriting(); this.place(); });
        new ResizeObserver(() => this.refresh()).observe(this.area);
        this.board.addEventListener('pointerdown', (event) => this.press(event));
        this.board.addEventListener('dblclick', () => this.write());
        this.board.addEventListener('keydown', (event) => this.key(event));
        this.area.addEventListener('pointerdown', (event) => { if (event.target === this.area) model.select(-1); });
        this.writer.addEventListener('input', () => {
            model.touch(() => { model.element.text = this.writer.value.slice(0, 400); });
            this.fitWriter();
        });
        this.writer.addEventListener('blur', () => this.stopWriting());
        this.writer.addEventListener('keydown', (event) => {
            event.stopPropagation();
            if (event.key === 'Escape') { this.stopWriting(); this.board.focus(); }
        });
        this.writer.addEventListener('pointerdown', (event) => event.stopPropagation());
        this.refresh();
    }

    refresh() {
        const { width, height } = formatOf(this.model.doc);
        const room = this.area.getBoundingClientRect();
        const margin = Math.min(44, room.width * 0.07);
        this.scale = Math.max(0.05, Math.min((room.width - margin * 2) / width, (room.height - margin * 2) / height));
        const [w, h] = [Math.round(width * this.scale), Math.round(height * this.scale)];
        this.board.style.width = `${w}px`;
        this.board.style.height = `${h}px`;
        const density = Math.min(2, window.devicePixelRatio || 1);
        this.canvas.width = w * density;
        this.canvas.height = h * density;
        this.draw();
    }

    draw() {
        drawDocument(this.ctx, this.model.doc, { width: this.canvas.width, skip: this.writing ? this.model.element : null });
        this.place();
    }

    /** Lays the selection frame over the selected element. */
    place() {
        const { element } = this.model;
        this.box.hidden = !element || this.writing === true;
        if (!element) return;
        const h = heightOf(element);
        Object.assign(this.box.style, {
            width: `${element.w * this.scale}px`,
            height: `${h * this.scale}px`,
            transform: `translate(${element.x * this.scale}px, ${element.y * this.scale}px) rotate(${element.rotation ?? 0}deg)`,
        });
    }

    toPage(event) {
        const rect = this.board.getBoundingClientRect();
        return [(event.clientX - rect.left) / this.scale, (event.clientY - rect.top) / this.scale];
    }

    press(event) {
        if (event.button !== 0) return;
        const { model } = this;
        const handle = event.target.dataset?.handle;
        const [x, y] = this.toPage(event);
        if (!handle) model.select(model.hit(x, y));
        const { element } = model;
        if (!element) return;
        event.preventDefault();
        this.stopWriting();
        this.board.focus({ preventScroll: true });
        this.board.setPointerCapture(event.pointerId);
        model.begin();

        const start = { ...element, x0: x, y0: y, h: heightOf(element) };
        const act = handle === 'rotate' ? this.rotate : handle === 'e' ? this.stretch : handle ? this.resize : this.move;
        const move = (moveEvent) => {
            const [px, py] = this.toPage(moveEvent);
            model.touch(() => act.call(this, element, start, px, py, moveEvent, handle));
        };
        const stop = () => {
            this.board.removeEventListener('pointermove', move);
            this.board.removeEventListener('pointerup', stop);
            this.board.removeEventListener('pointercancel', stop);
            this.guides.x.hidden = true;
            this.guides.y.hidden = true;
            model.end();
        };
        this.board.addEventListener('pointermove', move);
        this.board.addEventListener('pointerup', stop);
        this.board.addEventListener('pointercancel', stop);
    }

    move(element, start, x, y, event) {
        const { width, height } = formatOf(this.model.doc);
        element.x = start.x + x - start.x0;
        element.y = start.y + y - start.y0;
        const near = SNAP / this.scale;
        const snapX = !event.altKey && Math.abs(element.x + start.w / 2 - width / 2) < near;
        const snapY = !event.altKey && Math.abs(element.y + start.h / 2 - height / 2) < near;
        if (snapX) element.x = (width - start.w) / 2;
        if (snapY) element.y = (height - start.h) / 2;
        this.guides.x.hidden = !snapX;
        this.guides.y.hidden = !snapY;
    }

    rotate(element, start, x, y, event) {
        const angle = (Math.atan2(y - start.y - start.h / 2, x - start.x - start.w / 2) * 180) / Math.PI - 90;
        const step = event.shiftKey ? 15 : 1;
        let rounded = Math.round(angle / step) * step;
        if (Math.abs(rounded % 90) < 4) rounded = Math.round(rounded / 90) * 90;
        element.rotation = ((rounded + 540) % 360) - 180;
    }

    /** Turns a pointer position into the element's own axes, measured from its centre. */
    local(start, x, y) {
        const angle = (-(start.rotation ?? 0) * Math.PI) / 180;
        const [dx, dy] = [x - start.x - start.w / 2, y - start.y - start.h / 2];
        return [dx * Math.cos(angle) - dy * Math.sin(angle), dx * Math.sin(angle) + dy * Math.cos(angle)];
    }

    /** Applies a new size while the opposite corner (or side) stays where it is. */
    anchor(element, start, width, height, sideX, sideY) {
        const angle = ((start.rotation ?? 0) * Math.PI) / 180;
        const [dx, dy] = [((width - start.w) / 2) * sideX, ((height - start.h) / 2) * sideY];
        const centreX = start.x + start.w / 2 + dx * Math.cos(angle) - dy * Math.sin(angle);
        const centreY = start.y + start.h / 2 + dx * Math.sin(angle) + dy * Math.cos(angle);
        element.x = centreX - width / 2;
        element.y = centreY - height / 2;
    }

    stretch(element, start, x, y) {
        const [localX] = this.local(start, x, y);
        element.w = Math.max(24, localX + start.w / 2);
        this.anchor(element, start, element.w, heightOf(element), 1, element.type === 'text' ? 1 : 0);
    }

    resize(element, start, x, y, event, handle) {
        const [sideX, sideY] = [handle.includes('e') ? 1 : -1, handle.includes('s') ? 1 : -1];
        const [localX, localY] = this.local(start, x, y);
        const width = Math.max(16, localX * sideX + start.w / 2);
        const height = Math.max(16, localY * sideY + start.h / 2);
        if (element.type === 'shape' && event.shiftKey) {
            element.w = width;
            element.h = height;
        } else {
            const factor = Math.max(width / start.w, height / start.h, 12 / start.w);
            element.w = start.w * factor;
            if (element.type === 'text') element.size = Math.min(1200, Math.max(8, start.size * factor));
            else element.h = start.h * factor;
        }
        this.anchor(element, start, element.w, heightOf(element), sideX, sideY);
    }

    write() {
        const { element } = this.model;
        if (element?.type !== 'text' || this.writing) return;
        this.model.begin();
        this.writing = true;
        this.writer.hidden = false;
        this.writer.value = element.text;
        Object.assign(this.writer.style, {
            font: fontString(element, element.size * this.scale),
            lineHeight: String(element.line ?? 1.1),
            letterSpacing: `${element.track ?? 0}em`,
            textAlign: element.align ?? 'left',
            color: this.model.doc.palette[element.fill],
        });
        this.fitWriter();
        this.draw();
        this.writer.focus();
        this.writer.select();
    }

    fitWriter() {
        const { element } = this.model;
        Object.assign(this.writer.style, {
            width: `${element.w * this.scale + 2}px`,
            height: `${heightOf(element) * this.scale}px`,
            transform: `translate(${element.x * this.scale}px, ${element.y * this.scale}px) rotate(${element.rotation ?? 0}deg)`,
        });
    }

    stopWriting() {
        if (!this.writing) return;
        this.writing = false;
        this.writer.hidden = true;
        this.model.end();
        this.draw();
    }

    key(event) {
        const { model } = this;
        const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
        if (event.key === 'Tab' && model.doc.elements.length) {
            // Tab walks through the elements and then leaves the artboard as usual.
            const next = model.selected + (event.shiftKey ? -1 : 1);
            if (next < 0 || next >= model.doc.elements.length) {
                model.select(-1);
                return;
            }
            model.select(next);
        } else if (event.key === 'Escape') {
            model.select(-1);
        } else if (steps && model.element) {
            const distance = event.shiftKey ? 40 : 5;
            model.patch({ x: model.element.x + steps[0] * distance, y: model.element.y + steps[1] * distance });
        } else if ((event.key === 'Delete' || event.key === 'Backspace') && model.element) {
            model.remove();
        } else if (event.key === 'Enter' && model.element?.type === 'text') {
            this.write();
        } else {
            return;
        }
        event.preventDefault();
    }
}

// The open design and its history. Every change goes through commit(), which is
// what makes undo and redo reliable. The view layers only listen.
import { blankDocument, clone, resizeDocument } from '../design/document.js';
import { heightOf } from '../design/render.js';

const HISTORY = 80;

export class DesignModel extends EventTarget {
    constructor({ id, name, document }) {
        super();
        this.id = id;
        this.name = name;
        this.doc = document ? clone(document) : blankDocument();
        this.selected = -1;
        this.past = [];
        this.future = [];
        this.saved = true;
    }

    get element() {
        return this.doc.elements[this.selected] ?? null;
    }

    emit(type) {
        this.dispatchEvent(new Event(type));
    }

    /** Remembers the state before a drag or any other change that lasts several events. */
    begin() {
        this.before ??= clone(this.doc);
    }

    end() {
        if (this.before && JSON.stringify(this.before) !== JSON.stringify(this.doc)) this.remember(this.before);
        this.before = null;
    }

    remember(state) {
        this.past.push(state);
        if (this.past.length > HISTORY) this.past.shift();
        this.future = [];
        this.saved = false;
        this.emit('change');
    }

    commit(change) {
        const before = clone(this.doc);
        const result = change(this.doc);
        if (result) this.doc = result;
        this.remember(before);
    }

    /** Live update without a history entry; call begin() first and end() afterwards. */
    touch(change) {
        change(this.doc);
        this.emit('draw');
    }

    select(index) {
        if (index === this.selected) return;
        this.selected = index;
        this.emit('select');
    }

    travel(from, to) {
        const state = from.pop();
        if (!state) return;
        to.push(this.doc);
        this.doc = state;
        this.saved = false;
        if (this.selected >= this.doc.elements.length) this.selected = -1;
        this.emit('change');
    }

    undo() { this.travel(this.past, this.future); }

    redo() { this.travel(this.future, this.past); }

    add(element) {
        this.commit((doc) => { doc.elements.push(element); });
        this.select(this.doc.elements.length - 1);
    }

    patch(values) {
        if (this.element) this.commit(() => { Object.assign(this.element, values); });
    }

    remove() {
        if (!this.element) return;
        const index = this.selected;
        this.selected = -1;
        this.commit((doc) => { doc.elements.splice(index, 1); });
        this.emit('select');
    }

    duplicate() {
        if (!this.element) return;
        this.add({ ...clone(this.element), x: this.element.x + 40, y: this.element.y + 40 });
    }

    /** Moves an element up or down in the stack. */
    reorder(index, step) {
        const target = index + step;
        if (target < 0 || target >= this.doc.elements.length) return;
        this.commit((doc) => {
            const [element] = doc.elements.splice(index, 1);
            doc.elements.splice(target, 0, element);
        });
        if (this.selected === index) this.selected = target;
        else if (this.selected === target) this.selected = index;
        this.emit('select');
    }

    setFormat(format) {
        if (format !== this.doc.format) this.commit((doc) => resizeDocument(doc, format));
    }

    load(doc) {
        this.selected = -1;
        this.commit(() => clone(doc));
        this.emit('select');
    }

    /** The topmost element under a point, taking rotation into account. */
    hit(x, y) {
        for (let i = this.doc.elements.length - 1; i >= 0; i -= 1) {
            const element = this.doc.elements[i];
            const h = heightOf(element);
            const angle = (-(element.rotation ?? 0) * Math.PI) / 180;
            const [dx, dy] = [x - element.x - element.w / 2, y - element.y - h / 2];
            const [localX, localY] = [dx * Math.cos(angle) - dy * Math.sin(angle), dx * Math.sin(angle) + dy * Math.cos(angle)];
            if (Math.abs(localX) <= element.w / 2 && Math.abs(localY) <= h / 2) return i;
        }
        return -1;
    }
}

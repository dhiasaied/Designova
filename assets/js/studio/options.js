// The bar above the artboard: controls for whatever is selected.
import { catalogue } from '../core/catalogue.js';
import { coarsePointer } from '../core/quality.js';

export function createOptions(bar, model, { icon, onWrite }) {
    const control = (label, onClick, pressed, content) => {
        const node = document.createElement('button');
        node.type = 'button';
        node.className = 'options__button';
        node.title = label;
        node.setAttribute('aria-label', label);
        if (pressed !== null) node.setAttribute('aria-pressed', String(pressed));
        node.append(content);
        node.addEventListener('click', onClick);
        return node;
    };
    const rule = () => Object.assign(document.createElement('span'), { className: 'options__rule' });

    const colours = (element) => model.doc.palette.map((colour, index) => {
        const node = control(`Colour ${index + 1}`, () => model.patch({ fill: index }), element.fill === index, '');
        node.className = 'dot';
        node.style.backgroundColor = colour;
        return node;
    });

    const textControls = (element) => {
        const font = document.createElement('select');
        font.setAttribute('aria-label', 'Font');
        font.append(...Object.entries(catalogue.fonts).map(([key, { label }]) => new Option(label, key, false, key === element.font)));
        font.addEventListener('change', () => model.patch({ font: font.value }));
        const size = document.createElement('input');
        Object.assign(size, { type: 'number', min: 8, max: 1200, value: Math.round(element.size) });
        size.setAttribute('aria-label', 'Text size');
        size.addEventListener('change', () => model.patch({ size: Math.min(1200, Math.max(8, Number(size.value) || element.size)) }));
        const bold = control('Bold', () => model.patch({ weight: element.weight >= 650 ? 400 : 800 }), element.weight >= 650, Object.assign(document.createElement('b'), { textContent: 'B' }));
        bold.hidden = !catalogue.fonts[element.font].variable;
        const align = (value, label) => control(label, () => model.patch({ align: value }), element.align === value, icon(`align${value}`));
        const write = Object.assign(document.createElement('button'), { type: 'button', className: 'options__text', textContent: 'Edit text' });
        write.addEventListener('click', onWrite);
        return [write, font, size, bold, align('left', 'Align left'), align('center', 'Align centre'), align('right', 'Align right'), rule()];
    };

    const render = () => {
        const { element } = model;
        if (!element) {
            const hint = document.createElement('span');
            hint.className = 'options__hint';
            hint.textContent = coarsePointer ? 'Tap something on the page to change it.' : 'Select something on the page to change it. Double-click text to rewrite it.';
            bar.replaceChildren(hint);
            return;
        }
        const label = document.createElement('label');
        const opacity = document.createElement('input');
        Object.assign(opacity, { type: 'range', min: 5, max: 100, value: Math.round((element.opacity ?? 1) * 100) });
        opacity.addEventListener('input', () => {
            model.begin();
            model.touch(() => { model.element.opacity = opacity.value / 100; });
        });
        opacity.addEventListener('change', () => model.end());
        label.append('Opacity', opacity);
        bar.replaceChildren(
            ...(element.type === 'text' ? textControls(element) : []),
            ...colours(element), rule(), label, rule(),
            control('Bring forward', () => model.reorder(model.selected, 1), null, icon('up')),
            control('Send backward', () => model.reorder(model.selected, -1), null, icon('down')),
            control('Duplicate (Ctrl+D)', () => model.duplicate(), null, icon('copy')),
            control('Delete', () => model.remove(), null, icon('trash')),
        );
    };
    model.addEventListener('change', render);
    model.addEventListener('select', render);
    render();
}

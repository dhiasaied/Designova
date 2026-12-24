// The panels on the left: templates, text, shapes, colours, layers and saved designs.
import { catalogue } from '../core/catalogue.js';
import { fontString, formatOf, toCanvas } from '../design/render.js';
import { shapes } from '../design/shapes.js';
import { paletteChips } from '../ui/palettes.js';
import { deleteDesign, listDesigns } from './api.js';

const make = (tag, className, ...children) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
};
const button = (className, label, onClick, ...children) => {
    const node = make('button', className, ...children);
    node.type = 'button';
    if (label) node.setAttribute('aria-label', label);
    node.addEventListener('click', onClick);
    return node;
};

const TEXT = {
    headline: { text: 'Say it loud', font: 'unbounded', weight: 800, scale: 0.125, line: 1.02, track: -0.04 },
    subhead: { text: 'Then say a little more', font: 'onest', weight: 650, scale: 0.055, line: 1.15, track: -0.01 },
    body: { text: 'Details go here, for anyone who came closer.', font: 'onest', weight: 450, scale: 0.034, line: 1.35, track: 0 },
};

export const elementName = (element) => (element.type === 'text'
    ? element.text.replace(/\s+/g, ' ').trim() || 'Empty text'
    : element.shape[0].toUpperCase() + element.shape.slice(1));

export function createPanels(root, model, { icon, say }) {
    const find = (name) => root.querySelector(`[data-${name}]`);

    // Templates
    find('templates').append(...catalogue.templates.map((template) => {
        const open = button('thumb__open', `Use the ${template.name} template`, () => {
            model.load(template.document);
            say(`${template.name} loaded. Undo brings your last design back.`);
        }, toCanvas(template.document, 320));
        return make('div', 'thumb', open, make('span', 'thumb__name', template.name));
    }));

    // Text
    for (const node of root.querySelectorAll('[data-add-text]')) {
        node.addEventListener('click', () => {
            const { scale, ...style } = TEXT[node.dataset.addText];
            const { width, height } = formatOf(model.doc);
            const w = Math.round(width * 0.78);
            model.add({ type: 'text', ...style, size: Math.round(Math.min(width, height) * scale), align: 'left', x: (width - w) / 2, y: height * 0.4, w, fill: 1, rotation: 0, opacity: 1 });
        });
    }
    const fonts = Object.entries(catalogue.fonts).map(([key, font]) => {
        const node = button('', null, () => {
            if (model.element?.type === 'text') model.patch({ font: key });
            else say('Select a text first, then pick a font for it.');
        }, font.label);
        node.style.font = fontString({ font: key, weight: 600 }, 20);
        node.dataset.fontKey = key;
        return node;
    });
    find('fonts').append(...fonts);

    // Shapes
    find('shapes').append(...catalogue.shapes.map((shape) => {
        const canvas = document.createElement('canvas');
        const flat = ['wave', 'squiggle'].includes(shape);
        const wide = ['pill', 'half', 'cloud', 'arrow'].includes(shape);
        const ratio = flat ? 0.25 : wide ? 0.6 : 1;
        canvas.width = 96;
        canvas.height = 96;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#4b16cf';
        ctx.translate(4, 4 + (88 * (1 - ratio)) / 2);
        ctx.beginPath();
        shapes[shape](ctx, 88, 88 * ratio);
        ctx.fill();
        return button('', `Add ${shape}`, () => {
            const { width, height } = formatOf(model.doc);
            const w = Math.min(width, height) * 0.36;
            const h = w * ratio;
            model.add({ type: 'shape', shape, x: (width - w) / 2, y: (height - h) / 2, w, h, fill: 2, rotation: 0, opacity: 1 });
        }, canvas);
    }));

    // Colours
    const names = ['Page', 'Colour 2', 'Colour 3', 'Colour 4', 'Colour 5'];
    const wells = names.map((name, index) => {
        const input = document.createElement('input');
        input.type = 'color';
        input.title = name;
        input.setAttribute('aria-label', name);
        input.addEventListener('input', () => {
            model.begin();
            model.touch((doc) => { doc.palette[index] = input.value; });
        });
        input.addEventListener('change', () => model.end());
        return input;
    });
    find('wells').append(...wells);
    const chips = paletteChips(find('studio-palettes'), {
        selected: null,
        onPick: (colours) => model.commit((doc) => { doc.palette = [...colours]; }),
    });

    // Layers, front to back
    const list = find('layers');
    const drawLayers = () => {
        const { elements, palette } = model.doc;
        if (!elements.length) {
            list.replaceChildren(make('li', 'hint', 'Nothing on the page yet. Add some text or a shape.'));
            return;
        }
        list.replaceChildren(...elements.map((element, index) => {
            const swatch = make('i');
            swatch.style.backgroundColor = palette[element.fill];
            const pick = button('layers__pick', null, () => model.select(index), swatch, make('span', '', elementName(element)));
            const raise = button('layers__move', `Bring ${elementName(element)} forward`, () => model.reorder(index, 1), icon('up'));
            const lower = button('layers__move', `Send ${elementName(element)} backward`, () => model.reorder(index, -1), icon('down'));
            raise.disabled = index === elements.length - 1;
            lower.disabled = index === 0;
            const item = make('li', '', pick, raise, lower);
            item.dataset.active = String(index === model.selected);
            return item;
        }).reverse());
    };

    // Saved designs
    const mine = find('mine');
    const refreshMine = async () => {
        try {
            const designs = await listDesigns();
            if (!designs.length) {
                mine.replaceChildren(make('p', 'hint', 'Nothing saved yet. Press Save and it will appear here.'));
                return;
            }
            mine.replaceChildren(...designs.map((design) => {
                const open = button('thumb__open', `Open ${design.name}`, () => {
                    if (model.saved || window.confirm('Leave without saving your changes?')) {
                        model.saved = true;
                        window.location.assign(`/studio/${design.id}`);
                    }
                }, toCanvas(design.document, 320));
                const erase = button('thumb__delete', `Delete ${design.name}`, async () => {
                    if (!window.confirm(`Delete “${design.name}”? This cannot be undone.`)) return;
                    try {
                        await deleteDesign(design.id);
                        if (design.id === model.id) {
                            model.id = null;
                            model.saved = false;
                            window.history.replaceState(null, '', '/studio');
                        }
                        say('Design deleted.');
                    } catch (error) {
                        say(error.message);
                    }
                    refreshMine();
                }, icon('trash'));
                return make('div', 'thumb', open, erase, make('span', 'thumb__name', design.name));
            }));
        } catch (error) {
            mine.replaceChildren(make('p', 'hint', error.message));
        }
    };

    const sync = () => {
        wells.forEach((input, index) => { input.value = model.doc.palette[index]; });
        chips.press(catalogue.palettes.find(({ colours }) => colours.join() === model.doc.palette.join())?.name);
        const current = model.element?.type === 'text' ? model.element.font : null;
        for (const node of fonts) node.setAttribute('aria-pressed', String(node.dataset.fontKey === current));
        drawLayers();
    };
    model.addEventListener('change', sync);
    model.addEventListener('select', sync);
    sync();

    return {
        refreshMine,
        show(name) {
            for (const body of root.querySelectorAll('[data-panel-body]')) body.hidden = body.dataset.panelBody !== name;
            root.scrollTop = 0;
            if (name === 'mine') refreshMine();
        },
    };
}

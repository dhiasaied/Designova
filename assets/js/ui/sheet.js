// The dialog that opens when a template is chosen on the 3D wall.
import { catalogue } from '../core/catalogue.js';
import { withPalette } from '../design/document.js';
import { toCanvas } from '../design/render.js';
import { paletteChips } from './palettes.js';

export function createSheet(dialog, { onSurfaces, onToggle }) {
    const find = (name) => dialog.querySelector(`[data-sheet-${name}]`);
    const [art, name, format, open] = ['art', 'name', 'format', 'open'].map(find);
    const studio = open.getAttribute('href');
    let doc = null;

    const draw = (template, palette, paletteName) => {
        doc = palette ? withPalette(template.document, palette) : template.document;
        toCanvas(doc, 1100, {}, art);
        const query = new URLSearchParams({ template: template.slug });
        if (paletteName) query.set('palette', paletteName);
        open.href = `${studio}?${query}`;
    };

    const show = (template) => {
        const { label, width, height } = catalogue.formats[template.document.format];
        name.textContent = template.name;
        art.setAttribute('aria-label', `Preview of ${template.name}`);
        format.textContent = `${label}, ${width} × ${height} px`;
        paletteChips(find('palettes'), { selected: null, onPick: (colours, paletteName) => draw(template, colours, paletteName) });
        draw(template);
        dialog.showModal();
        onToggle(true);
    };

    find('close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => onToggle(false));
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    find('surfaces').addEventListener('click', () => {
        // "close" fires a moment after close(); scrolling is paused until then.
        dialog.addEventListener('close', () => onSurfaces(doc), { once: true });
        dialog.close();
    });
    return { show };
}

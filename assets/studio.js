import gsap from 'gsap';
import { paletteByName } from './js/core/catalogue.js';
import { withPalette } from './js/design/document.js';
import { formatOf, loadFonts, toCanvas } from './js/design/render.js';
import { Stage } from './js/scene/Stage.js';
import { PreviewView } from './js/scene/views/PreviewView.js';
import { Artboard } from './js/studio/Artboard.js';
import { DesignModel } from './js/studio/DesignModel.js';
import { saveDesign } from './js/studio/api.js';
import { createOptions } from './js/studio/options.js';
import { createPanels } from './js/studio/panels.js';
import { pressOnly } from './js/ui/palettes.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const icons = $('[data-icons]').content;
const icon = (name) => icons.querySelector(`[data-icon="${name}"] svg`).cloneNode(true);

const status = $('[data-status]');
let quiet;
const say = (message) => {
    status.textContent = message;
    clearTimeout(quiet);
    quiet = setTimeout(() => { status.textContent = ''; }, 6000);
};

const design = JSON.parse($('#design').textContent);
const palette = paletteByName(new URLSearchParams(window.location.search).get('palette'));
if (palette && design.document && !design.id) design.document = withPalette(design.document, palette.colours);

await loadFonts();
const model = new DesignModel(design);
const artboard = new Artboard($('[data-workspace]'), model);
const panel = $('[data-panel]');
const panels = createPanels(panel, model, { icon, say });
createOptions($('[data-options]'), model, { icon, onWrite: () => artboard.write() });
setUpRail();
setUpFormats();
setUpActions();
setUpPreview();
document.documentElement.dataset.ready = 'true';

function setUpRail() {
    const tabs = $$('[data-panel-tab]');
    const compact = window.matchMedia('(max-width: 820px)');
    if (compact.matches) pressOnly(tabs, null);
    tabs.forEach((tab) => tab.addEventListener('click', () => {
        // On phones the panel is a sheet: a second tap closes it.
        const close = compact.matches && panel.classList.contains('panel--open') && tab.getAttribute('aria-pressed') === 'true';
        panel.classList.toggle('panel--open', !close);
        pressOnly(tabs, close ? null : tab);
        panels.show(tab.dataset.panelTab);
    }));
    $('[data-area]').addEventListener('pointerdown', () => {
        if (!compact.matches) return;
        panel.classList.remove('panel--open');
        pressOnly(tabs, null);
    }, true);
}

function setUpFormats() {
    const buttons = $$('[data-format-buttons] button');
    const sync = () => pressOnly(buttons, buttons.find((button) => button.dataset.format === model.doc.format));
    buttons.forEach((button) => button.addEventListener('click', () => model.setFormat(button.dataset.format)));
    model.addEventListener('change', sync);
    sync();
}

function setUpActions() {
    const name = $('[data-name]');
    const [undo, redo, save, share, exporter] = ['undo', 'redo', 'save', 'share', 'export'].map((action) => $(`[data-action="${action}"]`));
    const sync = () => {
        undo.disabled = !model.past.length;
        redo.disabled = !model.future.length;
    };
    model.addEventListener('change', sync);
    sync();
    name.addEventListener('input', () => { model.name = name.value; model.saved = false; });

    const store = async () => {
        artboard.stopWriting();
        save.disabled = true;
        try {
            const sent = JSON.stringify(model.doc);
            const saved = await saveDesign(model).catch((error) => {
                // The design was deleted in another tab: keep the work as a new design.
                if (error.status !== 404 || !model.id) throw error;
                model.id = null;
                return saveDesign(model);
            });
            model.id = saved.id;
            model.saved = sent === JSON.stringify(model.doc);
            window.history.replaceState(null, '', `/studio/${saved.id}`);
            document.title = `${saved.name} · Designova studio`;
            say('Saved.');
            panels.refreshMine();
            return true;
        } catch (error) {
            say(error.message);
            return false;
        } finally {
            save.disabled = false;
        }
    };

    undo.addEventListener('click', () => model.undo());
    redo.addEventListener('click', () => model.redo());
    save.addEventListener('click', store);
    share.addEventListener('click', async () => {
        if ((!model.id || !model.saved) && !(await store())) return;
        try {
            await navigator.clipboard.writeText(window.location.href);
            say('Link copied. Anyone who opens it gets their own copy.');
        } catch {
            say('Copy the address of this page to share it.');
        }
    });
    exporter.addEventListener('click', () => {
        artboard.stopWriting();
        const { width, height } = formatOf(model.doc);
        toCanvas(model.doc, Math.max(width, height)).toBlob((blob) => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `${(model.name || 'design').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design'}.png`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 5000);
            say(`Downloaded at ${width} × ${height} px.`);
        }, 'image/png');
    });

    window.addEventListener('keydown', (event) => {
        if (!(event.ctrlKey || event.metaKey)) return;
        const key = event.key.toLowerCase();
        const typing = event.target.matches('input[type="text"], input[type="number"], textarea');
        if (key === 's') store();
        else if (typing) return;
        else if (key === 'z') (event.shiftKey ? model.redo() : model.undo());
        else if (key === 'y') model.redo();
        else if (key === 'd') model.duplicate();
        else return;
        event.preventDefault();
    });
    window.addEventListener('beforeunload', (event) => { if (!model.saved && model.doc.elements.length) event.preventDefault(); });
}

function setUpPreview() {
    const box = $('[data-preview]');
    const toggle = $('[data-preview-toggle]');
    toggle.addEventListener('click', () => {
        const open = box.classList.toggle('preview--open');
        toggle.setAttribute('aria-pressed', String(open));
    });

    let stage;
    try {
        stage = new Stage($('[data-stage]'), { followScroll: false });
    } catch (error) {
        console.warn('WebGL is not available, the 3D preview is off.', error);
        box.replaceChildren(Object.assign(document.createElement('p'), { className: 'hint', textContent: 'The 3D preview needs WebGL.' }));
        return;
    }
    const element = $('[data-view="preview"]');
    const preview = stage.add(element, new PreviewView(element));
    preview.select('poster');
    preview.show(model.doc);

    // Texture uploads are heavier than redrawing the page, so refresh a few times per second at most.
    let waiting = null;
    const refresh = () => {
        waiting ??= setTimeout(() => {
            waiting = null;
            preview.show(model.doc);
        }, 110);
    };
    model.addEventListener('change', refresh);
    model.addEventListener('draw', refresh);

    const buttons = $$('[data-objects] button');
    buttons.forEach((button) => button.addEventListener('click', () => {
        pressOnly(buttons, button);
        preview.select(button.dataset.object);
    }));
    gsap.ticker.add(() => stage.frame());
    if (['localhost', '127.0.0.1'].includes(window.location.hostname)) window.__designova = { stage, preview, model, artboard };
}

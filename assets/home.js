import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import Lenis from 'lenis';
import { catalogue, templateBySlug } from './js/core/catalogue.js';
import { reducedMotion } from './js/core/quality.js';
import { loadFonts, toCanvas } from './js/design/render.js';
import { Stage } from './js/scene/Stage.js';
import { ColourView } from './js/scene/views/ColourView.js';
import { FormatsView } from './js/scene/views/FormatsView.js';
import { GalleryView } from './js/scene/views/GalleryView.js';
import { HeroView } from './js/scene/views/HeroView.js';
import { LayersView } from './js/scene/views/LayersView.js';
import { PileView } from './js/scene/views/PileView.js';
import { STOPS, SurfacesView } from './js/scene/views/SurfacesView.js';
import { TypeView } from './js/scene/views/TypeView.js';
import { paletteChips, pressOnly } from './js/ui/palettes.js';
import { createSheet } from './js/ui/sheet.js';
import { createTabs } from './js/ui/tabs.js';

gsap.registerPlugin(ScrollTrigger);

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const view = (name) => $(`[data-view="${name}"]`);

const lenis = new Lenis({ anchors: { offset: -80 }, smoothWheel: !reducedMotion });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.lagSmoothing(0);

setUpHeader();
start();

function setUpHeader() {
    const header = $('[data-header]');
    const nav = $('[data-nav]');
    const toggle = $('[data-nav-toggle]');
    const open = (state) => {
        nav.classList.toggle('header__nav--open', state);
        toggle.setAttribute('aria-expanded', String(state));
    };
    toggle.addEventListener('click', () => open(!nav.classList.contains('header__nav--open')));
    nav.addEventListener('click', () => open(false));
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') open(false); });
    const paint = () => header.classList.toggle('header--solid', window.scrollY > window.innerHeight * 0.45);
    window.addEventListener('scroll', paint, { passive: true });
    paint();
}

async function start() {
    let stage;
    try {
        stage = new Stage($('[data-stage]'));
    } catch (error) {
        console.warn('WebGL is not available, showing the plain page.', error);
        document.documentElement.classList.add('no-webgl');
        gsap.ticker.add(() => lenis.raf(performance.now()));
        return;
    }

    const hero = stage.add(view('hero'), new HeroView(view('hero')));
    gsap.ticker.add(() => {
        lenis.raf(performance.now());
        stage.frame();
    });
    hero.enter();
    playHero(hero);

    // Everything below needs real glyphs, so wait for the fonts once.
    await loadFonts();
    hero.paint();
    await nextFrame();
    const views = { hero, ...await setUpTools(stage) };
    await nextFrame();
    views.surfaces = setUpSurfaces(stage);
    await nextFrame();
    views.gallery = setUpGallery(stage, views.surfaces);
    views.pile = stage.add(view('pile'), new PileView(view('pile')));
    stage.warmUp();
    ScrollTrigger.refresh();
    if (window.location.hash) lenis.scrollTo(window.location.hash, { offset: -80, immediate: true });
    document.documentElement.dataset.ready = 'true';
    if (['localhost', '127.0.0.1'].includes(window.location.hostname)) window.__designova = { stage, views, lenis };
}

function nextFrame() {
    return new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve)); });
}

function playHero(hero) {
    if (!reducedMotion) {
        gsap.from('[data-hero-intro] > *', { y: 36, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.09 });
    }
    gsap.timeline({ scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom bottom', scrub: 0.5 }, defaults: { ease: 'none' } })
        .to(hero, { progress: 1, duration: 1 }, 0)
        .to('[data-hero-intro]', { yPercent: -45, duration: 0.24 }, 0)
        .to('[data-hero-intro]', { opacity: 0, duration: 0.15 }, 0.05)
        .set('[data-hero-intro]', { visibility: 'hidden' }, 0.22)
        .to('[data-hero-dawn]', { opacity: 1, duration: 0.32 }, 0.08)
        .fromTo('[data-hero-landing]', { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' }, 0.3);
}

async function setUpTools(stage) {
    const label = $('[data-layers-label]');
    const layers = stage.add(view('layers'), new LayersView(view('layers'), {
        onHover: (name) => {
            label.hidden = !name;
            if (name) label.textContent = name;
        },
    }));
    layers.paint();
    const spread = $('[data-layers-spread]');
    spread.addEventListener('input', () => layers.spread(spread.value / 100, 0.4));
    ScrollTrigger.create({ trigger: view('layers'), start: 'top 70%', once: true, onEnter: () => layers.spread(spread.value / 100, 1.8) });
    await nextFrame();

    const [first] = catalogue.palettes;
    const colour = stage.add(view('colour'), new ColourView(view('colour'), first.colours));
    colour.paint();
    paletteChips($('[data-palettes]'), { selected: first.name, onPick: (colours) => colour.setPalette(colours) });
    await nextFrame();

    const type = stage.add(view('type'), new TypeView(view('type')));
    const input = $('[data-type-input]');
    input.addEventListener('input', () => type.setText(input.value));
    ScrollTrigger.create({ trigger: view('type'), start: 'top 75%', once: true, onEnter: () => type.setText(input.value) });
    const fonts = $$('[data-type-fonts] button');
    fonts.forEach((button) => button.addEventListener('click', () => {
        pressOnly(fonts, button);
        type.setText(input.value, button.dataset.font);
    }));

    const formats = stage.add(view('formats'), new FormatsView(view('formats')));
    formats.paint();
    const buttons = $$('[data-formats] button');
    buttons.forEach((button) => button.addEventListener('click', () => {
        pressOnly(buttons, button);
        formats.setFormat(button.dataset.format);
    }));

    const tabs = createTabs($('[data-tabs]'), $('[data-tabs-thumb]'), {
        scrollTo: (card) => lenis.scrollTo(card, { offset: -160 }),
    });
    lenis.on('scroll', tabs.follow);
    return { layers, colour, type, formats };
}

function setUpSurfaces(stage) {
    const surfaces = stage.add(view('surfaces'), new SurfacesView(view('surfaces')));
    const section = $('[data-surfaces]');
    const picker = $('[data-surface-picker]');
    const buttons = ['three-scoops', 'loud-colour', 'night-market', 'harbour-plan', 'thank-you'].map((slug) => {
        const template = templateBySlug(slug);
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', template.name);
        button.append(toCanvas(template.document, 110));
        button.addEventListener('click', () => {
            pressOnly(buttons, button);
            surfaces.show(template.document);
        });
        return button;
    });
    picker.append(...buttons);
    pressOnly(buttons, buttons[0]);
    surfaces.show(templateBySlug('three-scoops').document);

    const walls = $$('[data-wall]');
    const captions = $$('[data-caption]');
    const stops = $$('[data-stop]');
    let current = -1;
    const arrive = (index) => {
        if (index === current) return;
        current = index;
        walls.forEach((wall, i) => wall.classList.toggle('surfaces__wall--on', i === index));
        captions.forEach((caption, i) => caption.classList.toggle('caption--on', i === index));
        pressOnly(stops, stops[index]);
    };
    arrive(0);

    // Each stop holds still for a while; the camera travels in between.
    const last = STOPS.length - 1;
    const hold = 0.45;
    const travel = (progress) => {
        const position = progress * (last + hold);
        const index = Math.min(last, Math.floor(position));
        const within = position - index;
        return index >= last ? last : index + Math.max(0, (within - hold) / (1 - hold));
    };
    const trigger = ScrollTrigger.create({
        trigger: section, start: 'top top', end: 'bottom bottom',
        onUpdate: ({ progress }) => gsap.to(state, { at: travel(progress), duration: reducedMotion ? 0 : 0.5, ease: 'power2.out', overwrite: true, onUpdate: apply }),
    });
    const state = { at: 0 };
    const apply = () => {
        surfaces.setStop(state.at);
        arrive(Math.round(state.at));
    };
    const goTo = (index) => lenis.scrollTo(trigger.start + ((index + hold * 0.5) / (last + hold)) * (trigger.end - trigger.start), { duration: 1.4 });
    stops.forEach((button, index) => button.addEventListener('click', () => goTo(index)));

    surfaces.present = (doc) => {
        pressOnly(buttons, null);
        surfaces.show(doc);
        goTo(0);
    };
    return surfaces;
}

function setUpGallery(stage, surfaces) {
    const sheet = createSheet($('[data-sheet]'), {
        onSurfaces: (doc) => surfaces.present(doc),
        onToggle: (open) => (open ? lenis.stop() : lenis.start()),
    });
    const gallery = stage.add(view('gallery'), new GalleryView(view('gallery'), { onOpen: sheet.show }));
    gallery.paint();
    lenis.on('scroll', ({ velocity }) => { gallery.scrollPush = gsap.utils.clamp(-4, 4, Math.abs(velocity) * 0.09); });
    $$('[data-gallery-move]').forEach((button) => button.addEventListener('click', () => gallery.nudge(Number(button.dataset.galleryMove))));
    const kinds = $$('[data-kinds] button');
    kinds.forEach((button) => button.addEventListener('click', () => {
        pressOnly(kinds, button);
        gallery.setKind(button.dataset.kind || null);
    }));
    $$('[data-template]').forEach((link) => link.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        sheet.show(templateBySlug(link.dataset.template));
    }));
    return gallery;
}

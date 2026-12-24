import { catalogue } from '../core/catalogue.js';

/** Fills a container with one button per palette. */
export function paletteChips(container, { selected, onPick }) {
    const press = (name) => {
        for (const chip of container.children) chip.setAttribute('aria-pressed', String(chip.dataset.palette === name));
    };
    container.replaceChildren(...catalogue.palettes.map(({ name, colours }) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip';
        chip.dataset.palette = name;
        chip.title = name;
        chip.setAttribute('aria-label', name);
        chip.append(...colours.map((colour) => {
            const swatch = document.createElement('i');
            swatch.style.backgroundColor = colour;
            return swatch;
        }));
        chip.addEventListener('click', () => {
            press(name);
            onPick(colours, name);
        });
        return chip;
    }));
    press(selected);
    return { press };
}

/** Marks one button of a group as pressed. */
export function pressOnly(buttons, active) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === active));
}

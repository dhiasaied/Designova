// The catalogue printed by the server: formats, fonts, shapes, palettes, templates.
export const catalogue = JSON.parse(document.getElementById('catalogue').textContent);

export const templateBySlug = (slug) => catalogue.templates.find((template) => template.slug === slug);
export const paletteByName = (name) => catalogue.palettes.find((palette) => palette.name === name);

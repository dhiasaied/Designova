# Designova

> A design studio in the browser, presented through a fully interactive 3D website. Arrange type, shapes and colour, then see the result on real objects.

![Designova home page: nine glossy 3D tools floating in a violet-to-teal sky](docs/screenshots/hero.jpg)

## Project Name

**Designova**

## Overview

Designova is a Symfony application with two connected parts:

- **The home page**, a scroll-driven 3D experience. Nine procedural models float in a gradient sky, fly onto a poster as the visitor scrolls, and lead into interactive tool cards, a table of mockups, a curved wall of templates and a small physics playground.
- **The studio**, a working design editor with templates, text, shapes, colours, layers, undo and redo, PNG export, saved designs and a live 3D preview.

Both parts share one drawing engine. The artwork on a 3D mug, the thumbnail in the template panel and the exported PNG all come from the same document and the same code.

The visual direction is inspired by the Canva home page: its vertical colour gradient, rows of playful objects, pill navigation and bright card grid. The code, 3D models, templates, copy and brand are original, and Designova is not affiliated with Canva.

## Project Objectives

- Turn a familiar landing page style into a real-time 3D environment rather than a set of images or videos.
- Make every interactive section demonstrate something the product really does.
- Let visitors create, save and export a design without an account.
- Stay responsive and usable on desktop, tablet and mobile, with mouse, touch and keyboard.
- Keep the project simple to run: no database, no JavaScript bundler and no Node.js build step.

## Features

### Home page

| Section | What it does |
| --- | --- |
| Hero | Nine 3D tools that react to hover, can be dragged and spring back, and burst into confetti when clicked. Scrolling assembles them on a poster. |
| Layers | A real template separated into five sheets. Drag to turn it, use the slider to spread it, hover to name a layer. |
| Colour | Six palettes that recolour a fan of swatches and a poster. |
| Type | Any word of up to eight characters becomes solid 3D letters in one of four fonts. |
| Formats | One design flips and returns laid out as a poster, square, story or slide. |
| Surfaces | A camera travels between a framed poster, a laptop, a phone and a mug, all showing the chosen design. |
| Templates | Twelve templates on two curved, draggable rows, with filters, a preview dialog and a plain list for keyboard users. |
| Finale | The tools fall into a heap that can be pushed and kicked with the pointer. |

### Studio

- Twelve templates, twenty-four shapes, eight font styles and four formats
- Select, move, resize, rotate, duplicate, reorder and delete elements directly on the page
- Centre guides that snap while moving (hold <kbd>Alt</kbd> to switch them off)
- Text editing in place, with font, size, weight and alignment controls
- Five shared colours per design, so changing one updates every element that uses it
- Automatic layout when the format changes
- Undo and redo history of up to 80 steps
- PNG export at the full size of the format
- Saving, reopening and deleting designs, linked to an anonymous browser cookie
- Shareable links: the owner edits the original, anyone else opens a copy
- Live 3D preview on a poster, laptop, phone or mug

| Shortcut | Action |
| --- | --- |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd> | Undo / redo |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | Save |
| <kbd>Ctrl</kbd> + <kbd>D</kbd> | Duplicate |
| <kbd>Tab</kbd> | Step through the elements |
| Arrow keys (with <kbd>Shift</kbd> for larger steps) | Move the selected element |
| <kbd>Enter</kbd> | Edit the selected text |
| <kbd>Delete</kbd> | Remove the selected element |

On macOS, use <kbd>Cmd</kbd> instead of <kbd>Ctrl</kbd>.

## Technologies Used

| Area | Technology |
| --- | --- |
| Back end | PHP 8.2+, Symfony 7.4 |
| Templates | Twig |
| Assets | Symfony AssetMapper with an import map |
| 3D | Three.js 0.187 (WebGL) |
| Animation | GSAP 3.15 with ScrollTrigger |
| Smooth scrolling | Lenis 1.3 |
| Front end | Modern JavaScript modules, Canvas 2D, CSS |
| Storage | JSON files on the server |
| Tests | PHPUnit 11.5 |

## UI/UX Design

- **Colour:** a violet, blue, teal and white gradient carries the hero, the studio bar and the finale. Each tool card and each surface stop has its own bright gradient.
- **Typography:** Onest is used for the interface. Unbounded, Fraunces, Anton, Alfa Slab One, Londrina Solid and Space Mono give the designs their character. All fonts are self-hosted under the SIL Open Font License, and the licences are stored beside them.
- **3D language:** rounded, glossy models lit like a small photo studio, with soft shadows on posters, walls and tables.
- **Motion:** scroll controls the large movements, while springs and short GSAP timelines answer direct interaction.
- **Accessibility:** semantic HTML, a skip link, visible focus styles, labelled controls, a keyboard-operable artboard, and a text list of the templates shown in 3D. The `prefers-reduced-motion` setting removes smooth wheel scrolling, idle movement and entrance animation.

## Project Architecture

```mermaid
flowchart LR
    subgraph Server["Symfony"]
        Data["data/*.json"] --> Catalogue
        Catalogue --> Pages["Home and Studio controllers"]
        Catalogue --> Validator["DocumentValidator"]
        Api["Design API"] --> Validator
        Api --> Store["DesignStore"]
        Store --> Files["var/storage"]
    end
    subgraph Browser
        Engine["Design engine (Canvas 2D)"]
        Stage["Stage (one WebGL canvas)"]
        Editor["Studio editor"]
        Engine -->|textures| Stage
        Engine --> Editor
        Editor -->|live preview| Stage
    end
    Pages -->|catalogue as JSON| Engine
    Editor -->|save, open, delete| Api
```

- **A design is data.** A document contains a format, five colours and a list of elements. Elements refer to colours by position, which makes instant recolouring possible.
- **One renderer.** `assets/js/design/render.js` draws every thumbnail, texture, artboard and export.
- **One canvas, many scenes.** `Stage` draws each scene into the rectangle of an HTML element by using the scissor test. The canvas travels with the page, so models stay attached to their cards while scrolling.
- **Models from code.** All geometry is generated with JavaScript. The 3D letters are traced from the loaded web fonts and then extruded.

### HTTP endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Home page |
| `GET` | `/studio` | New design, optionally with `?template=<slug>&palette=<name>` |
| `GET` | `/studio/{id}` | Open a saved design, or a copy of it |
| `GET` | `/api/designs` | List the visitor's designs |
| `POST` | `/api/designs` | Save a new design |
| `PUT` | `/api/designs/{id}` | Update an owned design |
| `DELETE` | `/api/designs/{id}` | Delete an owned design |

## Installation

### Requirements

- PHP 8.2 or later with the `ctype` and `iconv` extensions
- Composer 2
- A modern browser with WebGL 2

Node.js and a database are not required.

### Steps

From the project folder:

```bash
composer install
```

Composer also downloads the JavaScript packages listed in `importmap.php`. To download them again manually:

```bash
php bin/console importmap:install
```

## Getting Started

Start the development server:

```bash
php -S 127.0.0.1:5265 -t public config/dev-router.php
```

Then open <http://127.0.0.1:5265>. The first request takes longer because Symfony builds its cache. Enabling OPcache makes later requests faster. The home page loads a full 3D scene, so close other heavy programs if the computer is short of memory.

Run the tests:

```bash
php vendor/bin/phpunit
```

Prepare a production build:

```bash
composer install --no-dev --optimize-autoloader
php bin/console asset-map:compile --env=prod
php bin/console cache:clear --env=prod
```

> [!NOTE]
> Compiled files in `public/assets` take priority over the sources. Delete that folder before continuing development, otherwise changes to CSS and JavaScript will not appear.

## Project Structure

```text
designova/
├── assets/
│   ├── fonts/              Self-hosted fonts and their licences
│   ├── images/             Site icon
│   ├── js/
│   │   ├── core/           Catalogue access and device quality settings
│   │   ├── design/         Document helpers, shapes and the shared renderer
│   │   ├── scene/          Stage, lighting, materials and geometry helpers
│   │   │   ├── props/      The nine tools and the four mockup objects
│   │   │   └── views/      One class per 3D scene
│   │   ├── studio/         Model, artboard, panels, options and API client
│   │   └── ui/             Tabs, palettes and the template dialog
│   ├── styles/             Base, home, studio and font styles
│   ├── home.js             Home page entry point
│   └── studio.js           Studio entry point
├── config/                 Symfony configuration and the development router
├── data/                   Formats, fonts, shapes, palettes and templates
├── docs/screenshots/       Images used in this document
├── public/                 Web root
├── src/
│   ├── Controller/         Pages and the JSON API
│   ├── Design/             Catalogue, validation and storage
│   ├── EventListener/      Security headers and input errors
│   ├── Http/               Visitor cookie, JSON body and CSP nonce
│   └── Twig/               Template helpers
├── templates/              Twig templates
└── tests/                  PHPUnit tests
```

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_ENV` | `dev` | Symfony environment. Use `prod` on a server. |
| `APP_SECRET` | empty in `.env` | Symfony secret. Set a private value in `.env.local` for production. |
| `DEFAULT_URI` | `http://localhost` | Base address for URLs generated outside a request. |
| `APP_MAX_DESIGNS` | `40` | Number of designs one visitor can keep. |

Content is stored in two files:

- `data/catalogue.json` defines the formats, fonts, shapes and palettes. A new font or shape also needs its font face or drawing function in `assets/`.
- `data/templates.json` contains the templates. A valid new entry appears in both the gallery and the studio.

Saved designs are written to `var/storage/<environment>`. This folder must be writable and should be included in backups.

## Screenshots & Preview

| The tools land on the poster | Layers and colour |
| --- | --- |
| ![Tools assembled on a poster](docs/screenshots/landing.jpg) | ![Interactive tool cards](docs/screenshots/tools.jpg) |

| One design on four objects | The phone stop |
| --- | --- |
| ![Poster, laptop, phone and mug on a table](docs/screenshots/surfaces.jpg) | ![Phone mockup close-up](docs/screenshots/surfaces-phone.jpg) |

| Template wall | Finale |
| --- | --- |
| ![Curved wall of templates](docs/screenshots/templates.jpg) | ![Heap of 3D tools](docs/screenshots/finale.jpg) |

![Designova studio with the live 3D preview](docs/screenshots/studio.jpg)

| Mobile hero | Mobile studio | Mobile finale |
| --- | --- | --- |
| ![Hero on a phone](docs/screenshots/mobile-hero.jpg) | ![Studio on a phone](docs/screenshots/mobile-studio.jpg) | ![Finale on a phone](docs/screenshots/mobile-finale.jpg) |

## Video Presentation

No video presentation is available in the repository yet.

## Performance & Optimization

- A single WebGL context serves every scene on the home page.
- Only scenes inside the viewport are updated and drawn. Most tool cards and the surfaces scene pause when nothing changes.
- Meshes that share a material are merged, and keyboard keys and confetti use instancing.
- Three quality levels adjust pixel ratio, texture size, shadow size, model detail and the number of physics bodies to the device.
- Scenes are created in stages after the hero, and their shaders are compiled ahead of use.
- Preview textures in the studio are refreshed at a limited rate while editing.
- No 3D model files, images or videos are downloaded for the 3D scenes.

## Responsive Design

- The hero changes from two rows of tools to a three-by-three grid on portrait screens.
- Cameras reframe their subject for every aspect ratio and leave room for captions beside or above it.
- The tool cards move from a twelve-column grid to paired and then single columns.
- In the studio, side panels become a bottom sheet and the 3D preview becomes a floating window on small screens.
- Vertical swipes scroll the page while horizontal gestures control the 3D scenes.

Layouts were checked in Chrome at 1440 × 810, 820 × 1180 and 390 × 844 pixels. Tablet and phone sizes were emulated.

If WebGL is unavailable, the home page keeps its text, links and template list, and the studio works without the 3D preview.

## Security

- A strict Content Security Policy limits resources to the application itself and uses a new script nonce for each request.
- Additional headers prevent framing and content-type sniffing, and disable camera, microphone and location access.
- The API accepts JSON only, with a 64 KB limit per request.
- Designs are rebuilt from a list of allowed fields. Formats, fonts and shapes must exist in the catalogue, colours must be valid, and numbers are clamped.
- The visitor key is random and stored in an `HttpOnly`, `SameSite=Lax` cookie. The server stores only its hash.
- Changing another visitor's design returns the same response as a design that does not exist.
- Saved files are kept outside the web root.

Designova has no user accounts or rate limiting. Anyone who has the link to a saved design can view and copy it. Clearing browser cookies removes the ability to edit earlier designs.

## Future Improvements

- User accounts, so designs can follow a person across devices
- Image uploads and background photos
- Multi-selection, grouping and alignment tools
- PDF and SVG export
- Multi-page documents
- Rate limiting for the public API
- Automated browser tests and checks on physical devices

## Author

Dhia Eddine Saied - Full Stack Developer and UI/UX Designer

* GitHub: [@dhiasaied](https://github.com/dhiasaied)
* LinkedIn: [saied-dhia](https://www.linkedin.com/in/saied-dhia)
* TikTok: [@devdhia](https://www.tiktok.com/@devdhia)

## License

© Dhia Eddine Saied — All Rights Reserved.

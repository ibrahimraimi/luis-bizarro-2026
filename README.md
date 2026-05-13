# Luis Bizarro Portfolio

[![Screenshot of Website](public/shared/thumbnail.png)](https://bizar.ro/)

Luis Bizarro's portfolio, modernized and migrated to a Vite-based architecture in 2026. [Site of the Day on Awwwards at June 14, 2024.](https://www.awwwards.com/sites/luis-bizarro)

# Overview

This project is a modernized version of the 2024 portfolio. The core objective was to migrate the legacy Express/Twig setup to a high-performance **Vite** environment while preserving the original WebGL-heavy experience.

The architecture has been modularized for better maintainability. Instead of a monolithic HTML file, the project now uses **HTML partials** (located in `src/views/`) injected via `vite-plugin-html-inject`. This allows for a clean separation of the header, about section, and individual project showcases.

The site continues to feature [OGL](https://github.com/oframe/ogl) for mouse fluid effects and [Lenis](https://lenis.darkroom.engineering/) for smooth scrolling. All media assets are managed with a device-aware loading system to ensure optimal performance across desktop and mobile.

# Tech Stack

- **Bundler:** Vite 8
- **WebGL:** OGL
- **Animations:** GSAP
- **Scrolling:** Lenis
- **Styling:** SCSS (with modular architecture)
- **HTML:** Modular partials with `vite-plugin-html-inject`

# Quick Start

```sh
# Clone the project.
git clone https://github.com/ibrahimraimi/luis-bizarro-2026.git

# Install dependencies.
bun install

# Run the development server.
bun run dev

# Build for production.
bun run build
```

# Luis Bizarro Portfolio Rebuild Plan (2026)

## Goal
Rebuild the Luis Bizarro portfolio using [Vite](https://vitejs.dev/) to improve developer experience, performance, and maintainability, while preserving the high-end WebGL fluid simulation and creative animations.

## Tech Stack Decisions
- **Build Tool**: [Vite](https://vitejs.dev/) - Replaces Rollup for faster HMR and modern bundling.
- **WebGL Engine**: [OGL](https://github.com/oframe/ogl) - Minimalist WebGL library already in use.
- **Animations**: [GSAP](https://greensock.com/gsap/) - Recommended for timeline-based animations and transitions.
- **Smooth Scroll**: [Lenis](https://github.com/darkroomengineering/lenis) - Maintain the current smooth scrolling experience.
- **Styling**: [Sass (SCSS)](https://sass-lang.com/) - Using modern SCSS with CSS Variables for theme management.
- **Shader Support**: `vite-plugin-glsl` - To handle `.glsl` files with imports and modularity.
- **State Management**: [Zustand](https://github.com/pmndrs/zustand) or simple **Signal-like** patterns (replaces MobX if needed for simpler UI state).

## Project Structure
```text
/bizarro-2026
├── public/              # Static assets (images, fonts, videos)
├── src/
│   ├── gl/              # WebGL Engine
│   │   ├── core/        # Canvas, Renderer, Camera
│   │   ├── scenes/      # Home, Projects, etc.
│   │   ├── shaders/     # Modular GLSL files
│   │   └── utils/       # GL-specific helpers
│   ├── styles/          # SCSS files (base, components, utils)
│   ├── views/           # Main application views.
│   ├── components/      # Reusable components
│   ├── ui/              # DOM elements and UI logic
│   ├── utils/           # General utilities (DOM, math, etc.)
│   ├── constants.js     # Global constants
│   └── main.js          # Entry point
├── index.html           # Main entry
└── vite.config.js       # Vite configuration
```

## Component Architecture
- **GL Components**: Each scene (Home, Media, etc.) will be a class or module that manages its own meshes and programs.
- **UI Components**: Simple DOM-based modules that interact with the GL layer via a shared event bus or state.

## Routing Strategy
- **Single Page Application (SPA)**: Custom router or simple hash-based routing to allow for seamless GL transitions between pages without reloading the WebGL context.

## State Management
- Use a central `Store` for global settings (e.g., `isMobile`, `scrollProgress`, `activeScene`).
- Avoid heavy reactivity where not needed; use direct references for high-performance GL updates.

## Styling Approach
- Use SCSS for nesting and mixins.
- Leverage CSS Variables for everything that needs to be updated dynamically (colors, offsets).
- Mobile-first approach using `include-media` patterns.

## Performance Considerations
- **Texture Compression**: Use KTX2 or highly optimized WebP for textures.
- **Shader Optimization**: Minimize per-pixel calculations in the fluid simulation.
- **Lazy Loading**: Only initialize GL components when needed.

## Migration Steps
1. **Setup Vite**: Configure `vite.config.js` with GLSL support.
2. **Global Styles**: Migrate SCSS variables and base styles.
3. **Core GL**: Port `Canvas.js` and setup the rendering loop.
4. **Fluid Simulation**: Port the fluid sim shaders and FBO logic.
5. **Scenes**: Port `Home.js`, `Media.js`, etc., converting them to the new structure.
6. **UI/Templates**: Convert Twig templates into `index.html` structure or dynamic DOM creation logic.
7. **Refinement**: Add GSAP transitions and fine-tune Lenis integration.

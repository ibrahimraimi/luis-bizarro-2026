import Lenis from "lenis";
import AutoBind from "auto-bind";
import debounce from "lodash/debounce";
import {
  Camera,
  Color,
  Geometry,
  Post,
  Program,
  Mesh,
  Renderer,
  RenderTarget,
  Vec2,
} from "ogl";

import { Home } from "@/gl/scenes/home";
import { BREAKPOINT_PHONE } from "@/constants";

import fragment from "@/gl/shaders/fragment.glsl";
import curlShader from "@/gl/shaders/curl-shader.glsl";
import baseVertex from "@/gl/shaders/base-vertex.glsl";
import clearShader from "@/gl/shaders/clear-shader.glsl";
import splatShader from "@/gl/shaders/splat-shader.glsl";
import pressureShader from "@/gl/shaders/pressure-shader.glsl";
import vorticityShader from "@/gl/shaders/vorticity-shader.glsl";
import advectionShader from "@/gl/shaders/advection-shader.glsl";
import divergenceShader from "@/gl/shaders/divergence-shader.glsl";
import gradientSubtractShader from "@/gl/shaders/gradient-subtract-shader.glsl";
import advectionManualFilteringShader from "@/gl/shaders/advection-manual-filtering-shader.glsl";

// Simulation constants
const SIMULATION_RESOLUTION = 128;
const DYE_RESOLUTION = 512;
const ITERATIONS = 3;

let densityDissipation = 0.93;
let velocityDissipation = 0.9;
let pressureDissipation = 0.8;
let curlStrength = 20;
let radius = 0.3;

const texelSize = {
  value: new Vec2(1 / SIMULATION_RESOLUTION),
};

const lastMouse = new Vec2();

const KEYS = {
  37: "left",
  38: "up",
  39: "right",
  40: "down",
  65: "a",
  66: "b",
};

const KONAMI = [
  "up",
  "up",
  "down",
  "down",
  "left",
  "right",
  "left",
  "right",
  "b",
  "a",
];

// Helper functions
function getSupportedFormat(gl, internalFormat, format, type) {
  if (!supportRenderTextureFormat(gl, internalFormat, format, type)) {
    switch (internalFormat) {
      case gl.R16F:
        return getSupportedFormat(gl, gl.RG16F, gl.RG, type);
      case gl.RG16F:
        return getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, type);
      default:
        return null;
    }
  }
  return { internalFormat, format };
}

function supportRenderTextureFormat(gl, internalFormat, format, type) {
  let texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null);

  let fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );

  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  return status == gl.FRAMEBUFFER_COMPLETE;
}

function createDoubleFBO(gl, options = {}) {
  const fbo = {
    read: new RenderTarget(gl, options),
    write: new RenderTarget(gl, options),
    swap: () => {
      let temp = fbo.read;
      fbo.read = fbo.write;
      fbo.write = temp;
    },
  };
  return fbo;
}

export class Canvas {
  constructor() {
    AutoBind(this);

    this.createRenderer();
    this.createScroll();
    this.createCamera();
    this.setupSimulationConfig();
    this.createPost();
    this.createMouseFluid();
    this.createScene();

    this.onResize();
    this.onResizeDebounced = debounce(this.onResize, 400);
    window.addEventListener("resize", this.onResizeDebounced);

    this.onLoop();

    this.isKonami = false;
    this.konamiCodePosition = 0;
    document.addEventListener("keydown", this.onKeydown);
  }

  createRenderer() {
    this.renderer = new Renderer({
      alpha: true,
      antialias: true,
      dpr: window.devicePixelRatio,
    });

    this.gl = this.renderer.gl;
    this.gl.canvas.classList.add("canvas");
    document.body.appendChild(this.gl.canvas);
  }

  createScroll() {
    this.lenis = new Lenis();
  }

  createCamera() {
    this.camera = new Camera(this.gl);
    this.camera.fov = 45;
    this.camera.position.z = 2;
  }

  setupSimulationConfig() {
    const gl = this.gl;
    this.supportLinearFiltering =
      gl.renderer.extensions[
        `OES_texture_${gl.renderer.isWebgl2 ? `` : `half_`}float_linear`
      ];
    this.halfFloat = gl.renderer.isWebgl2
      ? gl.HALF_FLOAT
      : gl.renderer.extensions["OES_texture_half_float"].HALF_FLOAT_OES;
    this.filtering = this.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    if (gl.renderer.isWebgl2) {
      this.rgba = getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, this.halfFloat);
      this.rg = getSupportedFormat(gl, gl.RG16F, gl.RG, this.halfFloat);
      this.r = getSupportedFormat(gl, gl.R16F, gl.RED, this.halfFloat);
    } else {
      this.rgba = getSupportedFormat(gl, gl.RGBA, gl.RGBA, this.halfFloat);
      this.rg = this.rgba;
      this.r = this.rgba;
    }

    gl.renderer.getExtension("OES_standard_derivatives");
  }

  createPost() {
    this.post = new Post(this.gl);
    this.pass = this.post.addPass({
      fragment,
      uniforms: {
        tFluid: { value: null },
        uTime: { value: 0 },
      },
    });
  }

  createMouseFluid() {
    const gl = this.gl;

    this.density = createDoubleFBO(gl, {
      width: DYE_RESOLUTION,
      height: DYE_RESOLUTION,
      type: this.halfFloat,
      format: this.rgba?.format,
      internalFormat: this.rgba?.internalFormat,
      minFilter: this.filtering,
      depth: false,
    });

    this.velocity = createDoubleFBO(gl, {
      width: SIMULATION_RESOLUTION,
      height: SIMULATION_RESOLUTION,
      type: this.halfFloat,
      format: this.rg?.format,
      internalFormat: this.rg?.internalFormat,
      minFilter: this.filtering,
      depth: false,
    });

    this.pressure = createDoubleFBO(gl, {
      width: SIMULATION_RESOLUTION,
      height: SIMULATION_RESOLUTION,
      type: this.halfFloat,
      format: this.r?.format,
      internalFormat: this.r?.internalFormat,
      minFilter: gl.NEAREST,
      depth: false,
    });

    this.divergence = new RenderTarget(gl, {
      width: SIMULATION_RESOLUTION,
      height: SIMULATION_RESOLUTION,
      type: this.halfFloat,
      format: this.r?.format,
      internalFormat: this.r?.internalFormat,
      minFilter: gl.NEAREST,
      depth: false,
    });

    this.curl = new RenderTarget(gl, {
      width: SIMULATION_RESOLUTION,
      height: SIMULATION_RESOLUTION,
      type: this.halfFloat,
      format: this.r?.format,
      internalFormat: this.r?.internalFormat,
      minFilter: gl.NEAREST,
      depth: false,
    });

    this.triangle = new Geometry(gl, {
      position: { size: 2, data: new Float32Array([-1, -1, 3, -1, -1, 3]) },
      uv: { size: 2, data: new Float32Array([0, 0, 2, 0, 0, 2]) },
    });

    this.clearProgram = new Mesh(gl, {
      geometry: this.triangle,
      program: new Program(gl, {
        vertex: baseVertex,
        fragment: clearShader,
        uniforms: {
          texelSize,
          uTexture: { value: null },
          value: { value: pressureDissipation },
        },
        depthTest: false,
        depthWrite: false,
      }),
    });

    this.splatProgram = new Mesh(gl, {
      geometry: this.triangle,
      program: new Program(gl, {
        vertex: baseVertex,
        fragment: splatShader,
        uniforms: {
          texelSize,
          uTarget: { value: null },
          aspectRatio: { value: 1 },
          color: { value: new Color() },
          point: { value: new Vec2() },
          radius: { value: radius / 100 },
        },
        depthTest: false,
        depthWrite: false,
      }),
    });

    this.advectionProgram = new Mesh(gl, {
      geometry: this.triangle,
      program: new Program(gl, {
        vertex: baseVertex,
        fragment: this.supportLinearFiltering
          ? advectionShader
          : advectionManualFilteringShader,
        uniforms: {
          texelSize,
          dyeTexelSize: { value: new Vec2(1 / DYE_RESOLUTION) },
          uVelocity: { value: null },
          uSource: { value: null },
          dt: { value: 0.016 },
          dissipation: { value: 1 },
        },
        depthTest: false,
        depthWrite: false,
      }),
    });

    this.divergenceProgram = new Mesh(gl, {
      geometry: this.triangle,
      program: new Program(gl, {
        vertex: baseVertex,
        fragment: divergenceShader,
        uniforms: {
          texelSize,
          uVelocity: { value: null },
        },
        depthTest: false,
        depthWrite: false,
      }),
    });

    this.curlProgram = new Mesh(gl, {
      geometry: this.triangle,
      program: new Program(gl, {
        vertex: baseVertex,
        fragment: curlShader,
        uniforms: {
          texelSize,
          uVelocity: { value: null },
        },
        depthTest: false,
        depthWrite: false,
      }),
    });

    this.vorticityProgram = new Mesh(gl, {
      geometry: this.triangle,
      program: new Program(gl, {
        vertex: baseVertex,
        fragment: vorticityShader,
        uniforms: {
          texelSize,
          uVelocity: { value: null },
          uCurl: { value: null },
          curl: { value: curlStrength },
          dt: { value: 0.016 },
        },
        depthTest: false,
        depthWrite: false,
      }),
    });

    this.pressureProgram = new Mesh(gl, {
      geometry: this.triangle,
      program: new Program(gl, {
        vertex: baseVertex,
        fragment: pressureShader,
        uniforms: {
          texelSize,
          uPressure: { value: null },
          uDivergence: { value: null },
        },
        depthTest: false,
        depthWrite: false,
      }),
    });

    this.gradientSubtractProgram = new Mesh(gl, {
      geometry: this.triangle,
      program: new Program(gl, {
        vertex: baseVertex,
        fragment: gradientSubtractShader,
        uniforms: {
          texelSize,
          uPressure: { value: null },
          uVelocity: { value: null },
        },
        depthTest: false,
        depthWrite: false,
      }),
    });

    this.splats = [];

    window.addEventListener("touchstart", this.updateMouse, false);
    window.addEventListener("touchmove", this.updateMouse, false);
    window.addEventListener("mousemove", this.updateMouse, false);
  }

  createScene() {
    this.scene = new Home({
      canvas: this,
    });
  }

  updateMouse(e) {
    if (e.changedTouches && e.changedTouches.length) {
      e.x = e.changedTouches[0].pageX;
      e.y = e.changedTouches[0].pageY;
    }
    if (e.x === undefined) {
      e.x = e.pageX;
      e.y = e.pageY;
    }

    if (!lastMouse.isInit) {
      lastMouse.isInit = true;
      lastMouse.set(e.x, e.y);
    }

    const deltaX = e.x - lastMouse.x;
    const deltaY = e.y - lastMouse.y;

    lastMouse.set(e.x, e.y);

    if (Math.abs(deltaX) || Math.abs(deltaY)) {
      this.splats.push({
        x: e.x / this.renderer.width,
        y: 1 - e.y / this.renderer.height,
        dx: deltaX * 5,
        dy: deltaY * -5,
      });
    }
  }

  splat({ x, y, dx, dy }) {
    this.splatProgram.program.uniforms.uTarget.value =
      this.velocity.read.texture;
    this.splatProgram.program.uniforms.aspectRatio.value =
      this.renderer.width / this.renderer.height;
    this.splatProgram.program.uniforms.point.value.set(x, y);
    this.splatProgram.program.uniforms.color.value.set(dx, dy, 1);

    this.renderer.render({
      scene: this.splatProgram,
      target: this.velocity.write,
      sort: false,
      update: false,
    });

    this.velocity.swap();

    this.splatProgram.program.uniforms.uTarget.value =
      this.density.read.texture;

    this.renderer.render({
      scene: this.splatProgram,
      target: this.density.write,
      sort: false,
      update: false,
    });

    this.density.swap();
  }

  onLoop(now) {
    // console.log('Loop running', now)
    this.lenis?.raf(now);

    if (window.innerWidth <= BREAKPOINT_PHONE) {
      return window.requestAnimationFrame(this.onLoop);
    }

    this.renderer.autoClear = false;

    for (let i = this.splats.length - 1; i >= 0; i--) {
      this.splat(this.splats.splice(i, 1)[0]);
    }

    this.curlProgram.program.uniforms.uVelocity.value =
      this.velocity.read.texture;

    this.renderer.render({
      scene: this.curlProgram,
      target: this.curl,
      sort: false,
      update: false,
    });

    this.vorticityProgram.program.uniforms.uVelocity.value =
      this.velocity.read.texture;
    this.vorticityProgram.program.uniforms.uCurl.value = this.curl.texture;

    this.renderer.render({
      scene: this.vorticityProgram,
      target: this.velocity.write,
      sort: false,
      update: false,
    });

    this.velocity.swap();

    this.divergenceProgram.program.uniforms.uVelocity.value =
      this.velocity.read.texture;

    this.renderer.render({
      scene: this.divergenceProgram,
      target: this.divergence,
      sort: false,
      update: false,
    });

    this.clearProgram.program.uniforms.uTexture.value =
      this.pressure.read.texture;

    this.renderer.render({
      scene: this.clearProgram,
      target: this.pressure.write,
      sort: false,
      update: false,
    });

    this.pressure.swap();

    this.pressureProgram.program.uniforms.uDivergence.value =
      this.divergence.texture;

    for (let i = 0; i < ITERATIONS; i++) {
      this.pressureProgram.program.uniforms.uPressure.value =
        this.pressure.read.texture;

      this.renderer.render({
        scene: this.pressureProgram,
        target: this.pressure.write,
        sort: false,
        update: false,
      });

      this.pressure.swap();
    }

    this.gradientSubtractProgram.program.uniforms.uPressure.value =
      this.pressure.read.texture;
    this.gradientSubtractProgram.program.uniforms.uVelocity.value =
      this.velocity.read.texture;

    this.renderer.render({
      scene: this.gradientSubtractProgram,
      target: this.velocity.write,
      sort: false,
      update: false,
    });

    this.velocity.swap();

    this.advectionProgram.program.uniforms.dyeTexelSize.value.set(
      1 / SIMULATION_RESOLUTION,
    );
    this.advectionProgram.program.uniforms.uVelocity.value =
      this.velocity.read.texture;
    this.advectionProgram.program.uniforms.uSource.value =
      this.velocity.read.texture;
    this.advectionProgram.program.uniforms.dissipation.value =
      velocityDissipation;

    this.renderer.render({
      scene: this.advectionProgram,
      target: this.velocity.write,
      sort: false,
      update: false,
    });

    this.velocity.swap();

    this.advectionProgram.program.uniforms.dyeTexelSize.value.set(
      1 / DYE_RESOLUTION,
    );
    this.advectionProgram.program.uniforms.uVelocity.value =
      this.velocity.read.texture;
    this.advectionProgram.program.uniforms.uSource.value =
      this.density.read.texture;
    this.advectionProgram.program.uniforms.dissipation.value =
      densityDissipation;

    this.renderer.render({
      scene: this.advectionProgram,
      target: this.density.write,
      sort: false,
      update: false,
    });

    this.density.swap();

    this.renderer.autoClear = true;
    this.pass.uniforms.tFluid.value = this.density.read.texture;

    this.post.render({
      camera: this.camera,
      scene: this.scene,
    });

    this.scene.onLoop(this.lenis.scroll);

    window.requestAnimationFrame(this.onLoop);
  }

  onResize() {
    const { innerHeight: height, innerWidth: width } = window;

    this.renderer.setSize(width, height);

    this.camera.perspective({
      aspect: width / height,
    });

    const fov = this.camera.fov * (Math.PI / 180);
    const sceneHeight = 2 * Math.tan(fov / 2) * this.camera.position.z;
    const sceneWidth = sceneHeight * this.camera.aspect;

    this.sizes = new Vec2(sceneWidth, sceneHeight);
    this.viewport = new Vec2(width, height);

    this.post.resize();
    this.scene.onResize();
  }

  onKeydown({ keyCode }) {
    const key = KEYS[keyCode];
    const requiredKey = KONAMI[this.konamiCodePosition];

    if (key == requiredKey) {
      this.konamiCodePosition++;
      if (this.konamiCodePosition == KONAMI.length) {
        this.activateCheats();
        this.konamiCodePosition = 0;
      }
    } else {
      this.konamiCodePosition = 0;
    }
  }

  activateCheats() {
    densityDissipation = this.isKonami ? 0.93 : 0.99;
    this.isKonami = !this.isKonami;
  }
}

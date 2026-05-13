import { Mesh, Program, Texture } from "ogl";

import { getBounds } from "@/gl/utils/dom";
import vertex from "@/gl/shaders/background-vertex.glsl";
import fragment from "@/gl/shaders/background-fragment.glsl";

function roundRect(context, x, y, width, height, radius = 5) {
  const r = { tl: radius, tr: radius, br: radius, bl: radius };

  context.beginPath();
  context.moveTo(x + r.tl, y);
  context.lineTo(x + width - r.tr, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r.tr);
  context.lineTo(x + width, y + height - r.br);
  context.quadraticCurveTo(x + width, y + height, x + width - r.br, y + height);
  context.lineTo(x + r.bl, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r.bl);
  context.lineTo(x, y + r.tl);
  context.quadraticCurveTo(x, y, x + r.tl, y);
  context.closePath();
  context.stroke();
}

export class Background {
  constructor({ canvas, element, geometry, scene }) {
    this.canvas = canvas;
    this.element = element;
    this.geometry = geometry;
    this.scene = scene;

    this.element.setAttribute("data-gl-text-active", "");
    this.bounds = getBounds(this.element);

    const canvasBackground = document.createElement("canvas");
    const context = canvasBackground.getContext("2d");

    const lineElement = this.element.querySelector("[data-gl-background-line]");
    const offset = lineElement ? lineElement.offsetLeft : 0;
    const border = 2 * 2;
    const height = this.bounds.height * 2;
    const width = this.bounds.width * 2;

    canvasBackground.height = height;
    canvasBackground.width = width;

    context.strokeStyle = "#fff";
    context.lineWidth = border;

    if (lineElement) {
      context.beginPath();
      context.moveTo(offset * 2, 0);
      context.lineTo(offset * 2, width - border / 2);
      context.stroke();
      context.closePath();
    }

    roundRect(context, 1, 1, width - border / 2, height - border / 2, 15);
    this.createImage(canvasBackground);
  }

  createImage(canvas) {
    const image = document.createElement("img");
    image.onload = () => {
      this.createMesh(image);
    };
    image.src = canvas.toDataURL("image/webp", 1);
  }

  createMesh(image) {
    const texture = new Texture(this.canvas.gl, {
      premultiplyAlpha: true,
    });
    texture.image = image;

    const program = new Program(this.canvas.gl, {
      fragment,
      uniforms: {
        tMap: { value: texture },
        tCover: { value: null },
        uAlpha: { value: 1 },
        uNoise: { value: 0 },
        uOpacity: { value: 1 },
        uResolution: { value: [0, 0, 0, 0] },
        uTime: { value: 0 },
        uTransition: { value: 0 },
      },
      vertex,
    });

    this.mesh = new Mesh(this.canvas.gl, {
      geometry: this.geometry,
      program,
    });

    this.mesh.setParent(this.scene);
  }

  onResize() {
    this.bounds = getBounds(this.element);
  }

  onLoop(scroll) {
    if (!this.bounds || !this.mesh) return;

    const aspect = this.bounds.height / this.bounds.width;
    let a1, a2;

    if (this.mesh.scale.y / this.mesh.scale.x > aspect) {
      a1 = (this.mesh.scale.x / this.mesh.scale.y) * aspect;
      a2 = 1;
    } else {
      a1 = 1;
      a2 = this.mesh.scale.y / this.mesh.scale.x / aspect;
    }

    this.mesh.program.uniforms.uResolution.value = [
      this.mesh.scale.x,
      this.mesh.scale.y,
      a1,
      a2,
    ];
    this.mesh.scale.x =
      (this.canvas.sizes.x * this.bounds.width) / this.canvas.viewport.x;
    this.mesh.scale.y =
      (this.canvas.sizes.y * this.bounds.height) / this.canvas.viewport.y;

    const x = this.bounds.left;
    const y = this.bounds.top - scroll;

    const xFix = -(this.canvas.sizes.x / 2) + this.mesh.scale.x / 2;
    const yFix = this.canvas.sizes.y / 2 - this.mesh.scale.y / 2;

    this.mesh.position.x =
      xFix + (x / this.canvas.viewport.x) * this.canvas.sizes.x;
    this.mesh.position.y =
      yFix - (y / this.canvas.viewport.y) * this.canvas.sizes.y;
  }
}

import { Plane, Transform } from "ogl";

import { Text } from "@/gl/scenes/text";
import { Media } from "@/gl/scenes/media";
import { Background } from "@/gl/scenes/background";

export class Home extends Transform {
  constructor({ canvas }) {
    super();

    this.canvas = canvas;

    const geometry = new Plane(this.canvas.gl, {
      heightSegments: 1,
      widthSegments: 1,
    });

    this.backgrounds = Array.from(
      document.querySelectorAll("[data-gl-background]"),
    ).map(
      (element) =>
        new Background({
          canvas: this.canvas,
          element,
          geometry,
          scene: this,
        }),
    );

    this.medias = Array.from(document.querySelectorAll("[data-gl-media]")).map(
      (element) =>
        new Media({
          canvas: this.canvas,
          element,
          geometry,
          scene: this,
        }),
    );

    this.texts = Array.from(document.querySelectorAll("[data-gl-text]")).map(
      (element) =>
        new Text({
          canvas: this.canvas,
          element,
          geometry,
          scene: this,
        }),
    );
  }

  onResize() {
    this.backgrounds?.forEach((background) => background.onResize());
    this.medias?.forEach((media) => media.onResize());
    this.texts?.forEach((text) => text.onResize());
  }

  onLoop(scroll) {
    this.backgrounds?.forEach((background) => background.onLoop(scroll));
    this.medias?.forEach((media) => media.onLoop(scroll));
    this.texts?.forEach((text) => text.onLoop(scroll));
  }
}

import { UAParser } from "ua-parser-js";

import { Canvas } from "@/gl/core/canvas";
import { BREAKPOINT_PHONE } from "@/constants";

import "@/styles/index.scss";

class App {
  constructor() {
    this.setupDevice();
    this.createCanvas();
  }

  setupDevice() {
    const parser = new UAParser();
    const device = parser.getDevice();

    this.isPhone = device.type === "mobile";
    this.isTablet = device.type === "tablet";
    this.isDesktop = !this.isPhone && !this.isTablet;

    document.documentElement.classList.add(
      this.isPhone ? "phone" : this.isTablet ? "tablet" : "desktop",
    );
  }

  createCanvas() {
    if (window.innerWidth > BREAKPOINT_PHONE) {
      document.fonts.ready.then(() => {
        new Canvas();
      });
    } else {
      document.querySelectorAll("[data-gl-media]").forEach((media) => {
        media.setAttribute("src", media.dataset.glMedia);
      });
    }
  }
}

new App();

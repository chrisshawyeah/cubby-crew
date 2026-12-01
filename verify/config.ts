import type { VerifyConfig } from "/Users/chrisshaw/code/video-verify/src/engine/index.ts";
const config: VerifyConfig = {
  baseURL: "https://chrisshawyeah.github.io", // the game lives under /cubby-crew/
  mainPath: ["01-", "02-", "03-"],
  playbackRate: Number(process.env.PLAYBACK_RATE ?? 2),
  transitionHoldMs: 1000,
  app: { name: "Cubby Crew", kind: "casual 3D room-tidying sorting puzzle game, twelve rooms, no ads" },
  viewport: { width: 1280, height: 800 },
  // The game is WebGL: without the graphics card a headless browser draws one frame every few seconds.
  // Metal exists only on a Mac; elsewhere the software renderer still gives the page a WebGL context.
  browser: {
    args: process.platform === "darwin"
      ? ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
      : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  },
  quality: {
    pages: ["/cubby-crew/", "/cubby-crew/?level=12"],
    crawl: false,
    viewports: [
      { id: "phone", width: 390, height: 844, dpr: 3, mobile: true },
      { id: "laptop", width: 1280, height: 800, dpr: 2 },
      { id: "short-laptop", width: 1280, height: 600, dpr: 2 },
    ],
  },
};
export default config;

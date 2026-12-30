/**
 * Draws a computer-generated right eye for the homepage viewer.
 * Nothing here comes from patient data: vessels are grown from a fixed random
 * seed, so every visitor sees the same eye.
 */

export const FUNDUS_SIZE = 420;
export const SCAN_WIDTH = 560;
export const SCAN_HEIGHT = 170;

// Positions are fractions of the image. A right eye has its optic disc on the right.
const FOVEA = { x: 0.4, y: 0.5 };
const DISC = { radius: 0.062, x: 0.72, y: 0.47 };

type Point = [number, number];

export interface RetinaMaps {
  capillaries: Uint8ClampedArray;
  noise: Float32Array;
  scanNoise: Float32Array;
  vessels: Uint8ClampedArray;
}

const createRandom = (seed: number) => {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const gaussian = (distance: number, width: number) =>
  Math.exp(-(distance * distance) / (2 * width * width));

const createContext = () => {
  const canvas = document.createElement("canvas");
  canvas.width = FUNDUS_SIZE;
  canvas.height = FUNDUS_SIZE;

  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.lineCap = "round";
  context.strokeStyle = "#fff";

  return context;
};

const readAlpha = (context: CanvasRenderingContext2D) => {
  const { data } = context.getImageData(0, 0, FUNDUS_SIZE, FUNDUS_SIZE);
  const alpha = new Uint8ClampedArray(FUNDUS_SIZE * FUNDUS_SIZE);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]!;

  return alpha;
};

const bezierPoint = (points: Point[], t: number): Point => {
  const [a, b, c, d] = points as [Point, Point, Point, Point];
  const u = 1 - t;
  const at = (axis: 0 | 1) =>
    u * u * u * a[axis] +
    3 * u * u * t * b[axis] +
    3 * u * t * t * c[axis] +
    t * t * t * d[axis];

  return [at(0), at(1)];
};

export const createRetinaMaps = (): RetinaMaps => {
  const random = createRandom(11);
  const vessels = createContext();
  const capillaries = createContext();

  const segment = (
    context: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    width: number,
  ) => {
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(from[0] * FUNDUS_SIZE, from[1] * FUNDUS_SIZE);
    context.lineTo(to[0] * FUNDUS_SIZE, to[1] * FUNDUS_SIZE);
    context.stroke();
  };

  const growBranch = (
    start: Point,
    startAngle: number,
    startWidth: number,
    depth: number,
  ) => {
    let [x, y] = start;
    let angle = startAngle;
    let width = startWidth;
    const steps = 16 + Math.floor(random() * 16);

    for (let i = 0; i < steps && width > 0.35; i++) {
      angle += (random() - 0.5) * 0.42;
      const next: Point = [
        x + Math.cos(angle) * 0.011,
        y + Math.sin(angle) * 0.011,
      ];

      // The centre of the fovea has no blood vessels
      if (Math.hypot(next[0] - FOVEA.x, next[1] - FOVEA.y) < 0.06) return;

      segment(vessels, [x, y], next, width);
      [x, y] = next;
      width *= 0.965;

      if (depth > 0 && random() < 0.16) {
        const side = random() < 0.5 ? -1 : 1;
        growBranch(
          [x, y],
          angle + side * (0.5 + random() * 0.5),
          width * 0.72,
          depth - 1,
        );
      }
    }
  };

  // Main vessels leave the disc and arch above and below the fovea
  const arcades: Point[][] = [
    [
      [DISC.x, DISC.y],
      [0.69, 0.2],
      [0.42, 0.13],
      [0.08, 0.34],
    ],
    [
      [DISC.x, DISC.y],
      [0.69, 0.76],
      [0.42, 0.87],
      [0.08, 0.68],
    ],
    [
      [DISC.x, DISC.y],
      [0.75, 0.3],
      [0.86, 0.2],
      [0.97, 0.16],
    ],
    [
      [DISC.x, DISC.y],
      [0.75, 0.66],
      [0.86, 0.78],
      [0.97, 0.84],
    ],
  ];

  arcades.forEach((arcade, arcadeIndex) => {
    // One vein and one thinner artery follow each path
    [3.9, 2.7].forEach((baseWidth, pair) => {
      const offset = pair * 0.03;
      const path = arcade.map(([x, y], i): Point =>
        i === 0 ? [x, y] : [x + offset, y + (y < 0.5 ? offset : -offset)],
      );
      const phase = random() * 6;
      let previous = path[0]!;

      for (let i = 1; i <= 60; i++) {
        const t = i / 60;
        const [px, py] = bezierPoint(path, t);
        const point: Point = [
          px + Math.sin(t * 19 + phase) * 0.004,
          py + Math.sin(t * 23 + phase) * 0.006,
        ];
        const width = baseWidth * (1 - t * 0.55);
        segment(vessels, previous, point, width);

        if (i > 8 && i % 6 === pair * 3) {
          const heading = Math.atan2(
            point[1] - previous[1],
            point[0] - previous[0],
          );
          const side = (Math.floor(i / 6) + arcadeIndex) % 2 ? 1 : -1;
          growBranch(
            point,
            heading + side * (0.6 + random() * 0.5),
            width * 0.6,
            2,
          );
        }
        previous = point;
      }
    });
  });

  capillaries.globalAlpha = 0.5;
  for (let i = 0; i < 9500; i++) {
    const x = random();
    const y = random();
    if (Math.hypot(x - FOVEA.x, y - FOVEA.y) < 0.022 + random() * 0.006) {
      continue;
    }
    const angle = random() * Math.PI * 2;
    const length = 0.008 + random() * 0.014;
    segment(
      capillaries,
      [x, y],
      [x + Math.cos(angle) * length, y + Math.sin(angle) * length],
      0.7,
    );
  }

  const noise = new Float32Array(FUNDUS_SIZE * FUNDUS_SIZE);
  for (let i = 0; i < noise.length; i++) noise[i] = random() - 0.5;

  const scanNoise = new Float32Array(SCAN_WIDTH * SCAN_HEIGHT);
  for (let i = 0; i < scanNoise.length; i++) {
    scanNoise[i] = (random() + random() + random()) / 3;
  }

  return {
    capillaries: readAlpha(capillaries),
    noise,
    scanNoise,
    vessels: readAlpha(vessels),
  };
};

type Rgb = [number, number, number];

interface FundusStyle {
  base: Rgb;
  capillary: Rgb;
  capillaryStrength: number;
  disc: Rgb;
  foveaShade: number; // 0 leaves the fovea as bright as the rest
  grain: number;
  round: boolean; // Cameras give a round field, laser scanners a square one
  vessel: Rgb;
  vesselStrength: number;
}

const FUNDUS_STYLES: Record<string, FundusStyle> = {
  color_fundus_photography: {
    base: [206, 92, 40],
    capillary: [150, 48, 24],
    capillaryStrength: 0.12,
    disc: [255, 222, 160],
    foveaShade: 0.42,
    grain: 12,
    round: true,
    vessel: [112, 20, 16],
    vesselStrength: 0.85,
  },
  fundus_autofluorescence: {
    base: [142, 142, 142],
    capillary: [110, 110, 110],
    capillaryStrength: 0.12,
    disc: [16, 16, 16],
    foveaShade: 0.6,
    grain: 30,
    round: false,
    vessel: [26, 26, 26],
    vesselStrength: 0.9,
  },
  infrared_reflectance: {
    base: [150, 150, 150],
    capillary: [120, 120, 120],
    capillaryStrength: 0.2,
    disc: [196, 196, 196],
    foveaShade: 0.16,
    grain: 26,
    round: false,
    vessel: [58, 58, 58],
    vesselStrength: 0.8,
  },
  oct: {
    base: [120, 120, 120],
    capillary: [150, 150, 150],
    capillaryStrength: 0.15,
    disc: [70, 70, 70],
    foveaShade: 0.45,
    grain: 46,
    round: false,
    vessel: [34, 34, 34],
    vesselStrength: 0.75,
  },
  octa: {
    base: [14, 14, 14],
    capillary: [165, 165, 165],
    capillaryStrength: 0.85,
    disc: [40, 40, 40],
    foveaShade: 0.3,
    grain: 16,
    round: false,
    vessel: [246, 246, 246],
    vesselStrength: 1,
  },
  pseudo_color_fundus: {
    base: [138, 132, 62],
    capillary: [110, 84, 40],
    capillaryStrength: 0.15,
    disc: [206, 214, 140],
    foveaShade: 0.45,
    grain: 14,
    round: true,
    vessel: [116, 34, 24],
    vesselStrength: 0.85,
  },
};

export const drawFundus = (
  context: CanvasRenderingContext2D,
  maps: RetinaMaps,
  modality: string,
) => {
  const style =
    FUNDUS_STYLES[modality] ?? FUNDUS_STYLES.color_fundus_photography!;
  const image = context.createImageData(FUNDUS_SIZE, FUNDUS_SIZE);

  for (let py = 0; py < FUNDUS_SIZE; py++) {
    // Scanners build the picture row by row, which leaves faint banding
    const banding = style.round ? 0 : maps.noise[py * FUNDUS_SIZE]! * 8;

    for (let px = 0; px < FUNDUS_SIZE; px++) {
      const i = py * FUNDUS_SIZE + px;
      const x = px / FUNDUS_SIZE;
      const y = py / FUNDUS_SIZE;
      const radius = Math.hypot(x - 0.5, y - 0.5);

      const foveaDistance = Math.hypot(x - FOVEA.x, y - FOVEA.y);
      const discDistance = Math.hypot(x - DISC.x, (y - DISC.y) * 0.9);
      const shade =
        (1 - style.foveaShade * gaussian(foveaDistance, 0.055)) *
        (1 - Math.max(0, radius - 0.18) * (style.round ? 1.15 : 0.6));
      const disc = 1 / (1 + Math.exp((discDistance - DISC.radius) * 220));
      const cup = gaussian(discDistance, 0.024) * 0.22;
      const vessel = (maps.vessels[i]! / 255) * style.vesselStrength;
      const capillary =
        (maps.capillaries[i]! / 255) * style.capillaryStrength * (1 - disc);
      const grain = maps.noise[i]! * style.grain + banding;

      for (let channel = 0; channel < 3; channel++) {
        let value = style.base[channel]! * shade;
        value += (style.capillary[channel]! - value) * capillary;
        value += (style.disc[channel]! * (1 + cup) - value) * disc;
        value += (style.vessel[channel]! - value) * vessel;
        image.data[i * 4 + channel] = value + grain;
      }
      image.data[i * 4 + 3] = style.round
        ? Math.max(0, Math.min(1, (0.488 - radius) * 160)) * 255
        : 255;
    }
  }

  context.putImageData(image, 0, 0);
};

// Retinal layers from the inner surface outwards: [thickness, brightness].
// The order and light/dark pattern follow a labelled scan of a normal retina:
// https://eyewiki.org/Optical_Coherence_Tomography
// Thicknesses are approximate and in proportion to each other. As in real OCT
// viewers, the slice is stretched vertically so the layers can be seen.
const INNER_LAYERS: Point[] = [
  [0.03, 0.8], // Nerve fibre layer
  [0.07, 0.42], // Ganglion cell layer
  [0.058, 0.56], // Inner plexiform layer
  [0.055, 0.24], // Inner nuclear layer
  [0.036, 0.52], // Outer plexiform layer
];
const OUTER_LAYERS: Point[] = [
  [0.092, 0.15], // Outer nuclear layer
  [0.01, 0.42], // External limiting membrane
  [0.022, 0.24], // Photoreceptor inner segments
  [0.016, 0.9], // Ellipsoid zone
  [0.014, 0.34], // Photoreceptor outer segments
  [0.013, 0.78], // Interdigitation zone
  [0.008, 0.45],
  [0.026, 1], // Retinal pigment epithelium
];

/** Draws the cross-section under the scan line. `position` runs from 0 (top) to 1. */
export const drawCrossSection = (
  context: CanvasRenderingContext2D,
  maps: RetinaMaps,
  position: number,
) => {
  const image = context.createImageData(SCAN_WIDTH, SCAN_HEIGHT);
  const row = Math.min(
    FUNDUS_SIZE - 1,
    Math.max(0, Math.round(position * (FUNDUS_SIZE - 1))),
  );

  for (let px = 0; px < SCAN_WIDTH; px++) {
    const x = px / SCAN_WIDTH;
    const foveaDistance = Math.hypot(x - FOVEA.x, (position - FOVEA.y) * 1.1);
    const discDistance = Math.hypot(x - DISC.x, position - DISC.y);
    const pit = gaussian(foveaDistance, 0.042);
    const rim = gaussian(foveaDistance - 0.095, 0.05) * 0.22;
    const disc = 1 / (1 + Math.exp((discDistance - DISC.radius) * 130));
    const cup = gaussian(discDistance, 0.028);
    // Nerve fibres gather towards the disc, so this layer is thickest beside it
    const nerveFibres = 0.7 + gaussian(discDistance, 0.13) * 3;

    const boundaries: number[] = [];
    const bow = (x - 0.5) * (x - 0.5) * 0.34;
    const outerTop = 0.52 - bow;

    let innerThickness = 0;
    const inner = INNER_LAYERS.map(([thickness], i) => {
      const value =
        thickness *
        (1 - pit * 0.92) *
        (0.84 + rim) *
        (i === 0 ? nerveFibres : 1);
      innerThickness += value;

      return value;
    });

    // Cone cells are packed tightest at the fovea, so the outer nuclear layer
    // is thicker there while the inner layers are pushed aside
    const outer = OUTER_LAYERS.map(([thickness], i) =>
      i === 0 ? thickness * (1 + pit * 0.7) : thickness,
    );
    const coneThickening = outer[0]! - OUTER_LAYERS[0]![0];

    let edge = outerTop - coneThickening - innerThickness;
    const surface = edge + cup * 0.3;
    for (const thickness of inner) {
      edge += thickness;
      boundaries.push(edge);
    }
    for (const thickness of outer) {
      edge += thickness;
      boundaries.push(edge);
    }
    const choroidTop = edge;

    // Vessels block the light and cast a shadow on everything below them
    const column = Math.floor(x * FUNDUS_SIZE);
    const shadow = (maps.vessels[row * FUNDUS_SIZE + column]! / 255) * 0.62;

    for (let py = 0; py < SCAN_HEIGHT; py++) {
      const i = py * SCAN_WIDTH + px;
      const y = py / SCAN_HEIGHT;
      let brightness = 0.03;

      if (y >= surface) {
        const layer = boundaries.findIndex((boundary) => y < boundary);
        if (layer === -1) {
          const depth = y - choroidTop;
          const texture =
            0.75 +
            0.25 *
              Math.sin(x * 70 + Math.sin(y * 40) * 2) *
              Math.sin(y * 62 + x * 21);
          brightness = 0.03 + 0.5 * Math.exp(-depth * 6.5) * texture;
        } else {
          brightness =
            layer < INNER_LAYERS.length
              ? INNER_LAYERS[layer]![1]
              : OUTER_LAYERS[layer - INNER_LAYERS.length]![1];
        }

        // The layers stop at the optic nerve, where fibres leave the eye
        const nerve = 0.5 * Math.exp(-(y - surface) * 3.2);
        brightness += (nerve - brightness) * disc;

        if (y > surface + 0.06) brightness *= 1 - shadow * (1 - disc);
      }

      const speckle = 0.42 + maps.scanNoise[i]! * 1.16;
      const value = brightness * speckle * 235;
      image.data[i * 4] = value;
      image.data[i * 4 + 1] = value;
      image.data[i * 4 + 2] = value;
      image.data[i * 4 + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
};

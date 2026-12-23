interface HotspotBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const MOVE_HOTSPOTS: Partial<Record<string, Partial<Record<string, HotspotBounds>>>> = {
  'bg/l01_normal': {
    L02: {
      x: 3,
      y: 36,
      width: 22,
      height: 45,
    },
  },

  'bg/l02_normal': {
    L01: {
      x: 2,
      y: 15,
      width: 20,
      height: 75,
    },

    L03: {
      x: 36,
      y: 10,
      width: 32,
      height: 60,
    },
  },

  'bg/l03_normal': {
    L02: {
      x: 83,
      y: 10,
      width: 16,
      height: 80,
    },
  },
};

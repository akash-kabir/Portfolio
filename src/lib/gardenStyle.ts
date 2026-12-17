// Dimensions in the sprite sheets refer to a 200px cap height.
export const LEAF_MAX = 260;
export const BLOOM_MAX = 24;
export const FILLER_MAX = 50;
export const HIGHLIGHT_WIDTH = .22;
export const RIM_ALPHA = .55;
export const SHADOW_ALPHA = .18;
export const BACK_LAYER_DARKEN = .08;
export const FILLER_DENSITY_PERIMETER = 1;
export const FILLER_DENSITY_CENTER = .23;
export const WAVE_AMPLITUDE = 2.3;
export const LEGIBILITY_MAX_COVER = .18;

export function depthColor(r: number, g: number, b: number, back: boolean) {
  const gray = .3 * r + .59 * g + .11 * b;
  const tone = (v: number) => Math.round(back ? (.88 * v + .12 * gray) * (1 - BACK_LAYER_DARKEN) : v);
  return `rgb(${tone(r)},${tone(g)},${tone(b)})`;
}

// The sky's quality controller sleeps when paper covers it. Keep tracking
// the active renderer's cost during that interval, one detail level at a time.
export const gardenQuality = {
  level: 0,
  time: 0,
  cost: 0,
  samples: 0,
  headroom: 0,
  down() {
    this.level = Math.min(5, this.level + 1);
    this.headroom = 0;
  },
  sample(cost: number, elapsed: number) {
    this.time += elapsed;
    this.cost += cost;
    this.samples++;
    if (this.time < .5) return;
    const mean = this.cost / this.samples;
    if (mean > 4) this.down();
    else if (mean < 3.5) {
      this.headroom += this.time;
      if (this.headroom >= 3) {
        this.level = Math.max(0, this.level - 1);
        this.headroom = 0;
      }
    } else this.headroom = 0;
    this.samples = this.time = this.cost = 0;
  },
};

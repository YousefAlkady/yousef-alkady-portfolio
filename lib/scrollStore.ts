// Plain mutable store. ScrollTrigger writes, R3F / clip-scrub read per frame. No React state.
export const scroll = {
  act1: 0, // Act 1 timeline position, in vh units (0..ACT1_TOTAL)
  drive: 0, // 0..1, the car drives past
  near: 0, // 1 once the drive-off starts: the hub warms up without waiting for a pause
  hub: 0, // 0..1, galaxy fade-in as the hub section arrives
  invalidate: () => {}, // set by the Canvas (frameloop="demand")
};

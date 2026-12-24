// Scroll length per beat in vh. Mirrors the Script table in docs/v3-plan.md.
export const ACT1 = { intro: 100, stand: 260, device: 150 } as const;
export const ACT1_START = { intro: 0, stand: ACT1.intro, device: ACT1.intro + ACT1.stand } as const;
export const ACT1_TOTAL = ACT1.intro + ACT1.stand + ACT1.device; // 510

export const LATER = [
  // straight cut from the phone to the car: it drives left to right and out of frame, then the screen sinks to black
  // and the galaxy rises. The pull-back, arrival and get-in shots (h3s, h4c) are not used.
  { id: "beat-4c", label: "The car drives away", vh: 280, clip: "h4b" },
  { id: "hub", label: "Hub", vh: 200 }, // 100vh of the 200 is a hold: planets sit still and clickable
  { id: "contact", label: "Contact", vh: 100 },
] as const;

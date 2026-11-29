// Scroll length per beat in vh. Mirrors the Script table in docs/v3-plan.md.
export const ACT1 = { intro: 100, stand: 260, device: 150 } as const;
export const ACT1_START = { intro: 0, stand: ACT1.intro, device: ACT1.intro + ACT1.stand } as const;
export const ACT1_TOTAL = ACT1.intro + ACT1.stand + ACT1.device; // 510

export const LATER = [
  { id: "beat-4", label: "Car arrives, colour reveal", vh: 240, clear: true },
  // clip beats: the video sits in a fixed full-screen frame that dissolves in over the previous scene
  // and scrubs from the end of that dissolve ("top 70%") to clipEnd, so the whole clip plays fully visible
  // h4c = H4 re-composited onto the drive-off set (H4b first frame), so the cut into H4b keeps one background
  { id: "beat-4b", label: "Gets in", vh: 160, clip: "h4c", clipEnd: "bottom bottom" },
  // last clip: he drives off down the street, then the screen sinks to black and the galaxy rises (H5, the tunnel shot, is not used)
  { id: "beat-4c", label: "Drive away", vh: 160, clip: "h4b", clipEnd: "bottom bottom" },
  { id: "hub", label: "Hub", vh: 200 }, // 100vh of the 200 is a hold: planets sit still and clickable
  { id: "contact", label: "Contact", vh: 100 },
] as const;

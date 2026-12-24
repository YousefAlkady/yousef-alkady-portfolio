"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { scroll } from "@/lib/scrollStore";
import Galaxy from "./Galaxy";
import Safe from "./Safe";

function Bridge() {
  const invalidate = useThree((s) => s.invalidate);
  scroll.invalidate = invalidate;
  // keep rendering only while an animated scene is on screen
  useFrame((state) => {
    if (scroll.hub > 0) state.invalidate();
  });
  return null;
}

/** The fixed 3D canvas behind the page: the galaxy. */
export default function RevealStage() {
  return (
    <div className="canvas-wrap" aria-hidden="true">
      <Canvas dpr={[1, 2]} frameloop="demand" gl={{ antialias: false, powerPreference: "high-performance" }}>
        <Bridge />
        <Safe><Galaxy /></Safe>
      </Canvas>
    </div>
  );
}

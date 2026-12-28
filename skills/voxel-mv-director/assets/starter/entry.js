import React, { useLayoutEffect, useRef } from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  registerRoot,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createFilm } from "./film.js";
import take from "./take.json";
function Film() {
  const canvas = useRef(null),
    runtime = useRef(null),
    frame = useCurrentFrame(),
    { width, height } = useVideoConfig();
  useLayoutEffect(() => {
    const film = createFilm(canvas.current, take);
    runtime.current = film;
    return () => {
      film.dispose();
      runtime.current = null;
    };
  }, []);
  useLayoutEffect(() => {
    runtime.current.draw(frame, width, height);
  }, [frame, width, height]);
  return React.createElement(
    AbsoluteFill,
    null,
    React.createElement("canvas", {
      style: { display: "block", width: "100%", height: "100%" },
      ref: canvas,
    }),
    take.music
      ? React.createElement(Audio, {
          src: staticFile(take.music.src),
          trimBefore: take.music.startFrame,
          volume: take.music.gain,
        })
      : null
  );
}
function Root() {
  return React.createElement(Composition, {
    id: "VoxelMV",
    component: Film,
    fps: take.fps,
    width: take.width,
    height: take.height,
    durationInFrames: take.frames,
  });
}
registerRoot(Root);

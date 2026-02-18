import "./index.css";
import { Composition, staticFile } from "remotion";
import { Visualizer } from "./Visualizer/Main";
import { SpacetimeVisualizer } from "./Visualizer/SpacetimeMain";
import { visualizerCompositionSchema } from "./helpers/schema";
import { spacetimeCompositionSchema } from "./helpers/spacetime-schema";
import { ALL_FORMATS, Input, UrlSource } from "mediabunny";

const FPS = 30;

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Visualizer"
        component={Visualizer}
        width={1080}
        height={1080}
        schema={visualizerCompositionSchema}
        defaultProps={{
          // audio settings
          audioOffsetInSeconds: 0,
          audioFileUrl: staticFile("demo-track.mp3"),
          // song data
          coverImageUrl: staticFile("demo-song-cover.jpeg"),
          songName: "Sunset Render Deja Vu",
          artistName: "Remotion",
          textColor: "white",
          // visualizer settings
          visualizer: {
            type: "spectrum" as const,
            bassOverlay: true,
            color: "#0b84f3",
            linesToDisplay: 65,
            mirrorWave: false,
            numberOfSamples: "512" as const,
          },
        }}
        // Determine the length of the video based on the duration of the audio file
        calculateMetadata={async ({ props }) => {
          const input = new Input({
            source: new UrlSource(props.audioFileUrl, {
              getRetryDelay: () => null,
            }),
            formats: ALL_FORMATS,
          });

          const durationInSeconds = await input.computeDuration();

          return {
            durationInFrames: Math.floor(
              (durationInSeconds - props.audioOffsetInSeconds) * FPS,
            ),
            fps: FPS,
          };
        }}
      />
      
      {/* Spacetime Grid Visualizer - 3+1D warping grid */}
      <Composition
        id="Spacetime"
        component={SpacetimeVisualizer}
        width={1080}
        height={1080}
        schema={spacetimeCompositionSchema}
        defaultProps={{
          audioFileUrl: staticFile("Halcyon_128k.mp3"),
          audioOffsetInSeconds: 0,
          gridColor: "#00ffff",
          backgroundColor: "#000011",
          gridSize: 20,
          gridDivisions: 50,
          waveIntensity: 3,
          rotationSpeed: 0.5,
          showSongInfo: true,
          songName: "Halcyon",
          artistName: "Spacetime Visualizer",
        }}
        calculateMetadata={async ({ props }) => {
          const input = new Input({
            source: new UrlSource(props.audioFileUrl, {
              getRetryDelay: () => null,
            }),
            formats: ALL_FORMATS,
          });

          const durationInSeconds = await input.computeDuration();

          return {
            durationInFrames: Math.floor(
              (durationInSeconds - props.audioOffsetInSeconds) * FPS,
            ),
            fps: FPS,
          };
        }}
      />
    </>
  );
};

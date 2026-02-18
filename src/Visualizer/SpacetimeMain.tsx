import React from "react";
import { AbsoluteFill, Sequence, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { SpacetimeGrid } from "./SpacetimeGrid";
import { SpacetimeCompositionSchemaType } from "../helpers/spacetime-schema";
import { FONT_FAMILY } from "../helpers/font";

export const SpacetimeVisualizer: React.FC<SpacetimeCompositionSchemaType> = ({
  audioFileUrl,
  audioOffsetInSeconds,
  gridColor,
  backgroundColor,
  gridSize,
  gridDivisions,
  waveIntensity,
  rotationSpeed,
  showSongInfo,
  songName,
  artistName,
}) => {
  const { fps } = useVideoConfig();
  const audioOffsetInFrames = Math.round(audioOffsetInSeconds * fps);

  return (
    <AbsoluteFill style={{ backgroundColor }}>
      <Sequence from={-audioOffsetInFrames}>
        <Audio src={audioFileUrl} />
        
        <SpacetimeGrid
          audioSrc={audioFileUrl}
          gridColor={gridColor}
          backgroundColor={backgroundColor}
          gridSize={gridSize}
          gridDivisions={gridDivisions}
          waveIntensity={waveIntensity}
          rotationSpeed={rotationSpeed}
        />
        
        {/* Optional song info overlay */}
        {showSongInfo && (songName || artistName) && (
          <AbsoluteFill
            style={{
              justifyContent: "flex-end",
              alignItems: "center",
              padding: 48,
              fontFamily: FONT_FAMILY,
            }}
          >
            <div
              style={{
                textAlign: "center",
                color: gridColor,
                textShadow: `0 0 20px ${gridColor}, 0 0 40px ${gridColor}`,
              }}
            >
              {songName && (
                <div style={{ fontSize: 36, fontWeight: "bold", marginBottom: 8 }}>
                  {songName}
                </div>
              )}
              {artistName && (
                <div style={{ fontSize: 24, opacity: 0.8 }}>
                  {artistName}
                </div>
              )}
            </div>
          </AbsoluteFill>
        )}
      </Sequence>
    </AbsoluteFill>
  );
};

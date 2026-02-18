import { zColor } from "@remotion/zod-types";
import { z } from "zod";

export const spacetimeCompositionSchema = z.object({
  // Audio settings
  audioFileUrl: z.string(),
  audioOffsetInSeconds: z.number().min(0).default(0),
  
  // Grid settings
  gridColor: zColor().default("#00ffff"),
  backgroundColor: zColor().default("#000011"),
  gridSize: z.number().min(5).max(50).default(20),
  gridDivisions: z.number().min(10).max(100).default(50),
  
  // Animation settings
  waveIntensity: z.number().min(0.5).max(10).default(3),
  rotationSpeed: z.number().min(0).max(2).default(0.5),
  
  // Optional song info overlay
  showSongInfo: z.boolean().default(false),
  songName: z.string().optional(),
  artistName: z.string().optional(),
});

export type SpacetimeCompositionSchemaType = z.infer<
  typeof spacetimeCompositionSchema
>;

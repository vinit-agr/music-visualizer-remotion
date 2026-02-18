import React, { useMemo, useRef, useEffect } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useWindowedAudioData, visualizeAudio } from "@remotion/media-utils";
import { useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";

interface SpacetimeGridProps {
  audioSrc: string;
  gridColor?: string;
  backgroundColor?: string;
  gridSize?: number;
  gridDivisions?: number;
  waveIntensity?: number;
  rotationSpeed?: number;
}

// Optimized vertex shader - GPU handles all displacement
const vertexShader = `
  uniform float uTime;
  uniform float uBass;
  uniform float uMids;
  uniform float uWaveIntensity;
  uniform float uGridSize;
  
  varying float vElevation;
  varying vec3 vPosition;
  
  void main() {
    vec3 pos = position;
    
    // Distance from center (normalized)
    float dist = length(pos.xz) / (uGridSize * 0.5);
    
    // Ripple wave from center synced to bass
    float ripple = sin(dist * 6.0 - uTime * 4.0) * uBass * uWaveIntensity;
    
    // Secondary wave pattern synced to mids
    float wave2 = sin(pos.x * 0.3 + uTime * 2.0) * cos(pos.z * 0.3 + uTime * 1.5) * uMids * uWaveIntensity * 0.5;
    
    // Falloff from center
    float falloff = 1.0 - dist * 0.5;
    falloff = max(falloff, 0.0);
    
    // Apply displacement
    pos.y = (ripple + wave2) * falloff;
    
    vElevation = pos.y;
    vPosition = pos;
    
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

// Optimized fragment shader
const fragmentShader = `
  uniform vec3 uColor;
  uniform float uBass;
  uniform float uHighs;
  
  varying float vElevation;
  varying vec3 vPosition;
  
  void main() {
    // Base brightness from elevation
    float brightness = 0.4 + abs(vElevation) * 1.5;
    
    // Add glow based on bass
    brightness += uBass * 0.3;
    
    vec3 color = uColor * brightness;
    
    // White highlights on peaks
    float peak = smoothstep(0.2, 0.6, abs(vElevation));
    color = mix(color, vec3(1.0), peak * uHighs * 0.4);
    
    gl_FragColor = vec4(color, 0.9);
  }
`;

// Pre-create geometry once (shared across renders)
const createGridGeometry = (size: number, divisions: number) => {
  const geo = new THREE.PlaneGeometry(size, size, divisions, divisions);
  geo.rotateX(-Math.PI / 2);
  return geo;
};

// The optimized 3D scene
const SpacetimeScene: React.FC<{
  frequencyData: number[];
  frame: number;
  fps: number;
  durationInFrames: number;
  gridColor: string;
  gridSize: number;
  gridDivisions: number;
  waveIntensity: number;
  rotationSpeed: number;
}> = ({
  frequencyData,
  frame,
  fps,
  durationInFrames,
  gridColor,
  gridSize,
  gridDivisions,
  waveIntensity,
  rotationSpeed,
}) => {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  
  // Create geometry once
  const geometry = useMemo(() => {
    return createGridGeometry(gridSize, gridDivisions);
  }, [gridSize, gridDivisions]);

  // Create shader material once
  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(gridColor) },
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMids: { value: 0 },
        uHighs: { value: 0 },
        uWaveIntensity: { value: waveIntensity },
        uGridSize: { value: gridSize },
      },
      vertexShader,
      fragmentShader,
      wireframe: true,
      transparent: true,
      side: THREE.DoubleSide,
    });
  }, [gridColor, waveIntensity, gridSize]);

  // Extract audio bands (memoized to avoid recalc)
  const audioBands = useMemo(() => {
    const bass = frequencyData.slice(0, 8).reduce((a, b) => a + b, 0) / 8;
    const mids = frequencyData.slice(8, 32).reduce((a, b) => a + b, 0) / 24;
    const highs = frequencyData.slice(32, 64).reduce((a, b) => a + b, 0) / 32;
    return { bass, mids, highs };
  }, [frequencyData]);

  // Simple smoothing without spring (faster)
  const smoothBass = audioBands.bass * 0.8;
  const smoothMids = audioBands.mids * 0.7;
  const smoothHighs = audioBands.highs * 0.6;

  // Update uniforms only (very fast)
  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = frame / fps;
      materialRef.current.uniforms.uBass.value = smoothBass;
      materialRef.current.uniforms.uMids.value = smoothMids;
      materialRef.current.uniforms.uHighs.value = smoothHighs;
    }
  }, [frame, fps, smoothBass, smoothMids, smoothHighs]);

  // Camera position (simple calculation)
  const cameraAngle = (frame / durationInFrames) * Math.PI * 2 * rotationSpeed;
  const cameraRadius = 12;
  const cameraHeight = 8 + smoothBass * 2;
  
  const cameraX = Math.sin(cameraAngle) * cameraRadius;
  const cameraZ = Math.cos(cameraAngle) * cameraRadius;

  // Update camera
  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.position.set(cameraX, cameraHeight, cameraZ);
      cameraRef.current.lookAt(0, 0, 0);
    }
  }, [cameraX, cameraHeight, cameraZ]);

  return (
    <>
      <perspectiveCamera
        ref={cameraRef}
        position={[cameraX, cameraHeight, cameraZ]}
        fov={60}
        near={0.1}
        far={100}
      />

      <ambientLight intensity={0.4} />
      
      <pointLight
        position={[0, 5 + smoothBass * 2, 0]}
        intensity={1.5 + smoothBass}
        color={gridColor}
        distance={30}
      />

      <mesh geometry={geometry}>
        <primitive object={shaderMaterial} ref={materialRef} attach="material" />
      </mesh>

      {/* Center orb - simplified */}
      <mesh position={[0, smoothBass * 1.5 + 0.5, 0]}>
        <sphereGeometry args={[0.3 + smoothBass * 0.3, 16, 16]} />
        <meshBasicMaterial color={gridColor} />
      </mesh>
    </>
  );
};

export const SpacetimeGrid: React.FC<SpacetimeGridProps> = ({
  audioSrc,
  gridColor = "#00ffff",
  backgroundColor = "#000011",
  gridSize = 20,
  gridDivisions = 40, // Reduced from 50 for better perf
  waveIntensity = 3,
  rotationSpeed = 0.5,
}) => {
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();

  const { audioData, dataOffsetInSeconds } = useWindowedAudioData({
    src: audioSrc,
    frame,
    fps,
    windowInSeconds: 30,
  });

  // Memoize frequency data extraction
  const frequencyData = useMemo(() => {
    if (!audioData) {
      return new Array(64).fill(0);
    }

    return visualizeAudio({
      audioData,
      fps,
      frame,
      optimizeFor: "speed", // Changed from "accuracy" for better perf
      numberOfSamples: 64,   // Reduced from 128
      dataOffsetInSeconds,
    });
  }, [audioData, fps, frame, dataOffsetInSeconds]);

  return (
    <ThreeCanvas
      width={width}
      height={height}
      style={{ backgroundColor }}
      camera={{
        position: [0, 8, 12],
        fov: 60,
        near: 0.1,
        far: 100,
      }}
    >
      <SpacetimeScene
        frequencyData={frequencyData}
        frame={frame}
        fps={fps}
        durationInFrames={durationInFrames}
        gridColor={gridColor}
        gridSize={gridSize}
        gridDivisions={gridDivisions}
        waveIntensity={waveIntensity}
        rotationSpeed={rotationSpeed}
      />
    </ThreeCanvas>
  );
};

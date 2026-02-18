import React, { useMemo, useRef } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useWindowedAudioData, visualizeAudio } from "@remotion/media-utils";
import { useCurrentFrame, useVideoConfig, spring } from "remotion";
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

// The actual 3D scene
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
  const meshRef = useRef<THREE.Mesh>(null);

  // Camera rotation over time
  const cameraAngle = (frame / durationInFrames) * Math.PI * 2 * rotationSpeed;
  const cameraRadius = 12;
  const cameraHeight = 8;

  // Get bass (low frequencies) for main grid displacement
  const bass = frequencyData.slice(0, 8).reduce((a, b) => a + b, 0) / 8;
  // Get mids for secondary ripples
  const mids = frequencyData.slice(8, 32).reduce((a, b) => a + b, 0) / 24;
  // Get highs for sparkle effect
  const highs = frequencyData.slice(32, 64).reduce((a, b) => a + b, 0) / 32;

  // Smooth the values with spring
  const smoothBass = spring({
    fps,
    frame,
    config: { damping: 15, stiffness: 100 },
    from: 0,
    to: bass,
  });

  // Create the grid geometry with displaced vertices
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(gridSize, gridSize, gridDivisions, gridDivisions);
    geo.rotateX(-Math.PI / 2); // Make it horizontal
    return geo;
  }, [gridSize, gridDivisions]);

  // Update vertex positions based on audio
  useMemo(() => {
    if (!geometry) return;

    const positions = geometry.attributes.position;
    const time = frame / fps;

    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);

      // Distance from center
      const distFromCenter = Math.sqrt(x * x + z * z);
      const maxDist = gridSize / 2;
      const normalizedDist = distFromCenter / maxDist;

      // Create ripple waves emanating from center
      const ripplePhase = distFromCenter * 0.5 - time * 4;
      const ripple = Math.sin(ripplePhase) * smoothBass * waveIntensity;

      // Add secondary wave pattern
      const wave2 = Math.sin(x * 0.3 + time * 2) * Math.cos(z * 0.3 + time * 1.5) * mids * waveIntensity * 0.5;

      // Combine effects - stronger in center, fading at edges
      const falloff = 1 - normalizedDist * 0.5;
      const y = (ripple + wave2) * falloff;

      positions.setY(i, y);
    }

    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  }, [geometry, frame, fps, smoothBass, mids, waveIntensity, gridSize]);

  // Custom shader material for the grid with glow effect
  const shaderMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(gridColor) },
        uTime: { value: 0 },
        uBass: { value: 0 },
        uHighs: { value: 0 },
      },
      vertexShader: `
        varying vec3 vPosition;
        varying float vElevation;
        
        void main() {
          vPosition = position;
          vElevation = position.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uBass;
        uniform float uHighs;
        varying vec3 vPosition;
        varying float vElevation;
        
        void main() {
          // Base color with elevation-based brightness
          float brightness = 0.3 + abs(vElevation) * 2.0;
          
          // Add glow based on bass
          brightness += uBass * 0.5;
          
          // Color shift based on elevation
          vec3 color = uColor * brightness;
          
          // Add white highlights on peaks
          float peak = smoothstep(0.3, 0.8, abs(vElevation));
          color = mix(color, vec3(1.0), peak * uHighs * 0.5);
          
          gl_FragColor = vec4(color, 1.0);
        }
      `,
      wireframe: true,
      transparent: true,
    });
  }, [gridColor]);

  // Update shader uniforms
  useMemo(() => {
    if (shaderMaterial) {
      shaderMaterial.uniforms.uTime.value = frame / fps;
      shaderMaterial.uniforms.uBass.value = smoothBass;
      shaderMaterial.uniforms.uHighs.value = highs;
    }
  }, [shaderMaterial, frame, fps, smoothBass, highs]);

  return (
    <>
      {/* Camera */}
      <perspectiveCamera
        position={[
          Math.sin(cameraAngle) * cameraRadius,
          cameraHeight + smoothBass * 2,
          Math.cos(cameraAngle) * cameraRadius,
        ]}
        fov={60}
        near={0.1}
        far={100}
        rotation={[
          -Math.atan2(cameraHeight + smoothBass * 2, cameraRadius),
          cameraAngle,
          0,
        ]}
      />

      {/* Ambient light */}
      <ambientLight intensity={0.3} />

      {/* Point light that pulses with bass */}
      <pointLight
        position={[0, 5 + smoothBass * 3, 0]}
        intensity={1 + smoothBass * 2}
        color={gridColor}
      />

      {/* The spacetime grid */}
      <mesh ref={meshRef} geometry={geometry} material={shaderMaterial} />

      {/* Center orb that pulses with music */}
      <mesh position={[0, smoothBass * 2 + 0.5, 0]}>
        <sphereGeometry args={[0.3 + smoothBass * 0.5, 32, 32]} />
        <meshStandardMaterial
          color={gridColor}
          emissive={gridColor}
          emissiveIntensity={0.5 + smoothBass}
        />
      </mesh>
    </>
  );
};

export const SpacetimeGrid: React.FC<SpacetimeGridProps> = ({
  audioSrc,
  gridColor = "#00ffff",
  backgroundColor = "#000011",
  gridSize = 20,
  gridDivisions = 50,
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

  // Get frequency data
  const frequencyData = useMemo(() => {
    if (!audioData) {
      return new Array(64).fill(0);
    }

    return visualizeAudio({
      audioData,
      fps,
      frame,
      optimizeFor: "accuracy",
      numberOfSamples: 128,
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

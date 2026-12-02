"use client";
import React, { useRef, useMemo, useState, useCallback, Suspense } from "react";
import Image from "next/image";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Html, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

// ============================================================================
// Types
// ============================================================================

export interface GlobeMarker {
  lat: number;
  lng: number;
  src: string;
  label?: string;
  size?: number;
}

/** A highlighted location rendered as a glowing point with a pulsing ring. */
export interface GlobePoint {
  lat: number;
  lng: number;
  /** Primary points (e.g. head office) render larger and in the accent colour. */
  primary?: boolean;
}

/** A great-circle style connection between two locations, with a travelling pulse. */
export interface GlobeArc {
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
}

export interface Globe3DConfig {
  /** Globe radius */
  radius?: number;
  /** Globe base color (used as fallback or tint) */
  globeColor?: string;
  /** URL to the Earth texture map */
  textureUrl?: string;
  /** URL to the bump/elevation map for terrain */
  bumpMapUrl?: string;
  /** Whether to show atmosphere glow */
  showAtmosphere?: boolean;
  /** Atmosphere color */
  atmosphereColor?: string;
  /** Atmosphere intensity */
  atmosphereIntensity?: number;
  /** Atmosphere blur/softness (higher = more diffuse, default 3) */
  atmosphereBlur?: number;
  /** Terrain bump scale (0 = flat, higher = more pronounced) */
  bumpScale?: number;
  /** Auto rotate speed (0 = disabled) */
  autoRotateSpeed?: number;
  /** Enable zoom */
  enableZoom?: boolean;
  /** Enable pan */
  enablePan?: boolean;
  /** Enable user-controlled rotation */
  enableRotate?: boolean;
  /** User rotation sensitivity */
  rotateSpeed?: number;
  /** Rotation damping strength */
  dampingFactor?: number;
  /** Min zoom distance */
  minDistance?: number;
  /** Max zoom distance */
  maxDistance?: number;
  /** Initial rotation */
  initialRotation?: { x: number; y: number };
  /** Marker default size */
  markerSize?: number;
  /** Show wireframe overlay */
  showWireframe?: boolean;
  /** Wireframe color */
  wireframeColor?: string;
  /** Ambient light intensity */
  ambientIntensity?: number;
  /** Point light intensity */
  pointLightIntensity?: number;
  /** Background color (null for transparent) */
  backgroundColor?: string | null;
  /** Self-illumination from the earth texture, keeps the globe bright on light pages */
  emissiveIntensity?: number;
}



interface Globe3DProps {
  /** Array of markers to display on the globe */
  markers?: GlobeMarker[];
  /** Glowing location points */
  points?: GlobePoint[];
  /** Animated connections between locations */
  arcs?: GlobeArc[];
  /** Called once textures have loaded and the globe has rendered */
  onReady?: () => void;
  /** Stop continuous rendering (e.g. while off-screen) */
  paused?: boolean;
  /** Globe configuration */
  config?: Globe3DConfig;
  /** Additional CSS classes */
  className?: string;
  /** Callback when a marker is clicked */
  onMarkerClick?: (marker: GlobeMarker) => void;
  /** Callback when a marker is hovered */
  onMarkerHover?: (marker: GlobeMarker | null) => void;
}

// ============================================================================
// Constants - Earth Texture URLs (NASA Blue Marble)
// ============================================================================

const DEFAULT_EARTH_TEXTURE = "/globe/earth-blue-marble.webp";
const DEFAULT_BUMP_TEXTURE = "/globe/earth-topology.webp";

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert latitude/longitude to 3D cartesian coordinates
 */
function latLngToVector3(
  lat: number,
  lng: number,
  radius: number,
): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);

  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);

  return new THREE.Vector3(x, y, z);
}

// ============================================================================
// Marker Component (static - rotation handled by parent group)
// ============================================================================

interface MarkerProps {
  marker: GlobeMarker;
  radius: number;
  defaultSize: number;
  onClick?: (marker: GlobeMarker) => void;
  onHover?: (marker: GlobeMarker | null) => void;
}

function Marker({
  marker,
  radius,
  defaultSize,
  onClick,
  onHover,
}: MarkerProps) {
  const [hovered, setHovered] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const groupRef = useRef<THREE.Group>(null);
  const imageGroupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();

  // Surface position (where the line starts)
  const surfacePosition = useMemo(() => {
    return latLngToVector3(marker.lat, marker.lng, radius * 1.001);
  }, [marker.lat, marker.lng, radius]);

  // Top of the line (where the image is) - positioned further out to prevent going inside globe
  const topPosition = useMemo(() => {
    return latLngToVector3(marker.lat, marker.lng, radius * 1.18);
  }, [marker.lat, marker.lng, radius]);

  const lineHeight = topPosition.distanceTo(surfacePosition);
  const markerDiameter = Math.max(6, Math.round((marker.size ?? defaultSize) * 100));

  // Check if marker is facing the camera
  useFrame(() => {
    if (!imageGroupRef.current) return;

    // Get the world position of the image (the positioned element)
    const worldPos = new THREE.Vector3();
    imageGroupRef.current.getWorldPosition(worldPos);

    // Direction from globe center (0,0,0) to marker
    const markerDirection = worldPos.clone().normalize();

    // Direction from globe center to camera
    const cameraDirection = camera.position.clone().normalize();

    // Dot product: positive means facing camera, negative means behind
    const dot = markerDirection.dot(cameraDirection);

    // Show marker only if it's facing the camera (stricter threshold)
    const nextIsVisible = dot > 0.1;
    setIsVisible((currentIsVisible) =>
      currentIsVisible === nextIsVisible ? currentIsVisible : nextIsVisible,
    );
  });

  const handlePointerEnter = useCallback(() => {
    setHovered(true);
    onHover?.(marker);
  }, [marker, onHover]);

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    onHover?.(null);
  }, [onHover]);

  const handleClick = useCallback(() => {
    onClick?.(marker);
  }, [marker, onClick]);

  // Calculate line center and orientation
  const { lineCenter, lineQuaternion } = useMemo(() => {
    const center = surfacePosition.clone().lerp(topPosition, 0.5);

    // Calculate rotation to align cylinder with the direction from surface to top
    const direction = topPosition.clone().sub(surfacePosition).normalize();
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

    return { lineCenter: center, lineQuaternion: quaternion };
  }, [surfacePosition, topPosition]);

  return (
    <group ref={groupRef} visible={isVisible}>
      {/* Pin line from surface to image - properly oriented */}
      <mesh position={lineCenter} quaternion={lineQuaternion}>
        <cylinderGeometry args={[0.003, 0.003, lineHeight, 8]} />
        <meshBasicMaterial
          color={hovered ? "#ffffff" : "#94a3b8"}
          transparent
          opacity={hovered ? 0.9 : 0.6}
        />
      </mesh>

      {/* Pin point at the surface */}
      <mesh position={surfacePosition} quaternion={lineQuaternion}>
        <coneGeometry args={[0.015, 0.04, 8]} />
        <meshBasicMaterial color={hovered ? "#f97316" : "#ef4444"} />
      </mesh>

      {/* Circular image at the top */}
      <group ref={imageGroupRef} position={topPosition}>
        <Html
          transform
          center
          sprite
          distanceFactor={10}
          style={{
            pointerEvents: isVisible ? "auto" : "none",
            opacity: isVisible ? 1 : 0,
            transition: "opacity 0.15s ease-out",
          }}
        >
          <div
            className={cn(
              "cursor-pointer overflow-hidden rounded-full bg-neutral-900 shadow-lg transition-transform duration-200",
              hovered && "scale-125 shadow-xl ring-1 ring-white/50",
            )}
            style={{
              width: `${markerDiameter}px`,
              height: `${markerDiameter}px`,
            }}
            onMouseEnter={handlePointerEnter}
            onMouseLeave={handlePointerLeave}
            onClick={handleClick}
          >
            <Image
              src={marker.src}
              alt={marker.label || "Marker"}
              className="h-full w-full object-cover"
              width={markerDiameter}
              height={markerDiameter}
              unoptimized
              draggable={false}
            />
          </div>
        </Html>
      </group>
    </group>
  );
}

// ============================================================================
// Location points and connection arcs
// ============================================================================

const POINT_COLOR = "#176bff";
const PRIMARY_COLOR = "#ff8a3d";

function LocationPoint({ point, radius, phase }: { point: GlobePoint; radius: number; phase: number }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const { position, quaternion } = useMemo(() => {
    const surface = latLngToVector3(point.lat, point.lng, radius * 1.006);
    const orientation = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      surface.clone().normalize(),
    );
    return { position: surface, quaternion: orientation };
  }, [point.lat, point.lng, radius]);
  const color = point.primary ? PRIMARY_COLOR : POINT_COLOR;
  const size = point.primary ? 1.8 : 1.4;

  useFrame(({ clock }) => {
    const ring = ringRef.current;
    if (!ring) return;
    const t = (clock.elapsedTime * 0.7 + phase) % 1;
    const scale = 1 + t * 2.4;
    ring.scale.set(scale, scale, scale);
    (ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
  });

  return (
    <group position={position} quaternion={quaternion}>
      <mesh>
        <sphereGeometry args={[radius * 0.022 * size, 16, 16]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <mesh ref={ringRef}>
        <ringGeometry args={[radius * 0.03 * size, radius * 0.037 * size, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

function ConnectionArc({ arc, radius, phase }: { arc: GlobeArc; radius: number; phase: number }) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const { curve, tube } = useMemo(() => {
    const start = latLngToVector3(arc.from.lat, arc.from.lng, radius * 1.006);
    const end = latLngToVector3(arc.to.lat, arc.to.lng, radius * 1.006);
    const lift = 1.06 + start.distanceTo(end) * 0.2;
    const control = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(radius * lift);
    const bezier = new THREE.QuadraticBezierCurve3(start, control, end);
    return { curve: bezier, tube: new THREE.TubeGeometry(bezier, 64, radius * 0.0045, 6, false) };
  }, [arc.from.lat, arc.from.lng, arc.to.lat, arc.to.lng, radius]);

  React.useEffect(() => () => tube.dispose(), [tube]);

  useFrame(({ clock }) => {
    const t = (clock.elapsedTime * 0.28 + phase) % 1;
    pulseRef.current?.position.copy(curve.getPoint(t));
  });

  return (
    <group>
      <mesh geometry={tube}>
        <meshBasicMaterial color="#4d8dff" transparent opacity={0.8} toneMapped={false} />
      </mesh>
      <mesh ref={pulseRef}>
        <sphereGeometry args={[radius * 0.016, 12, 12]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Mounted inside the Suspense boundary: fires once the textured globe is committed. */
function ReadySignal({ onReady }: { onReady?: () => void }) {
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => onReady?.());
    return () => cancelAnimationFrame(frame);
  }, [onReady]);
  return null;
}

// ============================================================================
// Rotating Globe with Markers (all rotate together)
// ============================================================================

interface RotatingGlobeProps {
  config: Required<Globe3DConfig>;
  markers: GlobeMarker[];
  points: GlobePoint[];
  arcs: GlobeArc[];
  onMarkerClick?: (marker: GlobeMarker) => void;
  onMarkerHover?: (marker: GlobeMarker | null) => void;
}

function RotatingGlobe({
  config,
  markers,
  points,
  arcs,
  onMarkerClick,
  onMarkerHover,
}: RotatingGlobeProps) {
  const groupRef = useRef<THREE.Group>(null);

  // Load Earth textures
  const configureTextures = useCallback((textures: THREE.Texture[]) => {
    const [earthTexture, bumpTexture] = textures;
    if (earthTexture) {
      earthTexture.colorSpace = THREE.SRGBColorSpace;
      earthTexture.anisotropy = 8;
    }
    if (bumpTexture) {
      bumpTexture.anisotropy = 4;
    }
  }, []);
  const [earthTexture, bumpTexture] = useTexture(
    [config.textureUrl, config.bumpMapUrl],
    configureTextures,
  );

  // Create geometries
  const geometry = useMemo(() => {
    return new THREE.SphereGeometry(config.radius, 64, 64);
  }, [config.radius]);

  const wireframeGeometry = useMemo(() => {
    return new THREE.SphereGeometry(config.radius * 1.002, 32, 16);
  }, [config.radius]);

  return (
      <group
        ref={groupRef}
        rotation={[config.initialRotation.x, config.initialRotation.y, 0]}
      >
      {/* Main globe mesh with Earth texture */}
      <mesh geometry={geometry}>
        <meshStandardMaterial
          map={earthTexture}
          bumpMap={bumpTexture}
          color={config.globeColor}
          bumpScale={config.bumpScale * 0.05}
          emissive="#ffffff"
          emissiveMap={earthTexture}
          emissiveIntensity={config.emissiveIntensity}
          roughness={0.86}
          metalness={0.0}
        />
      </mesh>

      {points.map((point, index) => (
        <LocationPoint key={`point-${point.lat}-${point.lng}`} point={point} radius={config.radius} phase={index * 0.27} />
      ))}
      {arcs.map((arc, index) => (
        <ConnectionArc key={`arc-${arc.to.lat}-${arc.to.lng}`} arc={arc} radius={config.radius} phase={index * 0.33} />
      ))}

      {/* Wireframe overlay */}
      {config.showWireframe && (
        <mesh geometry={wireframeGeometry}>
          <meshBasicMaterial
            color={config.wireframeColor}
            wireframe
            transparent
            opacity={0.08}
          />
        </mesh>
      )}

      {/* Markers - now inside the rotating group */}
      {markers.map((marker, index) => (
        <Marker
          key={`marker-${index}-${marker.lat}-${marker.lng}`}
          marker={marker}
          radius={config.radius}
          defaultSize={config.markerSize}
          onClick={onMarkerClick}
          onHover={onMarkerHover}
        />
      ))}
    </group>
  );
}

// ============================================================================
// Atmosphere Component (stays static - doesn't rotate)
// ============================================================================

interface AtmosphereProps {
  radius: number;
  color: string;
  intensity: number;
  blur: number;
}

function Atmosphere({ radius, color, intensity, blur }: AtmosphereProps) {
  // blur controls the fresnel exponent: lower = more diffuse, higher = sharper edge
  // We invert it so higher blur value = more diffuse (lower exponent)
  const fresnelPower = Math.max(0.5, 5 - blur);

  const atmosphereMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        atmosphereColor: { value: new THREE.Color(color) },
        intensity: { value: intensity },
        fresnelPower: { value: fresnelPower },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 atmosphereColor;
        uniform float intensity;
        uniform float fresnelPower;
        varying vec3 vNormal;
        varying vec3 vPosition;
        void main() {
          float fresnel = pow(1.0 - abs(dot(vNormal, normalize(-vPosition))), fresnelPower);
          gl_FragColor = vec4(atmosphereColor, fresnel * intensity);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
  }, [color, intensity, fresnelPower]);

  return (
      <mesh scale={[1.075, 1.075, 1.075]}>
      <sphereGeometry args={[radius, 64, 32]} />
      <primitive object={atmosphereMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Scene Component
// ============================================================================

interface SceneProps {
  markers: GlobeMarker[];
  points: GlobePoint[];
  arcs: GlobeArc[];
  onReady?: () => void;
  config: Required<Globe3DConfig>;
  onMarkerClick?: (marker: GlobeMarker) => void;
  onMarkerHover?: (marker: GlobeMarker | null) => void;
}

function Scene({ markers, points, arcs, onReady, config, onMarkerClick, onMarkerHover }: SceneProps) {
  const { camera } = useThree();

  // Set initial camera position (pulled back to accommodate markers)
  React.useEffect(() => {
    camera.position.set(0, 0, config.radius * 3.5);
    camera.lookAt(0, 0, 0);
  }, [camera, config.radius]);

  return (
    <>
      {/* Lighting */}
      <hemisphereLight
        args={["#ffffff", "#b4c9ec", config.ambientIntensity * 0.48]}
      />
      <ambientLight intensity={config.ambientIntensity} />
      <directionalLight
        position={[config.radius * 5, config.radius * 2, config.radius * 5]}
        intensity={config.pointLightIntensity}
        color="#ffffff"
      />
      <directionalLight
        position={[-config.radius * 3, config.radius, -config.radius * 2]}
        intensity={config.pointLightIntensity * 0.3}
        color="#88ccff"
      />

      {/* Rotating Globe with Markers */}
      <RotatingGlobe
        config={config}
        markers={markers}
        points={points}
        arcs={arcs}
        onMarkerClick={onMarkerClick}
        onMarkerHover={onMarkerHover}
      />

      {/* Atmosphere (static) */}
      {config.showAtmosphere && (
        <Atmosphere
          radius={config.radius}
          color={config.atmosphereColor}
          intensity={config.atmosphereIntensity}
          blur={config.atmosphereBlur}
        />
      )}

      <ReadySignal onReady={onReady} />

      {/* Controls */}
      <OrbitControls
        makeDefault
        enablePan={config.enablePan}
        enableZoom={config.enableZoom}
        enableRotate={config.enableRotate}
        minDistance={config.minDistance}
        maxDistance={config.maxDistance}
        rotateSpeed={config.rotateSpeed}
        autoRotate={config.autoRotateSpeed > 0}
        autoRotateSpeed={config.autoRotateSpeed}
        enableDamping
        dampingFactor={config.dampingFactor}
      />
    </>
  );
}

// ============================================================================
// Main Globe3D Component
// ============================================================================

const defaultConfig: Required<Globe3DConfig> = {
  radius: 2,
  globeColor: "#ffffff",
  textureUrl: DEFAULT_EARTH_TEXTURE,
  bumpMapUrl: DEFAULT_BUMP_TEXTURE,
  showAtmosphere: false,
  atmosphereColor: "#4da6ff",
  atmosphereIntensity: 0.5,
  atmosphereBlur: 2,
  bumpScale: 1,
  autoRotateSpeed: 0.3,
  enableZoom: false,
  enablePan: false,
  enableRotate: true,
  rotateSpeed: 0.36,
  dampingFactor: 0.09,
  minDistance: 5,
  maxDistance: 15,
  initialRotation: { x: 0, y: 0 },
  markerSize: 0.06,
  showWireframe: false,
  wireframeColor: "#4a9eff",
  ambientIntensity: 0.6,
  pointLightIntensity: 1.5,
  backgroundColor: null,
  emissiveIntensity: 0,
};

export function Globe3D({
  markers = [],
  points = [],
  arcs = [],
  onReady,
  paused = false,
  config = {},
  className,
  onMarkerClick,
  onMarkerHover,
}: Globe3DProps) {
  const prefersReducedMotion = useReducedMotion();
  const mergedConfig = useMemo(
    () => ({
      ...defaultConfig,
      ...config,
      autoRotateSpeed: prefersReducedMotion
        ? 0
        : config.autoRotateSpeed ?? defaultConfig.autoRotateSpeed,
    }),
    [config, prefersReducedMotion],
  );

  return (
    <div className={cn("relative h-[500px] w-full", className)}>
      <Canvas
        frameloop={paused ? "demand" : "always"}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
        dpr={[1, 1.5]}
        camera={{
          fov: 45,
          near: 0.1,
          far: 1000,
          position: [0, 0, mergedConfig.radius * 3.5],
        }}
        style={{
          background: mergedConfig.backgroundColor || "transparent",
          touchAction: "pan-y",
        }}
      >
        {/*
          No drei <Html> fallback here: it mounts a separate React root that is
          unmounted mid-commit when textures resolve, which throws in React 19.
          The surrounding section renders its own placeholder instead.
        */}
        <Suspense fallback={null}>
          <Scene
            markers={markers}
            points={points}
            arcs={arcs}
            onReady={onReady}
            config={mergedConfig}
            onMarkerClick={onMarkerClick}
            onMarkerHover={onMarkerHover}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}

export default Globe3D;


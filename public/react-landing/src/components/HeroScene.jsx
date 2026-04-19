import React, { useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, Center, Environment } from '@react-three/drei';

// Preload models for speed
useGLTF.preload('/models/bumblebee-standing-opt.glb');

function Model({ url }) {
  const { scene } = useGLTF(url);
  const meshRef = useRef();

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();
    // Subtle float and rotation
    meshRef.current.position.y = Math.sin(t * 1.5) * 0.08;
    meshRef.current.rotation.y = -0.25 + Math.sin(t * 0.5) * 0.05;
  });

  return <primitive ref={meshRef} object={scene} />;
}

export default function HeroScene() {
  const containerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.01 }
    );
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="canvas-wrapper hero-canvas">
      {isVisible && (
        <Canvas 
          dpr={[1, 1.5]} 
          frameloop="always" 
          camera={{ position: [0, 1.2, 4], fov: 45 }}
          style={{ width: '100%', height: '100%' }}
        >
          <ambientLight intensity={0.8} />
          <directionalLight position={[5, 5, 5]} intensity={1.5} color="#fff8e7" />
          <directionalLight position={[-5, 5, -5]} intensity={0.5} />
          
          <Center>
            <Model url="/models/bumblebee-standing-opt.glb" />
          </Center>

          {/* Reduced performance cost environment mapping */}
          <Environment preset="city" blur={0.8} />
        </Canvas>
      )}
    </div>
  );
}

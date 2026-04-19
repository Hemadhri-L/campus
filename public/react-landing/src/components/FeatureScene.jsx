import React, { useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF, Center, Environment } from '@react-three/drei';
import gsap from 'gsap';

useGLTF.preload('/models/bumblebee-opt.glb');

function CrouchingModel({ url, scrollProgress }) {
  const { scene } = useGLTF(url);
  const meshRef = useRef();

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();
    
    // Idle animation mixed with scroll driven rotation
    meshRef.current.position.y = -0.5 + Math.sin(t * 2) * 0.05;
    
    // Scroll progress controls the Y rotation (comes into view facing side, turns to front)
    meshRef.current.rotation.y = -0.8 + (scrollProgress * 0.5) + Math.sin(t * 0.5) * 0.05;
  });

  return <primitive ref={meshRef} object={scene} />;
}

export default function FeatureScene() {
  const containerRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.01 }
    );
    if (containerRef.current) observer.observe(containerRef.current);

    // Manual scroll listener mapped onto GSAP later, or bound simply for rotation
    const handleScroll = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const viewH = window.innerHeight;
      
      // Calculate progress from 0 (enters bottom) to 1 (leaves top)
      let p = 1 - ((rect.top + rect.height/2) / viewH);
      p = Math.max(0, Math.min(1, p));
      setScrollProgress(p);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleScroll);
    }
  }, []);

  return (
    <div ref={containerRef} className="canvas-wrapper cinematic-canvas">
      {isVisible && (
        <Canvas 
          dpr={[1, 1.5]} 
          frameloop="always" 
          camera={{ position: [0, 0, 5], fov: 40 }}
          style={{ width: '100%', height: '100%' }}
        >
          <ambientLight intensity={0.6} />
          <directionalLight position={[0, 8, 5]} intensity={1.5} color="#e0f2fe" />
          
          <Center>
            <CrouchingModel url="/models/bumblebee-opt.glb" scrollProgress={scrollProgress} />
          </Center>

          <Environment preset="night" blur={1} />
        </Canvas>
      )}
    </div>
  );
}

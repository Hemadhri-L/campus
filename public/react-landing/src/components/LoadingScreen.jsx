import { useProgress } from '@react-three/drei';
import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import { Layers } from 'lucide-react';

export default function LoadingScreen({ onLoaded }) {
  const { progress } = useProgress();
  const screenRef = useRef(null);
  const barRef = useRef(null);

  useEffect(() => {
    if (barRef.current) {
      gsap.to(barRef.current, { width: `${progress}%`, duration: 0.3, ease: 'power2.out' });
    }

    if (progress === 100) {
      // Trigger out animation
      gsap.to(screenRef.current, {
        opacity: 0,
        y: -30,
        duration: 0.8,
        delay: 0.4,
        ease: 'power3.inOut',
        onComplete: onLoaded
      });
    }
  }, [progress, onLoaded]);

  return (
    <div ref={screenRef} className="loader-container">
      <div className="loader-logo">
        <div className="loader-logo-icon">
          <Layers size={24} color="#111" />
        </div>
        <span>Campus OS</span>
      </div>
      <div className="loader-bar-bg">
        <div ref={barRef} className="loader-bar-fill" style={{ width: '0%' }}></div>
      </div>
      <div className="loader-text">Loading 3D Experience ... {Math.round(progress)}%</div>
    </div>
  );
}

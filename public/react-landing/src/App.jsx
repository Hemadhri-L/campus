import React, { useState, useEffect } from 'react';
import Lenis from '@studio-freight/lenis';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';

import LoadingScreen from './components/LoadingScreen';
import HeroScene from './components/HeroScene';
import FeatureScene from './components/FeatureScene';
import UI from './components/UI';

export default function App() {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // Lenis Smooth Scroll Setup
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      direction: 'vertical',
      gestureDirection: 'vertical',
      smooth: true,
      mouseMultiplier: 1,
      smoothTouch: false,
      touchMultiplier: 2,
      infinite: false,
    });

    lenis.on('scroll', ScrollTrigger.update);

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });

    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.destroy();
      gsap.ticker.remove(lenis.raf);
    };
  }, []);

  return (
    <div style={{ position: 'relative' }}>
      {!loaded && <LoadingScreen onLoaded={() => setLoaded(true)} />}

      {/* Renders models but keeps them hidden/paused visually according to internal intersect observer when hidden */}
      <HeroScene />
      <FeatureScene />
      
      {/* Renders text and handles GSAP animations */}
      <UI />
    </div>
  );
}

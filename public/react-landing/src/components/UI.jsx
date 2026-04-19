import React, { useRef, useEffect } from 'react';
import gsap from 'gsap';
import ScrollTrigger from 'gsap/ScrollTrigger';
import { ShoppingBag, MessageCircle, CalendarCheck, ShieldCheck, Zap, Lock } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

export default function UI() {
  const heroTextRef = useRef(null);
  const introRef = useRef(null);
  const gridRef = useRef(null);

  useEffect(() => {
    // Hero Text Stagger
    gsap.fromTo(
      heroTextRef.current.children,
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, stagger: 0.15, duration: 1, ease: 'power3.out', delay: 0.2 }
    );

    // Intro Fade+Slide
    gsap.fromTo(
      introRef.current,
      { opacity: 0, y: 50 },
      { 
        opacity: 1, y: 0, duration: 1, ease: 'power2.out',
        scrollTrigger: { trigger: introRef.current, start: 'top 80%' }
      }
    );

    // Feature Cards Stagger
    gsap.fromTo(
      gridRef.current.children,
      { opacity: 0, y: 40 },
      {
        opacity: 1, y: 0, stagger: 0.1, duration: 0.8, ease: 'power2.out',
        scrollTrigger: { trigger: gridRef.current, start: 'top 75%' }
      }
    );
  }, []);

  return (
    <div style={{ position: 'relative', zIndex: 10 }}>
      {/* SCENE 1: Hero */}
      <section style={{ height: '100vh', display: 'flex', alignItems: 'center' }}>
        <div className="container" style={{ display: 'flex', width: '100%', padding: '0 24px' }}>
          {/* Left Text */}
          <div ref={heroTextRef} style={{ width: '55%', maxWidth: '600px' }}>
             <div className="glass-panel" style={{ display: 'inline-flex', padding: '6px 14px', borderRadius: '100px', marginBottom: '24px', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: 8, height: 8, background: '#22c55e', borderRadius: '50%' }}></div>
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', color: '#666' }}>SYSTEM ONLINE</span>
             </div>
             <h1 className="text-h1" style={{ marginBottom: '24px' }}>
               Smart Campus.<br/>
               <span className="text-gradient">Powered by AI.</span>
             </h1>
             <p style={{ fontSize: '18px', color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '40px', maxWidth: '440px' }}>
               A unified operating system for attendance, marketplace, and real-time collaboration — built for modern institutions.
             </p>
             <div style={{ display: 'flex', gap: '16px' }}>
                <a href="#features" className="l-btn-primary">Explore Platform</a>
                <a href="/app" className="l-btn-secondary">View Dashboard</a>
             </div>
          </div>
          {/* Right side holds the 3D canvas absolutely positioned via css */}
        </div>
      </section>

      {/* Intro Transition */}
      <section className="section-padding" style={{ background: '#fff' }}>
        <div className="container" ref={introRef} style={{ textAlign: 'center', maxWidth: '700px' }}>
          <h2 style={{ fontSize: '36px', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '20px' }}>
            Everything your campus needs.
          </h2>
          <p style={{ fontSize: '16px', color: 'var(--text-muted)', lineHeight: 1.7 }}>
            One platform. Zero friction. Replacing disconnected legacy systems with a single, cinematic experience.
          </p>
        </div>
      </section>

      {/* SCENE 2: Cinematic 3D Section (80vh constraint) */}
      <section style={{ height: '80vh', position: 'relative', display: 'flex', alignItems: 'flex-start', justifyContent: 'center' }}>
        {/* Background gradient glow */}
        <div style={{ position: 'absolute', top: '20%', left: '50%', transform: 'translate(-50%, -50%)', width: '80%', height: '50%', background: 'radial-gradient(circle, rgba(200,225,255,0.4) 0%, transparent 70%)', zIndex: -1 }}></div>
        
        {/* The 3D model canvas wrapper handles the actual 3D render at z-index 1 */}
        {/* We place text absolutely over it */}
        <div style={{ textAlign: 'center', marginTop: '80px', zIndex: 10 }}>
          <h2 style={{ fontSize: '32px', fontWeight: 800, color: '#111' }}>Command Center.</h2>
          <p style={{ fontSize: '14px', color: '#666' }}>Always ready. Always active.</p>
        </div>
      </section>

      {/* Features Grid & Previews */}
      <section id="features" className="section-padding" style={{ background: '#f5f5f5' }}>
        <div className="container">
           <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
              
              {/* Card 1 */}
              <div className="glass-panel" style={{ padding: '40px 32px' }}>
                <div style={{ width: 48, height: 48, background: '#111', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
                   <ShoppingBag color="#fff" size={20} />
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Marketplace</h3>
                <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: 20 }}>Trade essentials securely within your verified campus network.</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                   <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#444' }}><ShieldCheck size={16} color="#16a34a"/> Verified identities</div>
                   <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#444' }}><Lock size={16} color="#3b82f6"/> Secure escrows</div>
                </div>
              </div>

              {/* Card 2 */}
              <div className="glass-panel" style={{ padding: '40px 32px' }}>
                <div style={{ width: 48, height: 48, background: '#fff', border: '1px solid #ddd', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
                   <MessageCircle color="#111" size={20} />
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Real-Time Chat</h3>
                <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: 20 }}>Contextual messaging built into every transaction and study group.</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                   <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#444' }}><Zap size={16} color="#f59e0b"/> Instant delivery</div>
                </div>
              </div>

              {/* Card 3 */}
              <div className="glass-panel" style={{ padding: '40px 32px' }}>
                <div style={{ width: 48, height: 48, background: '#111', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
                   <CalendarCheck color="#fff" size={20} />
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Attendance</h3>
                <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6 }}>Frictionless check-ins with visual calendar tracking for students and faculty.</p>
              </div>

              {/* Card 4 */}
              <div className="glass-panel" style={{ padding: '40px 32px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', background: 'linear-gradient(135deg, #111, #333)', color: '#fff' }}>
                 <h3 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>And 7 more modules</h3>
                 <p style={{ fontSize: 14, color: '#aaa', marginTop: 8 }}>Included natively.</p>
              </div>

           </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section-padding" style={{ background: '#fff', textAlign: 'center' }}>
        <div className="container" style={{ maxWidth: '600px' }}>
           <h2 style={{ fontSize: 36, fontWeight: 800, marginBottom: 16 }}>Ready to transform your campus?</h2>
           <p style={{ fontSize: 16, color: '#888', marginBottom: 32 }}>Join thousands of students already experiencing the future of education.</p>
           <a href="/app" className="l-btn-primary" style={{ padding: '16px 40px', fontSize: 16 }}>Get Started Free</a>
        </div>
      </section>
    </div>
  );
}

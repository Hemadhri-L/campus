/**
 * SceneManager — 3D Engine with Interpolated Motion Config
 * 
 * GSAP animates `this.target.*` properties.
 * SceneManager per-frame lerps `this.current.*` towards targets,
 * allowing silky smooth cinematic motion detached from hard scroll jumps.
 */
export class SceneManager {
  constructor(options = {}) {
    this.reducedMotion = options.reducedMotion || false;
    this.onHeroLoaded = options.onHeroLoaded || null;
    this.canvasHost = document.getElementById('landing-canvas-host');
    if (!this.canvasHost) return;

    this.isMobile = window.innerWidth < 768;

    // ── Target Motion (Tweent by GSAP master timeline) ──
    this.target = {
      camera: { z: 5, y: 0, lookY: 0 },
      hero: { rotationY: 0, posX: 1.0, posY: -0.5, posZ: 0, opacity: 1, scale: 1.0 },
      spotlight: { rotationY: 0, scale: 0.8, opacity: 0, posX: 0, posY: -0.8, posZ: 0 }
    };

    // ── Current Motion (Interpolated every frame) ──
    this.current = JSON.parse(JSON.stringify(this.target));

    this.scene = null;
    this.camera = null;
    this.renderer = null;

    this.heroGroup = new THREE.Group();
    this.spotlightGroup = new THREE.Group();
    this.heroModel = null;
    this.spotlightModel = null;
    this.heroMaterials = [];
    this.spotlightMaterials = [];

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.rafId = null;

    this.heroLoaded = false;
    this.spotlightLoaded = false;
    this.shaderWarmed = false;

    this._resizeHandler = null;
    this._visibilityHandler = null;
  }

  init() {
    if (!this.canvasHost) return;

    this.scene = new THREE.Scene();
    this.scene.add(this.heroGroup);
    this.scene.add(this.spotlightGroup);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.set(0, 0, 5);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobile, // Smooth edges on Desktop, fast on Mobile
      alpha: true,
      powerPreference: 'high-performance',
      precision: this.isMobile ? 'mediump' : 'highp' // Max quality safely routed
    });
    this.renderer.setClearColor(0x000000, 0);
    
    // Hard pixel ratio ceiling
    this.renderer.setPixelRatio(this.isMobile ? 1 : 1.2);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.outputEncoding = THREE.sRGBEncoding; // Fallback
    if (THREE.SRGBColorSpace) this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.canvasHost.appendChild(this.renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    this.scene.add(ambientLight);

    if (!this.isMobile) {
      const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
      directionalLight.position.set(-3, 5, 3);
      this.scene.add(directionalLight);
    }

    // Eagerly load both
    this.loadHeroModel();
    this.loadSpotlightModel();

    this._resizeHandler = this._onWindowResize.bind(this);
    window.addEventListener('resize', this._resizeHandler, { passive: true });

    this._visibilityHandler = () => {
      document.visibilityState === 'visible' ? this.clock.start() : this.clock.stop();
    };
    document.addEventListener('visibilitychange', this._visibilityHandler);

    // Continuous loop
    this._animate();
  }

  _createLoader() {
    const loader = new THREE.GLTFLoader();
    if (typeof MeshoptDecoder !== 'undefined') {
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
    return loader;
  }

  loadHeroModel() {
    if (this.heroLoaded) return;
    this.heroLoaded = true;

    this._createLoader().load('/models/bumblebee-standing-opt.glb', (gltf) => {
      this.heroModel = gltf.scene;
      this.heroModel.scale.setScalar(2.5); // base scale
      
      this.heroModel.traverse((child) => {
        if (child.isMesh) {
          child.geometry.computeBoundingSphere();
          child.geometry.computeBoundingBox();
          child.frustumCulled = false; // Hero is always visible

          if (child.material) {
            child.material.transparent = true;
            child.material.needsUpdate = true;
            this.heroMaterials.push(child.material);
          }
        }
      });
      this.heroGroup.add(this.heroModel);

      if (this.onHeroLoaded) this.onHeroLoaded();
    });
  }

  loadSpotlightModel() {
    if (this.spotlightLoaded) return;
    this.spotlightLoaded = true;

    this._createLoader().load('/models/bumblebee-opt.glb', (gltf) => {
      this.spotlightModel = gltf.scene;
      
      this.spotlightModel.traverse((child) => {
        if (child.isMesh) {
          child.geometry.computeBoundingSphere();
          child.geometry.computeBoundingBox();
          child.frustumCulled = true; // Handled by engine correctly

          if (child.material) {
            child.material.transparent = true;
            child.material.opacity = 0.001; // Tiny opacity to force compile, visibly imperceptible
            child.material.needsUpdate = true;
            this.spotlightMaterials.push(child.material);
          }
        }
      });
      
      this.spotlightGroup.add(this.spotlightModel);
      this.spotlightGroup.visible = true; // Added to scene immediately for warmup
    });
  }

  dispose() {
    if (this.rafId != null) cancelAnimationFrame(this.rafId);
    if (this._resizeHandler) window.removeEventListener('resize', this._resizeHandler);
    if (this._visibilityHandler) document.removeEventListener('visibilitychange', this._visibilityHandler);

    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
    this.scene = null;
    this.camera = null;
    this.renderer = null;
  }

  _onWindowResize() {
    this.isMobile = window.innerWidth < 768;
    this.renderer.setPixelRatio(this.isMobile ? 1 : 1.2);
    
    if (!this.camera || !this.renderer) return;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _lerp(start, end, factor, delta) {
    if (this.reducedMotion) return end;
    if (Math.abs(end - start) < 0.00001) return end; // Precision snap
    const frameSafeFactor = factor * (delta * 60);
    return start + (end - start) * Math.min(frameSafeFactor, 1);
  }

  applyMotionState(delta) {
    // Tuned layer damping values
    const lerpCamPos = 0.06;
    const lerpCamLook = 0.08;
    const lerpScale = 0.10;
    
    // Premium handoff transition bump
    const inHandoff = this.current.spotlight.opacity > 0 && this.current.spotlight.opacity < 0.99;
    const lerpRot = inHandoff ? 0.18 : 0.12; 
    
    const lerpPos = 0.08; // Base position for models

    // Lerp Camera
    this.current.camera.z = this._lerp(this.current.camera.z, this.target.camera.z, lerpCamPos, delta);
    this.current.camera.y = this._lerp(this.current.camera.y, this.target.camera.y, lerpCamPos, delta);
    this.current.camera.lookY = this._lerp(this.current.camera.lookY, this.target.camera.lookY, lerpCamLook, delta);
    
    if (this.camera) {
      this.camera.position.set(0, this.current.camera.y, this.current.camera.z);
      this.camera.lookAt(0, this.current.camera.lookY, 0);
    }

    // Lerp Hero
    const hc = this.current.hero;
    const ht = this.target.hero;
    hc.posX = this._lerp(hc.posX, ht.posX, lerpPos, delta);
    hc.posY = this._lerp(hc.posY, ht.posY, lerpPos, delta);
    hc.posZ = this._lerp(hc.posZ, ht.posZ, lerpPos, delta);
    hc.rotationY = this._lerp(hc.rotationY, ht.rotationY, lerpRot, delta);
    hc.scale = this._lerp(hc.scale, ht.scale, lerpScale, delta);
    hc.opacity = this._lerp(hc.opacity, ht.opacity, lerpScale, delta);

    if (this.heroModel) {
      this.heroModel.position.set(hc.posX, hc.posY, hc.posZ);
      const targetScale = hc.scale * 3.0; // Increased base model size
      this.heroModel.scale.set(targetScale, targetScale, targetScale);
      
      const oscillation = (this.reducedMotion || this.isMobile) ? 0 : this.elapsed * 0.15;
      this.heroModel.rotation.y = hc.rotationY + oscillation;
      
      this.heroGroup.visible = hc.opacity > 0.01;

      const isWritingDepth = hc.opacity >= 0.99;
      for (let i = 0; i < this.heroMaterials.length; i++) {
        this.heroMaterials[i].opacity = hc.opacity;
        if (this.heroMaterials[i].depthWrite !== isWritingDepth) {
          this.heroMaterials[i].depthWrite = isWritingDepth;
        }
      }
    }

    // Lerp Spotlight
    const sc = this.current.spotlight;
    const st = this.target.spotlight;
    sc.posX = this._lerp(sc.posX, st.posX, lerpPos, delta);
    sc.posY = this._lerp(sc.posY, st.posY, lerpPos, delta);
    sc.posZ = this._lerp(sc.posZ, st.posZ, lerpPos, delta);
    sc.rotationY = this._lerp(sc.rotationY, st.rotationY, lerpRot, delta);
    sc.scale = this._lerp(sc.scale, st.scale, lerpScale, delta);
    sc.opacity = this._lerp(sc.opacity, st.opacity, lerpScale, delta);

    if (this.spotlightModel) {
      // Warm up shaders trick: ensure opacity is at least 0.001 at start
      const targetOpac = sc.opacity < 0.001 && !this.shaderWarmed ? 0.001 : sc.opacity;
      
      this.spotlightModel.position.set(sc.posX, sc.posY, sc.posZ);
      
      this.spotlightModel.rotation.y = this.isMobile ? sc.rotationY : sc.rotationY; // Apply rotation on mobile, just disable sub-oscillations if any
      
      const spotScale = sc.scale * 3.0; // Increased base model size
      this.spotlightModel.scale.set(spotScale, spotScale, spotScale);
      
      this.spotlightGroup.visible = targetOpac > 0.0005;

      const isWritingSpotlightDepth = targetOpac >= 0.99;
      for (let i = 0; i < this.spotlightMaterials.length; i++) {
        this.spotlightMaterials[i].opacity = targetOpac;
        if (this.spotlightMaterials[i].depthWrite !== isWritingSpotlightDepth) {
          this.spotlightMaterials[i].depthWrite = isWritingSpotlightDepth;
        }
      }

      // After first few frames, shaders are compiled, allow true 0 opacity
      if (this.elapsed > 0.5) this.shaderWarmed = true;
    }
  }

  _animate() {
    this.rafId = requestAnimationFrame(this._animate.bind(this));

    if (document.visibilityState !== 'visible') return;

    let delta = this.clock.getDelta();
    delta = Math.min(delta, 0.033); // Clamp delta to approx 30fps minimum floor to prevent massive stutters jumping targets.
    this.elapsed += delta;

    this.applyMotionState(delta);

    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

// ============================================================
// 3D Smart Campus OS — Application Controller
// Router · Auth · Navigation · Init
// ============================================================

// ── Section metadata ────────────────────────────────────────
const SECTION_COLORS = {
  dashboard: '#0ea5e9',
  attendance: '#10b981',
  marketplace: '#f59e0b',
  notes: '#06b6d4',
  complaints: '#ef4444',
  messages: '#3b82f6',
  friends: '#10b981',
  profile: '#10b981',
  admin: '#f59e0b',
  notifications: '#6366f1',
};

const SECTION_TITLES = {
  dashboard: 'Dashboard',
  attendance: 'Attendance Tracker',
  marketplace: 'Campus Marketplace',
  notes: 'Study Notes',
  complaints: 'Complaints',
  messages: 'Messages',
  friends: 'Friends',
  profile: 'My Profile',
  admin: 'Admin Panel',
  notifications: 'Notifications',
};

// ── Page renderers map ───────────────────────────────────────
const PAGES = {
  dashboard: () => DashboardPage,
  attendance: () => AttendancePage,
  marketplace: () => MarketplacePage,
  notes: () => NotesPage,
  complaints: () => ComplaintsPage,
  messages: () => MessagesPage,
  friends: () => FriendsPage,
  profile: () => ProfilePage,
  admin: () => AdminPage,
  notifications: () => NotificationsPage,
};

// ============================================================
// App Controller
// ============================================================
const App = {
  currentSection: 'dashboard',
  prevSection: null,

  // ── Entry point ─────────────────────────────────────────────
  async init() {
    console.log('[App] Initializing...');

    // Listen for token expiry events fired by api.js
    window.addEventListener('auth:expired', () => {
      console.warn('[App] Auth expired event received — showing auth screen');
      API.clearAuth();
      this.showAuth();
    });

    // Show loading state while we validate
    this._showBootLoader();

    // ── CRITICAL: validate session against server ─────────────
    // This uses API.getToken() internally — no API.token reference
    const user = await API.validateSession();

    this._hideBootLoader();

    if (user) {
      console.log('[App] Session valid — user:', user.name, '| role:', user.role);
      this.showApp(user);
    } else {
      console.log('[App] No valid session — showing auth');
      this.showAuth();
    }

    // Init modal system
    if (typeof Modal !== 'undefined') Modal.init();

    // Set header date
    this._setDate();
  },

  // ── Show a minimal loader while boot validation runs ────────
  _showBootLoader() {
    // Prevent flash of auth/app screen before we know auth state
    const auth = document.getElementById('auth-screen');
    const app = document.getElementById('app-screen');
    if (auth) auth.style.display = 'none';
    if (app) app.style.display = 'none';

    // Optional: show a tiny spinner on body
    let loader = document.getElementById('boot-loader');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'boot-loader';
      loader.style.cssText = `
        position:fixed;inset:0;display:flex;align-items:center;
        justify-content:center;background:var(--bg,#0f1117);z-index:9999;
      `;
      loader.innerHTML = `
        <div style="text-align:center;color:#fff;opacity:0.7">
          <div style="width:36px;height:36px;border:3px solid rgba(255,255,255,0.2);
            border-top-color:#fff;border-radius:50%;animation:spin 0.7s linear infinite;
            margin:0 auto 12px"></div>
          <p style="font-size:13px;font-family:system-ui">Loading Campus OS…</p>
        </div>
        <style>@keyframes spin{to{transform:rotate(360deg)}}</style>
      `;
      document.body.appendChild(loader);
    }
    loader.style.display = 'flex';
  },

  _hideBootLoader() {
    const loader = document.getElementById('boot-loader');
    if (loader) loader.style.display = 'none';
  },

  // ── AUTH SCREEN ─────────────────────────────────────────────
  showAuth() {
    const authEl = document.getElementById('auth-screen');
    const appEl = document.getElementById('app-screen');

    authEl.style.display = 'flex';
    appEl.style.display = 'none';

    // States: 'login' | 'signup' | 'signup-otp' | 'forgot' | 'forgot-reset'
    let mode = 'login';
    // Cache signup credentials between OTP steps
    let _signupName = '';
    let _signupEmail = '';
    let _signupPass = '';

    const tabLogin = document.getElementById('tab-login');
    const tabSignup = document.getElementById('tab-signup');
    const nameField = document.getElementById('name-field');
    const roleField = document.getElementById('role-field');
    const passwordField = document.getElementById('password-field');
    const otpField = document.getElementById('otp-field');
    const resendContainer = document.getElementById('resend-otp-container');
    const resendLink = document.getElementById('resend-otp-link');
    const forgotLink = document.getElementById('forgot-password-link');
    const authOptions = document.getElementById('auth-options');
    const btnText = document.getElementById('auth-btn-text');
    const authForm = document.getElementById('auth-form');

    // ── View state management ────────────────────────────────
    const setView = (m) => {
      mode = m;
      const isLogin = m === 'login';
      const isSignup = m === 'signup';
      const isSignupOtp = m === 'signup-otp';
      const isForgot = m === 'forgot';
      const isForgotReset = m === 'forgot-reset';

      // Tabs
      tabLogin.classList.toggle('active', isLogin || isForgot || isForgotReset);
      tabSignup.classList.toggle('active', isSignup || isSignupOtp);

      // Fields
      nameField.style.display = isSignup ? 'block' : 'none';
      if (roleField) roleField.style.display = 'none';
      passwordField.style.display = (isSignupOtp || isForgot) ? 'none' : 'block';
      otpField.style.display = (isSignupOtp || isForgotReset) ? 'block' : 'none';
      if (authOptions) authOptions.style.display = isLogin ? 'flex' : 'none';
      if (resendContainer) resendContainer.style.display = (isSignupOtp || isForgotReset) ? 'block' : 'none';

      // Password & OTP required states
      const pwInput = document.getElementById('auth-password');
      const otpInput = document.getElementById('auth-otp');
      const emailInput = document.getElementById('auth-email');
      if (pwInput) pwInput.required = !(isSignupOtp || isForgot);
      if (otpInput) otpInput.required = (isSignupOtp || isForgotReset);
      
      // Name required
      const authNameInput = document.getElementById('auth-name');
      if (authNameInput) authNameInput.required = isSignup;

      // Email disabled during OTP step (they already submitted it)
      if (emailInput) emailInput.disabled = (isSignupOtp || isForgotReset);

      // Button text
      if (isLogin) btnText.textContent = 'Sign In';
      else if (isSignup) btnText.textContent = 'Send OTP';
      else if (isSignupOtp) btnText.textContent = 'Verify & Create Account';
      else if (isForgot) btnText.textContent = 'Send Reset OTP';
      else if (isForgotReset) btnText.textContent = 'Reset Password';
    };

    // Tab clicks
    tabLogin.onclick = (e) => { e.preventDefault(); setView('login'); };
    tabSignup.onclick = (e) => { e.preventDefault(); setView('signup'); };

    // Forgot password click
    if (forgotLink) {
      forgotLink.onclick = (e) => { e.preventDefault(); setView('forgot'); };
    }

    // Resend OTP click
    if (resendLink) {
      let resendCooldown = false;
      resendLink.onclick = async (e) => {
        e.preventDefault();
        if (resendCooldown) return;
        resendCooldown = true;
        resendLink.textContent = 'Sending…';
        try {
          const email = document.getElementById('auth-email').value.trim();
          if (mode === 'signup-otp') {
            await API.post('/v1/send-otp', { email });
          } else {
            await API.post('/v1/forgot-password', { email });
          }
          Toast.success('OTP resent!');
          resendLink.textContent = 'Resent ✓';
          setTimeout(() => { resendLink.textContent = 'Resend OTP'; resendCooldown = false; }, 30000);
        } catch (err) {
          Toast.error(err.message || 'Failed to resend OTP.');
          resendLink.textContent = 'Resend OTP';
          resendCooldown = false;
        }
      };
    }

    // Default state
    setView('login');

    // ── Form submit ──────────────────────────────────────────
    authForm.onsubmit = async (e) => {
      e.preventDefault();

      const loader = document.getElementById('auth-loader');
      const btn = document.getElementById('auth-submit');
      const btnTxt = document.getElementById('auth-btn-text');
      const email = document.getElementById('auth-email').value.trim();
      const password = document.getElementById('auth-password').value;
      const otp = document.getElementById('auth-otp')?.value.trim() || '';

      btnTxt.style.display = 'none';
      loader.style.display = 'block';
      btn.disabled = true;

      const resetBtn = () => {
        btnTxt.style.display = 'block';
        loader.style.display = 'none';
        btn.disabled = false;
      };

      try {
        // ─── LOGIN ───────────────────────────────────────────
        if (mode === 'login') {
          const data = await API.post('/v1/login', { email, password });
          API.setToken(data.token);
          API.setUser(data.user);
          Toast.success(data.message || 'Welcome!');
          this.showApp(data.user);
          return;
        }

        // ─── SIGNUP STEP 1: send OTP ─────────────────────────
        if (mode === 'signup') {
          const name = document.getElementById('auth-name').value.trim();
          if (!name) { Toast.error('Please enter your full name'); resetBtn(); return; }
          if (!email) { Toast.error('Please enter your email'); resetBtn(); return; }
          if (password.length < 6) { Toast.error('Password must be at least 6 characters'); resetBtn(); return; }

          // Cache credentials
          _signupName = name;
          _signupEmail = email;
          _signupPass = password;

          await API.post('/v1/send-otp', { email });
          Toast.success('OTP sent to your email!');
          resetBtn();
          setView('signup-otp');
          return;
        }

        // ─── SIGNUP STEP 2: verify OTP & create account ──────
        if (mode === 'signup-otp') {
          if (!otp || otp.length !== 6) { Toast.error('Enter the 6-digit OTP'); resetBtn(); return; }

          await API.post('/v1/verify-otp', { email: _signupEmail, otp });

          // Now create the account
          const data = await API.post('/v1/signup', {
            name: _signupName,
            email: _signupEmail,
            password: _signupPass,
            role: 'student'
          });
          API.setToken(data.token);
          API.setUser(data.user);
          Toast.success(data.message || 'Account created!');
          this.showApp(data.user);
          return;
        }

        // ─── FORGOT PASSWORD STEP 1: send OTP ───────────────
        if (mode === 'forgot') {
          if (!email) { Toast.error('Please enter your email'); resetBtn(); return; }
          await API.post('/v1/forgot-password', { email });
          Toast.success('OTP sent to your email!');
          resetBtn();
          setView('forgot-reset');
          return;
        }

        // ─── FORGOT PASSWORD STEP 2: verify & reset ─────────
        if (mode === 'forgot-reset') {
          if (!otp || otp.length !== 6) { Toast.error('Enter the 6-digit OTP'); resetBtn(); return; }
          if (password.length < 6) { Toast.error('New password must be at least 6 characters'); resetBtn(); return; }
          
          await API.post('/v1/reset-password', { email, otp, password });
          Toast.success('Password reset! You can now sign in.');
          resetBtn();
          setView('login');
          return;
        }

      } catch (err) {
        Toast.error(err.message || 'Authentication failed. Please try again.');
        resetBtn();
      }
    };

    // ── GSAP entrance ────────────────────────────────────────
    if (window.gsap) {
      gsap.fromTo('.auth-card',
        { y: 30, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, ease: 'power2.out', delay: 0.1 }
      );
      gsap.fromTo('.auth-logo',
        { y: -20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.5, ease: 'power2.out' }
      );
    }
  },

  // ── APP SCREEN ───────────────────────────────────────────────
  showApp(user) {
    const authEl = document.getElementById('auth-screen');
    const appEl = document.getElementById('app-screen');

    authEl.style.display = 'none';
    appEl.style.display = 'block';

    // Init 3D scene
    if (typeof CampusScene !== 'undefined') CampusScene.init();

    // Populate sidebar / header with user info
    this.updateUI();

    // ── Sidebar navigation (clone to remove old listeners) ───
    document.querySelectorAll('.nav-item[data-section]').forEach(btn => {
      const newBtn = btn.cloneNode(true);
      btn.replaceWith(newBtn);
    });
    document.querySelectorAll('.nav-item[data-section]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.navigate(btn.dataset.section);
        // Close sidebar drawer on mobile
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        sidebar.classList.remove('active');
        if (window.innerWidth <= 768) sidebar.style.transform = '';
        if (overlay) overlay.classList.remove('active');
        document.body.classList.remove('sidebar-open');
      });
    });

    // ── Sidebar collapse toggle ──────────────────────────────
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const newToggle = sidebarToggle.cloneNode(true);
    sidebarToggle.replaceWith(newToggle);
    document.getElementById('sidebar-toggle').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('collapsed');
    });

    // ── Mobile menu (slide-in drawer with overlay) ────────────
    // Inject overlay element if not present
    if (!document.getElementById('sidebar-overlay')) {
      const overlay = document.createElement('div');
      overlay.id = 'sidebar-overlay';
      overlay.className = 'sidebar-overlay';
      document.body.appendChild(overlay);
      overlay.addEventListener('click', () => {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.remove('active');
        if (window.innerWidth <= 768) sidebar.style.transform = '';
        overlay.classList.remove('active');
        document.body.classList.remove('sidebar-open');
      });
    }

    const mobileBtn = document.getElementById('mobile-menu-btn');
    const newMobileBtn = mobileBtn.cloneNode(true);
    mobileBtn.replaceWith(newMobileBtn);
    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
      const sidebar = document.getElementById('sidebar');
      const overlay = document.getElementById('sidebar-overlay');
      sidebar.classList.toggle('active');
      if (window.innerWidth <= 768 && !sidebar.classList.contains('active')) {
        sidebar.style.transform = '';
      }
      if (overlay) overlay.classList.toggle('active');
      document.body.classList.toggle('sidebar-open');
    });

    const closeBtn = document.getElementById('sidebar-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.remove('active');
        if (window.innerWidth <= 768) sidebar.style.transform = '';
        const overlay = document.getElementById('sidebar-overlay');
        if (overlay) overlay.classList.remove('active');
        document.body.classList.remove('sidebar-open');
      });
    }

    // ── Sign out ─────────────────────────────────────────────
    const signoutBtn = document.getElementById('btn-signout');
    const newSignout = signoutBtn.cloneNode(true);
    signoutBtn.replaceWith(newSignout);
    document.getElementById('btn-signout').addEventListener('click', () => {
      console.log('[App] User signed out');
      API.clearAuth();
      // Redirect to landing page
      window.location.href = '/';
    });

    // ── Header notification bell ─────────────────────────────
    const notifBtn = document.getElementById('header-notif');
    const newNotif = notifBtn.cloneNode(true);
    notifBtn.replaceWith(newNotif);
    document.getElementById('header-notif').addEventListener('click', () => {
      this.navigate('notifications');
    });

    // ── Header avatar → profile ──────────────────────────────
    const avatarBtn = document.getElementById('header-avatar');
    if (avatarBtn) {
      const newAvatar = avatarBtn.cloneNode(true);
      avatarBtn.replaceWith(newAvatar);
      document.getElementById('header-avatar').addEventListener('click', () => {
        this.navigate('profile');
      });
    }

    // ── Back button click ───────────────────────────────────
    const backBtn = document.getElementById('btn-back');
    if (backBtn) {
      const newBackBtn = backBtn.cloneNode(true);
      backBtn.replaceWith(newBackBtn);
      document.getElementById('btn-back').addEventListener('click', () => {
        this.goBack();
      });
    }

    // ── Navigate to default section ──────────────────────────
    this.navigate('dashboard');

    // ── GSAP entrance ────────────────────────────────────────
    if (window.gsap) {
      if (window.innerWidth > 768) {
        gsap.fromTo('#sidebar',
          { x: -260 },
          { x: 0, duration: 0.5, ease: 'power3.out' }
        );
      }
      gsap.fromTo('.header',
        { y: -64, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.4, delay: 0.2, ease: 'power2.out' }
      );
    }
  },

  // ── Sync UI elements with current user data ──────────────────
  updateUI() {
    // Always read from localStorage — never stale
    const user = API.getUser();
    if (!user) {
      console.warn('[App] updateUI called but no user in storage');
      return;
    }

    const initials = (user.name || 'U')
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    // Sidebar
    const sidebarName = document.getElementById('sidebar-name');
    const sidebarRole = document.getElementById('sidebar-role');
    const sidebarAvatar = document.getElementById('sidebar-avatar');
    const headerAvatar = document.getElementById('header-avatar');
    const navAdmin = document.getElementById('nav-admin');

    if (sidebarName) sidebarName.textContent = user.name || 'User';
    if (sidebarAvatar) sidebarAvatar.textContent = initials;
    if (headerAvatar) headerAvatar.textContent = initials;

    if (sidebarRole) {
      sidebarRole.textContent = user.role;
      sidebarRole.className = `badge ${user.role === 'admin' ? 'badge-yellow' : 'badge-blue'}`;
    }

    // Show admin nav only for admins
    if (navAdmin) {
      navAdmin.style.display = user.role === 'admin' ? 'flex' : 'none';
    }

    // ── Fetch unread notification count ──────────────────────
    // API.get automatically attaches token via request()
    API.get('/v1/notifications')
      .then(data => {
        const badge = document.getElementById('notif-badge');
        if (!badge) return;
        const count = Array.isArray(data.notifications)
          ? data.notifications.filter(n => !n.is_read).length
          : 0;
        badge.textContent = count;
        badge.style.display = count > 0 ? 'flex' : 'none';
      })
      .catch(err => {
        // Non-critical — don't crash app if notifications fail
        console.log('[App] Notification count fetch failed:', err.message);
      });
  },

  // ── Navigate to a section ────────────────────────────────────
  navigate(section) {
    // Sections that should always re-render (real-time data)
    const alwaysRefresh = new Set(['profile', 'notifications', 'messages']);

    const isSameSection = section === this.currentSection;
    const hasContent = document.getElementById('page-content')?.children.length > 1;
    const shouldSkip = isSameSection && !alwaysRefresh.has(section) && hasContent;

    if (shouldSkip) return;

    // Cleanup previous page if it has a destroy method
    if (this.currentSection === 'messages' && typeof MessagesPage !== 'undefined' && MessagesPage.destroy) {
      MessagesPage.destroy();
    }

    this.prevSection = this.currentSection;
    this.currentSection = section;

    // ── Update nav active state ──────────────────────────────
    document.querySelectorAll('.nav-item[data-section]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.section === section);
    });

    // ── Update header title ──────────────────────────────────
    const titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.textContent = SECTION_TITLES[section] || 'Dashboard';

    // ── Update 3D model color ────────────────────────────────
    if (typeof CampusScene !== 'undefined') {
      CampusScene.changeColor(SECTION_COLORS[section] || '#0ea5e9');
    }

    // ── Animate content transition ───────────────────────────
    const content = document.getElementById('page-content');
    if (window.gsap && content) {
      gsap.fromTo(content,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }
      );
    }

    // ── Update Back button visibility ────────────────────────
    const backBtn = document.getElementById('btn-back');
    if (backBtn) {
      backBtn.style.display = section === 'dashboard' ? 'none' : 'flex';
    }

    // ── Render page ──────────────────────────────────────────
    const pageGetter = PAGES[section];
    if (pageGetter) {
      try {
        const page = pageGetter();
        if (page && typeof page.render === 'function') {
          page.render();
        } else {
          console.error(`[App] Page "${section}" has no render() method`);
          if (content) content.innerHTML = '<div class="empty-state"><p>Page failed to load</p></div>';
        }
      } catch (err) {
        console.error(`[App] Error rendering page "${section}":`, err);
        if (content) content.innerHTML = `<div class="empty-state"><p>Failed to render page: ${err.message}</p></div>`;
      }
    } else {
      console.warn(`[App] Unknown section: "${section}"`);
      if (content) content.innerHTML = '<div class="empty-state"><p>Page not found</p></div>';
    }

    // ── Auto-close Mobile Sidebar ────────────────────────────
    if (window.innerWidth <= 768) {
      const sidebar = document.getElementById('sidebar');
      const overlay = document.getElementById('sidebar-overlay');
      if (sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
      }
      if (overlay && overlay.classList.contains('active')) {
        overlay.classList.remove('active');
      }
      document.body.classList.remove('sidebar-open');
    }
  },

  // ── Go back logic ────────────────────────────────────────────
  goBack() {
    if (this.prevSection) {
      this.navigate(this.prevSection);
    } else {
      this.navigate('dashboard');
    }
  },

  // ── Set header date ──────────────────────────────────────────
  _setDate() {
    const el = document.getElementById('page-date');
    if (!el) return;
    el.textContent = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  },
};

// ============================================================
// Boot on DOM ready
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
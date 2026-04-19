// ============================================================
// Dashboard Page - Role-aware: Student, Teacher, Admin
// ============================================================
const DashboardPage = {
  async render() {
    const user = API.getUser();
    const isAdmin = user?.role === 'admin';
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="page-loader"><div class="loader loader-blue" style="width:36px;height:36px"></div><p>Loading dashboard...</p></div>';

    try {
      if (isAdmin) {
        await this.renderAdmin(user, content);
      } else if (user?.role === 'teacher') {
        await this.renderTeacher(user, content);
      } else {
        await this.renderStudent(user, content);
      }

      if (window.gsap) {
        gsap.fromTo(
          '#page-content .glass-sm, #page-content .glass',
          { y: 24, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.5, stagger: 0.07, ease: 'power2.out' }
        );
      }
    } catch (err) {
      content.innerHTML = `<div class="empty-state"><p>Failed to load dashboard. ${err.message}</p></div>`;
    }
  },

  async renderStudent(user, content) {
    const [summary] = await Promise.all([
      API.get('/v1/attendance/summary').catch(() => ({ subject_wise: [], overall_percentage: 0 })),
    ]);

    const overallPct = summary.overall_percentage || 0;
    const quickActions = [
      { icon: '📋', label: 'Attendance', sub: `${overallPct}% overall`, color: overallPct >= 75 ? '#10b981' : '#ef4444', section: 'attendance' },
      { icon: '📚', label: 'Notes', sub: 'Download study PDFs', color: '#06b6d4', section: 'notes' },
      { icon: '📢', label: 'Complaints', sub: 'Raise campus issues', color: '#ef4444', section: 'complaints' },
      { icon: '🛒', label: 'Marketplace', sub: 'Browse items', color: '#f59e0b', section: 'marketplace' },
      { icon: '💬', label: 'Messages', sub: 'Campus chat', color: '#3b82f6', section: 'messages' },
      { icon: '👥', label: 'Friends', sub: 'Connect with peers', color: '#2563eb', section: 'friends' },
    ];

    content.innerHTML = `
      <div class="mb-6">
        <button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors flex items-center gap-2" onclick="history.back()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>
      </div>
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6">
        <div class="w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center text-3xl shrink-0">👋</div>
        <div class="flex-1">
          <h2 class="text-2xl font-extrabold text-gray-900 tracking-tight">Good ${getTimeGreeting()}, ${user?.name?.split(' ')[0] || 'Student'}!</h2>
          <p class="text-sm text-gray-500 mt-1">${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <div class="text-right">
          <div class="text-3xl font-black tracking-tight ${overallPct >= 75 ? 'text-emerald-500' : 'text-red-500'}">${overallPct}%</div>
          <div class="text-xs font-medium text-gray-500 mt-1">Overall Attendance</div>
        </div>
      </div>

      ${overallPct < 75 && overallPct > 0 ? `
        <div class="bg-red-50 text-red-700 border-l-4 border-red-400 p-4 rounded-xl mb-6 text-sm font-medium">
          Your overall attendance is <strong>${overallPct}%</strong> and is below the 75% minimum threshold.
        </div>
      ` : ''}

      <div class="mb-8">
        <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Quick Access</h3>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
          ${quickActions.map((a) => `
            <button class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-left cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group"
              onclick="App.navigate('${a.section}')">
              <div class="text-2xl mb-3">${a.icon}</div>
              <div class="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors">${a.label}</div>
              <div class="text-xs font-medium mt-1" style="color:${a.color}">${a.sub}</div>
            </button>
          `).join('')}
        </div>
      </div>

      ${(summary.subject_wise || []).length > 0 ? `
        <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8 mb-6">
          <h3 class="text-base font-bold text-gray-900">My Attendance</h3>
          <p class="text-sm text-gray-500 mt-1">Subject-wise breakdown · ${summary.subject_wise.length} subjects</p>
          <div class="overflow-x-auto mt-5 -mx-2">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-gray-100">
                  <th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Subject</th>
                  <th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Code</th>
                  <th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Classes</th>
                  <th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Present</th>
                  <th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody>
                ${summary.subject_wise.map((s) => `
                  <tr class="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td class="py-3 px-4 font-medium text-gray-900">${s.subject_name}</td>
                    <td class="py-3 px-4"><span class="px-2.5 py-0.5 bg-gray-100 rounded-md text-xs font-medium text-gray-600">${s.subject_code || `#${s.subject_id}`}</span></td>
                    <td class="py-3 px-4 text-gray-600">${s.total_classes}</td>
                    <td class="py-3 px-4 text-gray-600">${s.present_classes}/${s.total_classes}</td>
                    <td class="py-3 px-4">
                      <span class="px-2.5 py-1 rounded-full text-xs font-bold ${parseFloat(s.attendance_percentage) >= 75 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}">
                        ${s.attendance_percentage}%
                      </span>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : `
        <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center mb-6">
          <div class="text-4xl mb-3">📚</div>
          <p class="text-sm text-gray-500 font-medium">No attendance records yet. Your records will appear here once your teacher marks attendance.</p>
        </div>
      `}

      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center">
        <p class="text-sm text-gray-500 font-medium">Use the sidebar or quick actions to move through the Smart Campus platform.</p>
      </div>
    `;
  },

  async renderAdmin(_user, content) {
    const [stats] = await Promise.all([
      API.get('/v1/admin/stats').catch(() => ({})),
    ]);

    const statCards = [
      { label: 'Total Users', value: stats.users || 0, sub: 'Across all roles', icon: '👥', section: 'admin' },
      { label: 'Subjects', value: stats.subjects || 0, sub: 'Active courses', icon: '📚', section: 'admin' },
      { label: 'Enrollments', value: stats.enrollments || 0, sub: 'Student-subject links', icon: '✅', section: 'admin' },
      { label: 'Notes', value: stats.notes || 0, sub: 'Uploaded study materials', icon: '📝', section: 'notes' },
      { label: 'Complaints', value: stats.complaints || 0, sub: `${stats.pending_complaints || 0} pending`, icon: '📢', section: 'complaints' },
      { label: 'Marketplace', value: stats.products || 0, sub: 'Active listings', icon: '🛒', section: 'marketplace' },
    ];

    content.innerHTML = `
      <div class="mb-6">
        <button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors flex items-center gap-2" onclick="history.back()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>
      </div>
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6">
        <div class="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-3xl shrink-0">🛡️</div>
        <div class="flex-1">
          <h2 class="text-2xl font-extrabold text-gray-900 tracking-tight">Admin Dashboard</h2>
          <p class="text-sm text-gray-500 mt-1">System overview · ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <div class="text-right">
          <div class="text-sm font-semibold text-emerald-500">All Systems Active</div>
          <div class="text-xs text-gray-400 mt-0.5">Smart Campus OS v2.0</div>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
        ${statCards.map((c) => `
          <button class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 cursor-pointer text-left hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex justify-between items-start group"
            onclick="App.navigate('${c.section}')">
            <div>
              <p class="text-xs font-semibold text-gray-400 uppercase tracking-wider">${c.label}</p>
              <p class="text-2xl font-extrabold text-gray-900 mt-1">${c.value}</p>
              <p class="text-xs text-gray-400 mt-1">${c.sub}</p>
            </div>
            <div class="w-11 h-11 rounded-xl bg-gray-50 flex items-center justify-center text-xl shrink-0 group-hover:scale-110 transition-transform">
              ${c.icon}
            </div>
          </button>
        `).join('')}
      </div>

      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
        <h3 class="text-base font-bold text-gray-900">System Management</h3>
        <p class="text-sm text-gray-500 mt-1">Core administrative functions</p>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
          <button class="bg-gray-50 rounded-2xl border border-gray-100 p-6 text-left cursor-pointer hover:bg-white hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group" onclick="App.navigate('admin')">
            <div class="text-2xl mb-3">👥</div>
            <div class="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors">User Management</div>
            <div class="text-xs text-gray-500 mt-1">View and manage users</div>
          </button>
          <button class="bg-gray-50 rounded-2xl border border-gray-100 p-6 text-left cursor-pointer hover:bg-white hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group" onclick="App.navigate('notes')">
            <div class="text-2xl mb-3">📝</div>
            <div class="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors">Notes Library</div>
            <div class="text-xs text-gray-500 mt-1">Review uploaded subject PDFs</div>
          </button>
          <button class="bg-gray-50 rounded-2xl border border-gray-100 p-6 text-left cursor-pointer hover:bg-white hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group" onclick="App.navigate('complaints')">
            <div class="text-2xl mb-3">📢</div>
            <div class="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors">Complaint Desk</div>
            <div class="text-xs text-gray-500 mt-1">Review and reply to complaints</div>
          </button>
        </div>
      </div>
    `;
  },

  async renderTeacher(user, content) {
    const quickActions = [
      { icon: '✅', label: 'Attendance', sub: 'Mark class records', section: 'attendance' },
      { icon: '📚', label: 'Notes', sub: 'Upload subject PDFs', section: 'notes' },
      { icon: '💬', label: 'Messages', sub: 'Student chat', section: 'messages' },
      { icon: '🛒', label: 'Marketplace', sub: 'Campus bazaar', section: 'marketplace' },
      { icon: '👤', label: 'My Profile', sub: 'Teacher account', section: 'profile' },
    ];

    content.innerHTML = `
      <div class="mb-6">
        <button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors flex items-center gap-2" onclick="history.back()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Back
        </button>
      </div>
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6">
        <div class="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center text-3xl shrink-0">👨‍🏫</div>
        <div class="flex-1">
          <h2 class="text-2xl font-extrabold text-gray-900 tracking-tight">Welcome Back, Prof. ${user?.name?.split(' ')[0] || 'Teacher'}!</h2>
          <p class="text-sm text-gray-500 mt-1">${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
        <div class="text-right">
          <div class="text-sm font-semibold text-blue-600">Instructor View</div>
          <div class="text-xs text-gray-400 mt-0.5">Manage your subjects</div>
        </div>
      </div>

      <div class="mb-8">
        <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-4">Quick Actions</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${quickActions.map((a) => `
            <button class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-left cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group"
              onclick="App.navigate('${a.section}')">
              <div class="text-3xl mb-3">${a.icon}</div>
              <div class="text-base font-bold text-gray-900 group-hover:text-blue-600 transition-colors">${a.label}</div>
              <div class="text-sm text-gray-500 mt-1">${a.sub}</div>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
        <h3 class="text-base font-bold text-gray-900">Class Overview</h3>
        <p class="text-sm text-gray-500 mt-1">Your assigned subjects and recent activity</p>
        <div class="mt-8 text-center py-10">
          <div class="text-5xl mb-4 opacity-30">📊</div>
          <p class="text-sm text-gray-400 font-medium">Use <strong class="text-gray-600">Attendance</strong> to mark classes and <strong class="text-gray-600">Notes</strong> to upload study PDFs for students.</p>
        </div>
      </div>
    `;
  },
};

function getTimeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

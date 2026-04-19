// ============================================================
// Admin Page - Users, Subjects, Enrollments, Marketplace, Stats
// ============================================================
const AdminPage = {
  tab: 'users',

  formatDate(value) {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : '-';
  },

  getSelectedValues(selectId) {
    const element = document.getElementById(selectId);
    return Array.from(element?.selectedOptions || [])
      .map((option) => Number.parseInt(option.value, 10))
      .filter((value) => Number.isInteger(value));
  },

  async render() {
    const user = API.getUser();
    if (user?.role !== 'admin') {
      document.getElementById('page-content').innerHTML = '<div class="bg-white border border-gray-100 rounded-2xl p-16 text-center shadow-sm"><p class="text-5xl mb-4">🔒</p><p class="text-gray-500 font-medium">Access denied. Admin only.</p></div>';
      return;
    }

    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="page-loader"><div class="loader loader-blue" style="width:36px;height:36px"></div><p>Loading admin panel...</p></div>';

    try {
      const [users, subjects, products, enrollments, stats] = await Promise.all([
        API.get('/v1/admin/users'),
        API.get('/v1/subjects'),
        API.get('/v1/admin/products'),
        this.tab === 'enrollments' ? API.get('/v1/enrollments') : Promise.resolve([]),
        this.tab === 'stats' ? API.get('/v1/admin/stats') : Promise.resolve({}),
      ]);

      this.users = users;
      this.subjects = subjects;
      this.enrollments = enrollments;
      this.systemStats = stats;

      content.innerHTML = `
        <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6 pb-4 border-b border-gray-100">
          <div class="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-lg font-bold text-amber-600 shrink-0">AP</div>
          <div class="flex-1">
            <h2 class="text-xl font-bold text-gray-900 tracking-tight">Admin Panel</h2>
            <p class="text-sm text-gray-500 mt-0.5">Manage users, subjects, and platform settings</p>
          </div>
          <button class="px-5 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all w-full sm:w-auto" onclick="AdminPage.showBroadcastModal()">Broadcast Message</button>
        </div>

        <div class="flex gap-2 p-1.5 bg-gray-100/80 rounded-2xl mb-6 flex-wrap border border-gray-200/50 shadow-sm">
          ${['users', 'subjects', 'enrollments', 'marketplace', 'stats'].map((t) => `<button class="tab-btn flex-1 px-4 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${this.tab === t ? 'bg-white text-gray-900 shadow-sm border border-gray-200' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'}" data-tab="${t}">${t.charAt(0).toUpperCase() + t.slice(1)}</button>`).join('')}
        </div>

        <div id="admin-content">
          ${this.tab === 'stats'
            ? this.renderStats(this.systemStats)
            : this.tab === 'subjects'
              ? this.renderSubjects(subjects)
              : this.tab === 'marketplace'
                ? this.renderMarketplace(products)
                : this.tab === 'enrollments'
                  ? this.renderEnrollments()
                  : this.renderUsers(users, user.id)}
        </div>
      `;

      document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.onclick = () => {
          this.tab = btn.dataset.tab;
          this.render();
        };
      });

      document.getElementById('btn-add-subject')?.addEventListener('click', () => this.showAddSubjectModal());
    } catch (err) {
      content.innerHTML = `<div class="empty-state"><p>Failed to load admin panel. ${err.message}</p></div>`;
    }
  },

  renderStats(stats) {
    const labels = {
      users: 'Total Users',
      subjects: 'Subjects',
      enrollments: 'Enrollments',
      products: 'Products',
      notes: 'Notes',
      complaints: 'Complaints',
      pending_complaints: 'Pending Complaints',
      attendance: 'Attendance Records',
    };

    return `<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">${Object.entries(stats).map(([k, v]) => `
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center hover:shadow-md transition-shadow">
        <div class="text-3xl font-extrabold text-blue-600 leading-none">${v || 0}</div>
        <div class="text-xs font-medium text-gray-500 mt-2 uppercase tracking-wider">${labels[k] || k.replace(/_/g, ' ')}</div>
      </div>
    `).join('')}</div>`;
  },

  renderUsers(users, currentUserId) {
    return `
      <div class="flex items-center justify-between mb-4">
        <span class="text-sm text-gray-500 font-medium">${users.length} registered users</span>
      </div>
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"><div class="overflow-x-auto">
        <table class="w-full text-sm"><thead><tr class="border-b border-gray-100"><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Name</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Email</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Role</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Phone</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Joined</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Actions</th></tr></thead>
          <tbody>${users.map((u) => `<tr class="border-b border-gray-50 hover:bg-gray-50 transition-colors">
            <td class="py-3 px-4"><div class="flex items-center gap-2">
              <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-teal-400 flex items-center justify-center text-white text-xs font-bold shrink-0">${(u.name || 'U')[0].toUpperCase()}</div>
              <span class="text-sm font-medium text-gray-900">${u.name || 'Unnamed'}</span>
              ${u.id === currentUserId ? '<span class="px-1.5 py-0.5 text-[10px] font-semibold bg-blue-50 text-blue-600 rounded">You</span>' : ''}
            </div></td>
            <td class="py-3 px-4 text-xs text-gray-400">${u.email}</td>
            <td class="py-3 px-4">${u.id === currentUserId ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-600 border border-amber-200">${u.role}</span>` : `<span class="px-2 py-0.5 rounded-full text-xs font-bold ${u.role === 'admin' ? 'bg-amber-50 text-amber-600 border border-amber-200' : 'bg-blue-50 text-blue-600 border border-blue-100'}">${u.role}</span>`}</td>
            <td class="py-3 px-4 text-sm text-gray-600">${u.phone_number || '-'}</td>
            <td class="py-3 px-4 text-xs text-gray-400">${this.formatDate(u.created_at)}</td>
            <td class="py-3 px-4"><div class="flex gap-2 items-center">
              ${u.id !== currentUserId && u.role !== 'admin'
                ? `<button class="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-700 text-xs font-medium transition-colors" onclick="AdminPage.toggleTeacherRole(${u.id}, '${u.role}', '${(u.name || '').replace(/'/g, "\\'")}')">${u.role === 'teacher' ? 'Make Student' : 'Make Teacher'}</button>`
                : ''}
              <button class="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-700 text-xs font-medium transition-colors" onclick="AdminPage.showNotifyModal(${u.id}, '${(u.name || '').replace(/'/g, "\\'")}')">Notify</button>
              ${u.id !== currentUserId ? `<button class="px-3 py-1.5 bg-red-50 border border-red-100 rounded-lg hover:bg-red-100 text-red-600 text-xs font-medium transition-colors" onclick="AdminPage.deleteUser(${u.id}, '${(u.name || '').replace(/'/g, "\\'")}')">Delete</button>` : ''}
            </div></td>
          </tr>`).join('')}</tbody>
        </table>
      </div></div>
    `;
  },

  renderSubjects(subjects) {
    return `
      <div class="flex justify-between items-center mb-4">
        <span class="text-sm text-gray-500 font-medium">${subjects.length} subjects</span>
        <button class="px-5 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all" id="btn-add-subject">+ Add Subject</button>
      </div>
      ${subjects.length === 0
        ? '<div class="bg-white border border-gray-100 rounded-2xl p-12 text-center shadow-sm"><p class="text-5xl mb-4">📚</p><p class="text-gray-500 font-medium">No subjects yet. Add your first subject.</p></div>'
        : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${subjects.map((s) => `
            <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3 hover:shadow-md transition-all">
              <div class="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center shrink-0 text-blue-600 font-bold">S</div>
              <div class="flex-1 min-w-0">
                <div class="text-sm font-semibold text-gray-900">${s.name}</div>
                <div class="text-xs text-gray-500 mt-0.5 truncate">${s.code || 'No code'} · Teachers: ${Array.isArray(s.teacher_names) && s.teacher_names.length ? s.teacher_names.join(', ') : 'Not assigned'}</div>
              </div>
              <button class="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-700 text-xs font-medium transition-colors shrink-0" onclick="AdminPage.showAssignTeacherModal(${s.id})">Manage</button>
            </div>
          `).join('')}</div>`}
    `;
  },

  renderMarketplace(products) {
    return `
      <div class="flex justify-between items-center mb-4">
        <span class="text-sm text-gray-500 font-medium">${products.length} products listed</span>
      </div>
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"><div class="overflow-x-auto">
        <table class="w-full text-sm"><thead><tr class="border-b border-gray-100"><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Product</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Price</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Seller</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Created</th><th class="text-right py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Actions</th></tr></thead>
          <tbody>${products.map((p) => `<tr class="border-b border-gray-50 hover:bg-gray-50 transition-colors">
            <td class="py-3 px-4">
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden shrink-0">
                  ${p.image_url ? `<img src="${p.image_url}" class="w-full h-full object-cover"/>` : '<span class="text-xs text-gray-400">—</span>'}
                </div>
                <div class="font-semibold text-sm text-gray-900">${p.title}</div>
              </div>
            </td>
            <td class="py-3 px-4 font-bold text-blue-600">Rs ${Number(p.price).toLocaleString()}</td>
            <td class="py-3 px-4">
              <div class="text-sm font-medium text-gray-900">${p.seller_name}</div>
              <div class="text-xs text-gray-400">${p.seller_email}</div>
            </td>
            <td class="py-3 px-4 text-xs text-gray-400">${this.formatDate(p.created_at)}</td>
            <td class="py-3 px-4 text-right">
              <button class="px-3 py-1.5 bg-red-50 border border-red-100 rounded-lg hover:bg-red-100 text-red-600 text-xs font-medium transition-colors" onclick="AdminPage.deleteProduct(${p.id}, '${(p.title || '').replace(/'/g, "\\'")}')">Remove</button>
            </td>
          </tr>`).join('')}</tbody>
        </table>
      </div></div>
    `;
  },

  async deleteUser(userId, name) {
    if (!confirm(`Delete user "${name}"? This will remove all their data permanently.`)) return;
    try {
      await API.delete(`/v1/admin/users/${userId}`);
      Toast.success(`User "${name}" deleted.`);
      this.render();
    } catch (err) {
      Toast.error(err.message);
    }
  },

  async toggleTeacherRole(userId, currentRole, name) {
    const nextRole = currentRole === 'teacher' ? 'student' : 'teacher';
    const actionLabel = nextRole === 'teacher' ? 'assign teacher role to' : 'change back to student';
    if (!confirm(`Are you sure you want to ${actionLabel} "${name}"?`)) return;

    try {
      await API.put(`/v1/admin/users/${userId}/role`, { role: nextRole });
      Toast.success(
        nextRole === 'teacher'
          ? `"${name}" is now teacher. Next, assign them to one or more subjects from the Subjects tab.`
          : `"${name}" is now ${nextRole}.`
      );
      this.render();
    } catch (err) {
      Toast.error(err.message);
    }
  },

  showAssignTeacherModal(subjectId) {
    const subject = this.subjects.find((item) => item.id === subjectId);
    if (!subject) {
      Toast.error('Subject not found.');
      return;
    }

    const teachers = this.users.filter((u) => u.role === 'teacher');
    Modal.open(`Manage Teachers: ${subject.name}`, `
      <form id="assign-teacher-form">
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Teachers</label>
          <select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="assign-teacher-select" multiple size="${Math.min(Math.max(teachers.length, 4), 8)}">
            ${teachers.map((t) => `<option value="${t.id}" ${(subject.teacher_ids || []).includes(t.id) ? 'selected' : ''}>${t.name} (${t.email})</option>`).join('')}
          </select>
        </div>
        <p class="text-xs text-gray-400 mt-1">Hold Ctrl or Cmd to select multiple teachers.</p>
        <p class="text-xs text-gray-500 mt-2">Teachers only see subjects assigned to them in attendance and notes.</p>
        <div class="flex gap-3 justify-end pt-4 mt-5 border-t border-gray-100">
          <button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button>
          <button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all">Save Assignment</button>
        </div>
      </form>
    `);

    document.getElementById('assign-teacher-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await API.put(`/v1/subjects/${subjectId}/teacher`, {
          teacher_ids: this.getSelectedValues('assign-teacher-select'),
        });
        Toast.success('Subject teachers updated.');
        Modal.close();
        this.render();
      } catch (err) {
        Toast.error(err.message);
      }
    };
  },

  showNotifyModal(userId, name) {
    Modal.open(`Notify ${name}`, `
      <form id="notify-form">
        <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Title *</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="notif-title" placeholder="e.g. Important Update" required /></div>
        <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Message *</label><textarea class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none resize-none" id="notif-msg" rows="3" placeholder="Write your message..." required></textarea></div>
        <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Type</label>
          <select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="notif-type">
            <option value="info">Info</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
          </select>
        </div>
        <div class="flex gap-3 justify-end pt-4 mt-4 border-t border-gray-100">
          <button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button>
          <button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all">Send Notification</button>
        </div>
      </form>
    `);

    document.getElementById('notify-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await API.post('/v1/notifications', {
          user_id: userId,
          title: document.getElementById('notif-title').value,
          message: document.getElementById('notif-msg').value,
          type: document.getElementById('notif-type').value,
        });
        Toast.success('Notification sent!');
        Modal.close();
      } catch (err) {
        Toast.error(err.message);
      }
    };
  },

  showBroadcastModal() {
    Modal.open('Broadcast to All Students', `
      <p class="text-sm text-gray-500 mb-5">This will send a notification to all registered students.</p>
      <form id="broadcast-form">
        <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Title *</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="bc-title" placeholder="e.g. Exam Schedule Update" required /></div>
        <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Message *</label><textarea class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none resize-none" id="bc-msg" rows="3" placeholder="Write your announcement..." required></textarea></div>
        <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Type</label>
          <select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="bc-type">
            <option value="info">Info</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="error">Error / Urgent</option>
          </select>
        </div>
        <div class="flex gap-3 justify-end pt-4 mt-4 border-t border-gray-100">
          <button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button>
          <button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all">Send to All Students</button>
        </div>
      </form>
    `);

    document.getElementById('broadcast-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        const res = await API.post('/v1/notifications/broadcast', {
          title: document.getElementById('bc-title').value,
          message: document.getElementById('bc-msg').value,
          type: document.getElementById('bc-type').value,
        });
        Toast.success(res.message || 'Broadcast sent!');
        Modal.close();
      } catch (err) {
        Toast.error(err.message);
      }
    };
  },

  showAddSubjectModal() {
    const teachers = this.users.filter((u) => u.role === 'teacher');
    Modal.open('Add Subject', `
      <form id="subject-form">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Name *</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="sub-name" placeholder="e.g. Data Structures" required /></div>
          <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Code *</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="sub-code" placeholder="e.g. CS201" required /></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="mb-4"><label class="block text-sm font-semibold text-gray-700 mb-2">Department</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="sub-dept" placeholder="e.g. Computer Science" /></div>
          <div class="mb-4">
            <label class="block text-sm font-semibold text-gray-700 mb-2">Assigned Teachers</label>
            <select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="sub-teachers" multiple size="${Math.min(Math.max(teachers.length, 4), 8)}">
              ${teachers.map((t) => `<option value="${t.id}">${t.name} (${t.email})</option>`).join('')}
            </select>
            <p class="text-xs text-gray-400 mt-1">Hold Ctrl or Cmd to select multiple teachers.</p>
          </div>
        </div>
        <div class="flex gap-3 justify-end pt-4 mt-2 border-t border-gray-100">
          <button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button>
          <button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all">Add Subject</button>
        </div>
      </form>
    `);

    document.getElementById('subject-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await API.post('/v1/subjects', {
          name: document.getElementById('sub-name').value,
          code: document.getElementById('sub-code').value,
          department: document.getElementById('sub-dept').value,
          teacher_ids: this.getSelectedValues('sub-teachers'),
        });
        Toast.success('Subject added!');
        Modal.close();
        this.render();
      } catch (err) {
        Toast.error(err.message);
      }
    };
  },

  async deleteProduct(id, title) {
    if (!confirm(`Are you sure you want to forcibly remove the marketplace listing "${title}"?`)) return;
    try {
      await API.delete(`/v1/admin/products/${id}`);
      Toast.success(`Product "${title}" removed successfully.`);
      this.render();
    } catch (err) {
      Toast.error(err.message);
    }
  },

  renderEnrollments() {
    return `
      <div class="flex justify-between items-center mb-4">
        <span class="text-sm text-gray-500 font-medium">${this.enrollments.length} active enrollments</span>
        <button class="px-5 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all" onclick="AdminPage.showEnrollModal()">+ Enroll Student</button>
      </div>
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"><div class="overflow-x-auto">
        <table class="w-full text-sm"><thead><tr class="border-b border-gray-100"><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Student</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Subject</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Enrolled Date</th><th class="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Actions</th></tr></thead>
          <tbody>${this.enrollments.map((e) => `<tr class="border-b border-gray-50 hover:bg-gray-50 transition-colors">
            <td class="py-3 px-4">
              <div class="text-sm font-semibold text-gray-900">${e.student_name || 'Unknown'}</div>
              <div class="text-xs text-gray-400">${e.student_email || ''}</div>
            </td>
            <td class="py-3 px-4">
              <div class="text-sm font-semibold text-gray-900">${e.subject_name || 'Unknown'}</div>
              <div class="text-xs text-gray-400">${e.subject_code || 'No subject code'}</div>
            </td>
            <td class="py-3 px-4 text-xs text-gray-400">${this.formatDate(e.created_at || e.enrolled_date)}</td>
            <td class="py-3 px-4"><button class="px-3 py-1.5 bg-red-50 border border-red-100 rounded-lg hover:bg-red-100 text-red-600 text-xs font-medium transition-colors" onclick="AdminPage.deleteEnrollment(${e.id})">Unenroll</button></td>
          </tr>`).join('')}</tbody>
        </table>
      </div></div>
    `;
  },

  showEnrollModal() {
    const students = this.users.filter((u) => u.role === 'student');
    Modal.open('Enroll Student in Subject', `
      <form id="enroll-form">
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Student</label>
          <select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="enroll-student" required>
            <option value="">-- Select Student --</option>
            ${students.map((s) => `<option value="${s.id}">${s.name} (${s.email})</option>`).join('')}
          </select>
        </div>
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Subject</label>
          <select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="enroll-subject" required>
            <option value="">-- Select Subject --</option>
            ${this.subjects.map((s) => `<option value="${s.id}">${s.code ? `${s.code} - ` : `#${s.id} - `}${s.name}</option>`).join('')}
          </select>
        </div>
        <div class="flex gap-3 justify-end pt-4 mt-4 border-t border-gray-100">
          <button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button>
          <button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all">Enroll Student</button>
        </div>
      </form>
    `);

    document.getElementById('enroll-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await API.post('/v1/enrollments', {
          student_id: parseInt(document.getElementById('enroll-student').value, 10),
          subject_id: parseInt(document.getElementById('enroll-subject').value, 10),
        });
        Toast.success('Student enrolled!');
        Modal.close();
        this.render();
      } catch (err) {
        Toast.error(err.message);
      }
    };
  },

  async deleteEnrollment(id) {
    if (!confirm('Unenroll this student? They will stop appearing in the teacher list for this subject.')) return;
    try {
      await API.delete(`/v1/enrollments/${id}`);
      Toast.success('Unenrolled successfully.');
      this.render();
    } catch (err) {
      Toast.error(err.message);
    }
  },
};

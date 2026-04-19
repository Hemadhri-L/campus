// ============================================================
// Profile Page
// ============================================================
const ProfilePage = {
  activeUserId: null,

  getRoleLabel(role) {
    const labels = {
      admin: 'Admin',
      teacher: 'Teacher',
      student: 'Student',
    };
    return labels[role] || 'User';
  },

  async render(userId = null) {
    const user = API.getUser();
    
    // If no userId provided, always default to current logged in user (My Profile)
    // This fixed the glitch where viewing a friend would stick as the profile shown.
    if (!userId) {
      userId = user.id;
    }
    this.activeUserId = userId;
    
    const isSelf = userId === user.id;
    const content = document.getElementById('page-content');
    
    try {
      // Get the profile (auth profile for self to get sensitive data, users/:id for others)
      const profile = isSelf ? await API.get('/v1/profile') : await API.get(`/v1/users/${userId}`);
      const initials = (profile.name || 'U').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

      let actionButton = '';
      if (isSelf) {
        actionButton = `<button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors" id="btn-edit-profile">✏️ Edit</button>`;
      } else if (profile.isFriend) {
        actionButton = `<button class="px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm font-medium cursor-default" disabled>Friends ✓</button>`;
      } else if (profile.pendingSent) {
        actionButton = `<button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-gray-400 text-sm font-medium cursor-not-allowed" disabled>Request Sent</button>`;
      } else if (profile.pendingReceived) {
        actionButton = `<button class="px-4 py-2 bg-gray-900 hover:bg-black text-white text-sm font-medium rounded-xl shadow transition-all" onclick="ProfilePage.acceptRequest(${profile.id})">Accept Request</button>`;
      } else {
        actionButton = `<button class="px-4 py-2 bg-gray-900 hover:bg-black text-white text-sm font-medium rounded-xl shadow transition-all" onclick="ProfilePage.sendRequest(${profile.id})">Add Friend</button>`;
      }

      content.innerHTML = `
        <div class="max-w-2xl mx-auto space-y-6 pb-20">
          ${isSelf ? '' : `<button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors mb-4" onclick="App.navigate('messages')">← Back to Messages</button>`}
          <div class="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div class="h-32 bg-gradient-to-br from-blue-500 to-teal-400 relative">
              <div class="absolute inset-0" style="background-image:url('data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.05\'%3E%3Ccircle cx=\'30\' cy=\'30\' r=\'30\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E')"></div>
            </div>
            <div class="px-6 sm:px-8 pb-6 flex flex-col sm:flex-row items-start sm:items-end gap-4">
              <div class="w-20 h-20 rounded-2xl bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center text-white text-3xl font-extrabold border-4 border-white -mt-10 shrink-0 shadow-lg">${initials}</div>
              <div class="flex-1 pt-2 sm:pt-4">
                <h2 class="text-2xl font-extrabold text-gray-900 tracking-tight">${profile.name || 'Student'}</h2>
                <div class="flex items-center gap-2 flex-wrap mt-1">
                  ${isSelf ? `<span class="text-sm text-gray-500">${profile.email}</span>` : ''}
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${profile.role === 'admin' ? 'bg-amber-50 text-amber-600 border border-amber-200' : 'bg-blue-50 text-blue-600 border border-blue-100'}">${this.getRoleLabel(profile.role)}</span>
                </div>
              </div>
              ${actionButton}
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8" id="profile-info">
            <h3 class="text-base font-bold text-gray-900 mb-6">Personal Information</h3>
            <div class="grid gap-5">
              ${[
                ['👤', 'Full Name', profile.name || 'Not set'],
                ['📧', 'Email', profile.email],
                ['📞', 'Phone', profile.phone_number || 'Not set'],
                ['🏛', 'Department', profile.department || 'Not set'],
                ['🎓', 'Year', profile.year ? `Year ${profile.year}` : 'Not set'],
              ].map(([icon, label, value]) => `
                <div class="flex items-center gap-4">
                  <div class="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0 text-base">${icon}</div>
                  <div>
                    <span class="text-xs font-medium text-gray-400 uppercase tracking-wider">${label}</span>
                    <p class="text-sm font-medium text-gray-800">${value}</p>
                  </div>
                </div>
              `).join('')}
              ${profile.bio ? `<div class="pt-4 border-t border-gray-50"><span class="text-xs font-medium text-gray-400 uppercase tracking-wider">Bio</span><p class="text-sm text-gray-600 mt-2 leading-relaxed">${profile.bio}</p></div>` : ''}
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
            <h3 class="text-base font-bold text-gray-900 mb-5">Account Details</h3>
            <div class="flex flex-col gap-4">
              <div class="flex justify-between text-sm"><span class="text-gray-500">Member since</span><span class="font-medium text-gray-900">${profile.created_at ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'N/A'}</span></div>
              <div class="flex justify-between text-sm"><span class="text-gray-500">Account type</span><span class="font-medium text-gray-900 capitalize">${profile.role}</span></div>
              <div class="flex justify-between text-sm"><span class="text-gray-500">User ID</span><span class="font-medium font-mono text-xs text-gray-400">${profile.id}</span></div>
            </div>
          </div>
        </div>
      `;

      if (isSelf) {
        document.getElementById('btn-edit-profile')?.addEventListener('click', () => this.showEditModal(profile));
      }
    } catch (err) { content.innerHTML = `<div class="empty-state"><p>Failed to load profile. ${err.message}</p></div>`; }
  },

  async sendRequest(userId) {
    try {
      await API.post('/v1/friends/request', { receiver_id: userId });
      Toast.success('Friend request sent!');
      this.render();
    } catch (err) { Toast.error(err.message); }
  },

  async acceptRequest(userId) {
    try {
      const data = await API.get('/v1/friends');
      const req = data.pendingIncoming.find(r => r.sender_id === userId);
      if (req) {
        await API.post('/v1/friends/accept', { request_id: req.request_id, action: 'accept' });
        Toast.success('Friend request accepted');
        this.render();
      }
    } catch (err) { Toast.error(err.message); }
  },

  showEditModal(profile) {
    Modal.open('Edit Profile', `
      <form id="edit-profile-form">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div><label class="block text-sm font-semibold text-gray-700 mb-2">Full Name</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="ep-name" value="${profile.name || ''}" /></div>
          <div><label class="block text-sm font-semibold text-gray-700 mb-2">Phone</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="ep-phone" value="${profile.phone || ''}" /></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5">
          <div><label class="block text-sm font-semibold text-gray-700 mb-2">Department</label><select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none cursor-pointer" id="ep-dept"><option value="">Select</option>${['Computer Science','Electronics','Mechanical','Civil','Chemistry','Physics','Mathematics','Management','Other'].map(d => `<option ${profile.department === d ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
          <div><label class="block text-sm font-semibold text-gray-700 mb-2">Year</label><select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none cursor-pointer" id="ep-year">${[1,2,3,4].map(y => `<option value="${y}" ${profile.year === y ? 'selected' : ''}>Year ${y}</option>`).join('')}</select></div>
        </div>
        <div class="mt-5"><label class="block text-sm font-semibold text-gray-700 mb-2">Bio</label><textarea class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none resize-y" id="ep-bio" rows="3">${profile.bio || ''}</textarea></div>
        <div class="flex gap-3 justify-end pt-5 mt-5 border-t border-gray-100"><button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button><button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all">Save Changes</button></div>
      </form>
    `);
    document.getElementById('edit-profile-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        const payload = { 
          name: document.getElementById('ep-name').value, 
          phone_number: document.getElementById('ep-phone').value,
          department: document.getElementById('ep-dept').value, 
          year: parseInt(document.getElementById('ep-year').value), 
          bio: document.getElementById('ep-bio').value 
        };
        const res = await API.put('/v1/profile', payload);
        API.setUser({ ...API.getUser(), ...res.user });
        Toast.success('Profile updated!'); Modal.close(); this.render(); App.updateUI();
      } catch (err) { Toast.error(err.message); }
    };
  }
};

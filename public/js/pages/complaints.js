// ============================================================
// Complaints Page
// ============================================================
const ComplaintsPage = {
  async render() {
    const user = API.getUser();
    const isAdmin = user?.role === 'admin';
    const canRaiseComplaint = user?.role === 'student';
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="page-loader"><div class="loader loader-blue" style="width:36px;height:36px"></div><p>Loading complaints...</p></div>';

    try {
      const data = await API.get('/complaints');
      const complaints = data.complaints || [];
      const stats = {};
      (data.stats || []).forEach((s) => {
        stats[s.status] = s.count;
      });

      const statusConfig = {
        pending: { label: 'Pending', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', icon: '⏳' },
        in_review: { label: 'In Review', color: '#0ea5e9', bg: 'rgba(14,165,233,0.12)', icon: '🔍' },
        resolved: { label: 'Resolved', color: '#10b981', bg: 'rgba(16,185,129,0.12)', icon: '✓' },
        fixed: { label: 'Fixed', color: '#14b8a6', bg: 'rgba(20,184,166,0.12)', icon: '🛠️' },
        rejected: { label: 'Rejected', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', icon: '✕' },
      };

      content.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          ${[
            { l: 'Total', v: complaints.length, c: '#475569' },
            { l: 'Pending', v: stats.pending || 0, c: '#f59e0b' },
            { l: 'In Review', v: stats.in_review || 0, c: '#0ea5e9' },
            { l: 'Fixed', v: stats.fixed || 0, c: '#14b8a6' },
          ].map((s) => `
            <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-center hover:shadow-md transition-shadow">
              <div class="text-3xl font-extrabold tracking-tight" style="color:${s.c}">${s.v}</div>
              <div class="text-xs font-medium text-gray-500 mt-2 uppercase tracking-wider">${s.l}</div>
            </div>
          `).join('')}
        </div>

        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-gray-100">
          <h3 class="text-xl font-bold text-gray-900 tracking-tight">${isAdmin ? 'All Complaints' : 'My Complaints'}</h3>
          ${canRaiseComplaint ? '<button class="px-5 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all" id="btn-file-complaint">+ File Complaint</button>' : ''}
        </div>

        ${complaints.length === 0 ? `
          <div class="bg-white border border-gray-100 rounded-2xl p-12 text-center shadow-sm">
            <p class="text-5xl mb-4">⚠️</p>
            <p class="text-gray-500 font-medium">No complaints found.</p>
          </div>
        ` : `
          <div class="flex flex-col gap-4">
            ${complaints.map((c) => {
              const st = statusConfig[c.status] || statusConfig.pending;
              const createdAt = c.created_at ? new Date(c.created_at) : null;
              const createdText = createdAt && !Number.isNaN(createdAt.getTime())
                ? createdAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : 'Recently';

              return `
                <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-all duration-200">
                  <div class="flex items-start gap-4">
                    <div class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-xl" style="background:${st.bg}">${st.icon}</div>
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-2 flex-wrap mb-2">
                        <h4 class="text-base font-semibold text-gray-900">${c.title}</h4>
                        <span class="px-2.5 py-0.5 rounded-md text-xs font-bold" style="background:${st.bg};color:${st.color}">${st.label}</span>
                        <span class="px-2.5 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-600">${c.category}</span>
                      </div>
                      <p class="text-sm text-gray-500 mb-4 leading-relaxed">${c.description}</p>
                      ${c.admin_response ? `
                        <div class="bg-gray-50 border border-gray-100 rounded-xl p-4 mb-4">
                          <div class="text-xs font-bold text-gray-900 mb-2 flex items-center gap-2">
                            <span class="bg-gray-900 text-white w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold">A</span>
                            Admin Response
                          </div>
                          <p class="text-sm text-gray-700 leading-relaxed">${c.admin_response}</p>
                        </div>
                      ` : ''}
                      <div class="flex justify-between items-center pt-3 border-t border-gray-50">
                        <span class="text-xs font-medium text-gray-400">${isAdmin && c.user_name ? `By ${c.user_name} · ` : ''}${createdText}</span>
                        ${isAdmin ? `<button class="px-4 py-2 bg-gray-900 hover:bg-black text-white text-sm font-medium rounded-xl shadow transition-all" onclick="ComplaintsPage.showRespondModal(${c.id}, '${c.title.replace(/'/g, "\\'")}', '${(c.admin_response || '').replace(/'/g, "\\'")}')">Respond</button>` : ''}
                      </div>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      `;

      document.getElementById('btn-file-complaint')?.addEventListener('click', () => this.showFileModal());
    } catch (_err) {
      content.innerHTML = '<div class="empty-state"><p>Failed to load complaints.</p></div>';
    }
  },

  showFileModal() {
    const cats = ['Academic', 'Infrastructure', 'Faculty', 'Administration', 'Hostel', 'Other'];
    Modal.open('File a Complaint', `
      <form id="complaint-form">
        <div class="mb-5"><label class="block text-sm font-semibold text-gray-700 mb-2">Title *</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="comp-title" required /></div>
        <div class="mb-5"><label class="block text-sm font-semibold text-gray-700 mb-2">Category</label><select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none cursor-pointer" id="comp-cat">${cats.map((c) => `<option>${c}</option>`).join('')}</select></div>
        <div class="mb-5"><label class="block text-sm font-semibold text-gray-700 mb-2">Description *</label><textarea class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none resize-y" id="comp-desc" rows="4" required></textarea></div>
        <div class="flex gap-3 justify-end pt-4 border-t border-gray-100"><button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button><button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all">Submit</button></div>
      </form>
    `);

    document.getElementById('complaint-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await API.post('/complaints', {
          title: document.getElementById('comp-title').value,
          description: document.getElementById('comp-desc').value,
          category: document.getElementById('comp-cat').value,
        });
        Toast.success('Complaint submitted!');
        Modal.close();
        this.render();
      } catch (err) {
        Toast.error(err.message);
      }
    };
  },

  showRespondModal(id, title, existingResponse) {
    Modal.open(`Respond: ${title}`, `
      <div class="form-group"><label class="label">Admin Response</label><textarea class="input" id="resp-text" rows="3">${existingResponse}</textarea></div>
      <div class="flex flex-wrap gap-2 mt-4">
        ${['pending', 'in_review', 'resolved', 'fixed', 'rejected'].map((s) => `
          <button class="flex-1 justify-center px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${s === 'resolved' ? 'bg-emerald-100/50 text-emerald-700 hover:bg-emerald-100' : s === 'fixed' ? 'bg-teal-100/50 text-teal-700 hover:bg-teal-100' : s === 'rejected' ? 'bg-red-100/50 text-red-700 hover:bg-red-100' : s === 'in_review' ? 'bg-sky-100/50 text-sky-700 hover:bg-sky-100' : 'bg-amber-100/50 text-amber-700 hover:bg-amber-100'}"
            onclick="ComplaintsPage.updateStatus(${id}, '${s}')">${s.replace('_', ' ')}</button>
        `).join('')}
      </div>
    `);
  },

  async updateStatus(id, status) {
    try {
      await API.put(`/complaints/${id}`, {
        status,
        admin_response: document.getElementById('resp-text')?.value || '',
      });
      Toast.success('Complaint updated');
      Modal.close();
      this.render();
    } catch (err) {
      Toast.error(err.message);
    }
  },
};

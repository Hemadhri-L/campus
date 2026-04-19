// ============================================================
// Notes Page
// ============================================================
const NotesPage = {
  activeFilter: '',

  formatDate(value) {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : 'Recently added';
  },

  async render() {
    const user = API.getUser();
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="page-loader"><div class="loader loader-blue" style="width:36px;height:36px"></div><p>Loading notes...</p></div>';

    try {
      const subjectsEndpoint = user?.role === 'teacher' ? '/v1/subjects/teacher/mine' : '/v1/subjects';
      const [notes, subjects] = await Promise.all([
        API.get('/notes'),
        API.get(subjectsEndpoint),
      ]);
      const colors = { pdf: '#ef4444', doc: '#0ea5e9', ppt: '#f59e0b', link: '#10b981', other: '#64748b' };
      const canUpload = user?.role === 'teacher' || user?.role === 'admin';
      const filteredNotes = this.activeFilter
        ? notes.filter((n) => String(n.subject_id) === this.activeFilter)
        : notes;

      content.innerHTML = `
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-gray-100">
          <div>
            <h3 class="text-xl font-bold text-gray-900 tracking-tight">Study Notes</h3>
            <p class="text-sm text-gray-500 mt-1">${filteredNotes.length} notes available${canUpload ? ' · teachers and admins can upload' : ''}</p>
          </div>
          <div class="flex gap-3 items-center w-full sm:w-auto">
            <select class="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none cursor-pointer flex-1 sm:flex-none" id="notes-filter">
              <option value="">All Subjects</option>
              ${subjects.map((s) => `<option value="${s.id}" ${this.activeFilter === String(s.id) ? 'selected' : ''}>${s.code ? `${s.code} - ` : ''}${s.name}</option>`).join('')}
            </select>
            ${canUpload ? '<button class="px-5 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all whitespace-nowrap" id="btn-upload-note">+ Upload Notes</button>' : ''}
          </div>
        </div>

        ${filteredNotes.length === 0 ? `
          <div class="bg-white border border-gray-100 rounded-2xl p-12 text-center shadow-sm">
            <p class="text-5xl mb-4">📘</p>
            <p class="text-gray-500 font-medium">${canUpload ? 'No notes found. Upload the first subject PDF.' : 'No notes found for the selected subject yet.'}</p>
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">${filteredNotes.map((n) => {
        const c = colors[n.file_type] || colors.other;
        return `
              <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-all duration-200 flex flex-col">
                <div class="flex items-start gap-3 mb-4">
                  <div class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-xl" style="background:${c}18">
                    ${n.file_type === 'pdf' ? '📕' : n.file_type === 'doc' ? '📘' : n.file_type === 'ppt' ? '📙' : '🔗'}
                  </div>
                  <div class="flex-1 min-w-0">
                    <h4 class="text-sm font-semibold text-gray-900 truncate">${n.title}</h4>
                    ${n.subject_name ? `<span class="inline-block mt-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-blue-50 text-blue-600 border border-blue-100">${n.subject_name}</span>` : ''}
                  </div>
                  <span class="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase shrink-0" style="background:${c}20;color:${c}">${n.file_type}</span>
                </div>
                ${n.description ? `<p class="text-sm text-gray-500 mb-4 truncate">${n.description}</p>` : ''}
                <div class="flex justify-between items-center border-t border-gray-50 pt-3 mt-auto">
                  <span class="text-xs font-medium text-gray-400">by ${n.uploader_name || 'Unknown'} · ${this.formatDate(n.created_at)}</span>
                  <div class="flex gap-2">
                    ${n.uploader_id === user?.id ? `<button class="px-3 py-1.5 bg-red-50 border border-red-100 rounded-lg hover:bg-red-100 text-red-600 text-xs font-medium transition-colors" onclick="NotesPage.deleteNote(${n.id})">Del</button>` : ''}
                    ${n.file_url ? `<a href="${n.file_url}" target="_blank" download class="px-3 py-1.5 bg-gray-900 hover:bg-black text-white text-xs font-medium rounded-lg shadow transition-all">Download</a>` : ''}
                  </div>
                </div>
              </div>
            `;
      }).join('')}</div>
        `}
      `;

      document.getElementById('notes-filter')?.addEventListener('change', (e) => {
        this.activeFilter = e.target.value;
        this.render();
      });
      document.getElementById('btn-upload-note')?.addEventListener('click', () => this.showUploadModal(subjects));
    } catch (_err) {
      content.innerHTML = '<div class="empty-state"><p>Failed to load notes.</p></div>';
    }
  },

  showUploadModal(subjects) {
    Modal.open('Upload Notes', `
      <form id="note-form" enctype="multipart/form-data">
        <div class="mb-5"><label class="block text-sm font-semibold text-gray-700 mb-2">Title *</label><input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="note-title" placeholder="e.g. Chapter 5 - Kinematics" required /></div>
        <div class="mb-5"><label class="block text-sm font-semibold text-gray-700 mb-2">Description</label><textarea class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none resize-y" id="note-desc" rows="2" placeholder="Brief description..."></textarea></div>
        <div class="mb-5"><label class="block text-sm font-semibold text-gray-700 mb-2">Subject *</label><select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none cursor-pointer" id="note-subject" required><option value="">Select subject</option>${subjects.map((s) => `<option value="${s.id}">${s.code ? `${s.code} - ` : ''}${s.name}</option>`).join('')}</select></div>
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Upload PDF File *</label>
          <input type="file" id="note-file" class="w-full px-4 py-2 border border-gray-200 rounded-xl bg-gray-50 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-gray-200 file:text-gray-700 hover:file:bg-gray-300 transition-all outline-none" accept=".pdf" required />
          <p class="text-xs text-gray-400 mt-2">Upload PDF files directly (max 10MB)</p>
        </div>
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Or provide File URL</label>
          <input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="note-url" placeholder="https://drive.google.com/..." />
          <p class="text-xs text-gray-400 mt-2">Alternative: provide a link to your PDF</p>
        </div>
        <div class="flex gap-3 justify-end pt-4 border-t border-gray-100">
          <button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button>
          <button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all">Upload</button>
        </div>
      </form>
    `);

    document.getElementById('note-form').onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      const originalText = btn.textContent;

      try {
        btn.disabled = true;
        btn.textContent = 'Uploading...';

        const fileInput = document.getElementById('note-file');
        const urlInput = document.getElementById('note-url');
        const formData = new FormData();
        formData.append('title', document.getElementById('note-title').value);
        formData.append('description', document.getElementById('note-desc').value);
        formData.append('subject_id', document.getElementById('note-subject').value);
        formData.append('file_type', 'pdf');

        if (fileInput.files[0]) {
          formData.append('note_file', fileInput.files[0]);
        } else if (urlInput.value) {
          formData.append('file_url', urlInput.value);
        } else {
          throw new Error('Please upload a PDF or provide a URL.');
        }

        await API.request('/notes', {
          method: 'POST',
          body: formData,
          headers: {},
        });

        Toast.success('Notes uploaded successfully!');
        Modal.close();
        this.render();
      } catch (err) {
        Toast.error(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    };
  },

  async deleteNote(id) {
    if (!confirm('Delete this note?')) return;
    try {
      await API.delete(`/notes/${id}`);
      Toast.success('Deleted');
      this.render();
    } catch (err) {
      Toast.error(err.message);
    }
  },
};

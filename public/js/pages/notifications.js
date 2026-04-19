// ============================================================
// Notifications Page
// ============================================================
const NotificationsPage = {
  async render() {
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="page-loader"><div class="loader loader-blue" style="width:36px;height:36px"></div><p>Loading notifications...</p></div>';
    try {
      const data = await API.get('/v1/notifications');
      const notifications = data.notifications || [];
      const unread = notifications.filter(n => !n.is_read).length;
      const typeConfig = {
        info: { color: '#0ea5e9', bg: 'rgba(14,165,233,0.1)', icon: 'ℹ️' },
        warning: { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', icon: '⚠️' },
        success: { color: '#10b981', bg: 'rgba(16,185,129,0.1)', icon: '✓' },
        error: { color: '#ef4444', bg: 'rgba(239,68,68,0.1)', icon: '✕' },
      };

      content.innerHTML = `
        <div class="max-w-2xl mx-auto space-y-6 pb-20">
          <div class="flex items-center justify-between gap-4">
            <div>
              <h3 class="text-xl font-bold text-gray-900 tracking-tight">Notifications</h3>
              ${unread > 0 ? `<p class="text-sm text-blue-600 font-medium mt-1">${unread} unread</p>` : ''}
            </div>
            ${unread > 0 ? '<button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors" id="btn-mark-all-read">✓✓ Mark all read</button>' : ''}
          </div>

          ${notifications.length === 0 ? `
            <div class="bg-white border border-gray-100 rounded-2xl p-16 text-center shadow-sm">
              <p class="text-5xl opacity-30 mb-4">🔔</p>
              <p class="text-base font-semibold text-gray-700 mb-1">No notifications yet</p>
              <p class="text-sm text-gray-400">We'll notify you when something important happens</p>
            </div>
          ` : `
            <div class="flex flex-col gap-3">
              ${notifications.map(n => {
                const cfg = typeConfig[n.type] || typeConfig.info;
                const timeAgo = this.timeAgo(new Date(n.created_at));
                return `<div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex gap-4 transition-all duration-200 hover:shadow-md ${n.is_read ? 'opacity-60' : ''}" style="cursor:${n.is_read ? 'default' : 'pointer'};border-left:3px solid ${n.is_read ? 'transparent' : cfg.color}" onclick="${!n.is_read ? `NotificationsPage.markRead(${n.id})` : ''}">
                  <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-lg" style="background:${cfg.bg}">${cfg.icon}</div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-start justify-between gap-2">
                      <h4 class="text-sm font-semibold text-gray-900">${n.title}</h4>
                      ${!n.is_read ? `<div class="w-2 h-2 rounded-full shrink-0 mt-1.5" style="background:${cfg.color}"></div>` : ''}
                    </div>
                    <p class="text-sm text-gray-500 mt-1">${n.message}</p>
                    <p class="text-xs text-gray-400 mt-2 font-medium">${timeAgo}</p>
                  </div>
                </div>`;
              }).join('')}
            </div>
          `}
        </div>
      `;

      document.getElementById('btn-mark-all-read')?.addEventListener('click', async () => {
        try { await API.put('/v1/notifications/read-all'); Toast.success('All marked as read'); this.render(); } catch (err) { Toast.error(err.message); }
      });
    } catch (err) { content.innerHTML = `<div class="empty-state"><p>Failed to load notifications.</p></div>`; }
  },

  async markRead(id) {
    try { await API.put(`/v1/notifications/${id}/read`); this.render(); } catch (err) { /* silent */ }
  },

  timeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    const intervals = [
      { label: 'year', seconds: 31536000 }, { label: 'month', seconds: 2592000 },
      { label: 'day', seconds: 86400 }, { label: 'hour', seconds: 3600 },
      { label: 'minute', seconds: 60 },
    ];
    for (const i of intervals) {
      const count = Math.floor(seconds / i.seconds);
      if (count > 0) return `${count} ${i.label}${count > 1 ? 's' : ''} ago`;
    }
    return 'just now';
  }
};

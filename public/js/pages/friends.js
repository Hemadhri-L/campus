// ============================================================
// Friends Page
// ============================================================
const FriendsPage = {
  tab: 'friends', // friends | incoming | outgoing | add

  async render() {
    const content = document.getElementById('page-content');
    content.innerHTML = '<div class="page-loader"><div class="loader loader-blue" style="width:36px;height:36px"></div><p>Loading friends...</p></div>';

    try {
      const data = await API.get('/v1/friends');
      
      content.innerHTML = `
        <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6 pb-4 border-b border-gray-100">
          <div class="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-2xl shrink-0">👥</div>
          <div class="flex-1">
            <h2 class="text-xl font-bold text-gray-900 tracking-tight">Friends</h2>
            <p class="text-sm text-gray-500 mt-0.5">Manage your friend list and requests</p>
          </div>
          <button class="px-5 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all w-full sm:w-auto" onclick="FriendsPage.tab='add'; FriendsPage.render()">+ Find Friends</button>
        </div>

        <div class="flex gap-2 p-1.5 bg-gray-100/80 rounded-2xl mb-6 flex-wrap sm:flex-nowrap border border-gray-200/50 shadow-sm">
          <button class="tab-btn flex-1 px-4 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${this.tab === 'friends' ? 'bg-white text-gray-900 shadow-sm border border-gray-200' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'}" data-tab="friends">My Friends (${data.friends?.length || 0})</button>
          <button class="tab-btn flex-1 px-4 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${this.tab === 'incoming' ? 'bg-white text-gray-900 shadow-sm border border-gray-200' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'}" data-tab="incoming">Incoming (${data.incomingRequests?.length || 0})</button>
          <button class="tab-btn flex-1 px-4 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${this.tab === 'outgoing' ? 'bg-white text-gray-900 shadow-sm border border-gray-200' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'}" data-tab="outgoing">Sent (${data.outgoingRequests?.length || 0})</button>
          <button class="tab-btn flex-1 px-4 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${this.tab === 'add' ? 'bg-white text-gray-900 shadow-sm border border-gray-200' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'}" data-tab="add">Find</button>
        </div>

        <div id="friends-content">
          ${this.tab === 'friends' ? this.renderFriends(data.friends || []) : ''}
          ${this.tab === 'incoming' ? this.renderIncoming(data.incomingRequests || []) : ''}
          ${this.tab === 'outgoing' ? this.renderOutgoing(data.outgoingRequests || []) : ''}
          ${this.tab === 'add' ? this.renderFind() : ''}
        </div>
      `;

      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.onclick = () => { this.tab = btn.dataset.tab; this.render(); };
      });
      
      // Bind find input
      if (this.tab === 'add') {
        const fi = document.getElementById('find-friend-input');
        if (fi) {
           fi.focus();
           fi.addEventListener('input', () => {
             clearTimeout(this.searchTimeout);
             this.searchTimeout = setTimeout(() => this.searchFriends(fi.value), 400);
           });
           this.searchFriends('');
        }
      }

    } catch (err) {
      content.innerHTML = `<div class="empty-state"><p>Failed to load friends. ${err.message}</p></div>`;
    }
  },

  renderFriends(friends) {
    if (friends.length === 0) return '<div class="bg-white border border-gray-100 rounded-2xl p-12 text-center shadow-sm"><p class="text-5xl mb-3">🤷‍♂️</p><p class="text-gray-500 font-medium">No friends yet.</p></div>';
    return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${friends.map(f => this.userCard(f, `<button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors" onclick="App.navigate('messages'); setTimeout(()=>MessagesPage.selectedUser={id:${f.id},name:'${f.name}'}, 100); setTimeout(()=>MessagesPage.loadChat(), 300)">💬 Chat</button>`)).join('')}</div>`;
  },

  renderIncoming(reqs) {
    if (reqs.length === 0) return '<div class="bg-white border border-gray-100 rounded-2xl p-12 text-center shadow-sm"><p class="text-gray-500 font-medium">No pending requests.</p></div>';
    return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${reqs.map(r => this.userCard({id:r.sender_id, name: r.name, email: r.email}, `
      <div class="flex gap-2">
        <button class="px-4 py-2 bg-gray-900 hover:bg-black text-white text-sm font-medium rounded-xl shadow transition-all" onclick="FriendsPage.respondRequest(${r.request_id}, 'accept')">Accept</button>
        <button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl hover:bg-gray-100 text-gray-700 text-sm font-medium transition-colors" onclick="FriendsPage.respondRequest(${r.request_id}, 'reject')">Decline</button>
      </div>
    `)).join('')}</div>`;
  },

  renderOutgoing(reqs) {
    if (reqs.length === 0) return '<div class="bg-white border border-gray-100 rounded-2xl p-12 text-center shadow-sm"><p class="text-gray-500 font-medium">No outgoing requests.</p></div>';
    return `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${reqs.map(r => this.userCard({id:r.receiver_id, name: r.name, email: r.email}, `<span class="px-3 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-500 border border-gray-200">Pending</span>`)).join('')}</div>`;
  },

  renderFind() {
    return `
      <div class="mb-6">
        <input class="w-full px-5 py-3 bg-white border border-gray-200 rounded-2xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none shadow-sm placeholder-gray-400" id="find-friend-input" placeholder="Search users by name or department..." />
      </div>
      <div id="find-results"></div>
    `;
  },

  async searchFriends(query) {
    const resContainer = document.getElementById('find-results');
    resContainer.innerHTML = '<p class="text-center text-xs p-5">Searching...</p>';
    try {
      const users = await API.get(`/v1/users?search=${encodeURIComponent(query)}`);
      if (users.length === 0) { resContainer.innerHTML = '<p class="text-center text-gray-400 text-sm p-5">No users found.</p>'; return; }
      
      resContainer.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${users.map(u => {
        let btn = '';
        if (u.isFriend) btn = `<button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-gray-400 text-sm font-medium cursor-not-allowed" disabled>Friends</button>`;
        else if (u.pendingSent) btn = `<button class="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-gray-400 text-sm font-medium cursor-not-allowed" disabled>Request Sent</button>`;
        else if (u.pendingReceived) btn = `<button class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-xl shadow transition-all" onclick="FriendsPage.respondRequestBySender(${u.id}, 'accept')">Accept Request</button>`;
        else btn = `<button class="px-4 py-2 bg-gray-900 hover:bg-black text-white text-sm font-medium rounded-xl shadow transition-all" onclick="FriendsPage.sendRequest(${u.id})">Add Friend</button>`;
        return this.userCard(u, btn);
      }).join('')}</div>`;
    } catch (err) { resContainer.innerHTML = '<p class="text-red-500 p-5">Error searching users.</p>'; }
  },

  userCard(u, actionsHtml = '') {
    return `
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4 hover:shadow-md transition-all duration-200 group">
        <div class="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-teal-400 text-white flex items-center justify-center font-bold text-lg shrink-0">${(u.name||'U')[0].toUpperCase()}</div>
        <div class="flex-1 cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap" onclick="App.navigate('profile'); setTimeout(()=>ProfilePage.render(${u.id}), 100)">
          <div class="font-semibold text-sm text-gray-900 group-hover:text-blue-600 transition-colors">${u.name}</div>
          <div class="text-xs text-gray-500 mt-0.5">${u.department || u.email || 'Student'}</div>
        </div>
        <div>${actionsHtml}</div>
      </div>
    `;
  },

  async sendRequest(userId) {
    try {
      await API.post('/v1/friends/request', { receiver_id: userId });
      Toast.success('Friend request sent!');
      this.render(); // refresh
    } catch (err) { Toast.error(err.message); }
  },

  async respondRequest(requestId, action) {
    try {
      await API.post('/v1/friends/accept', { request_id: requestId, action });
      Toast.success(action === 'accept' ? 'Friend added!' : 'Request declined');
      this.render();
    } catch (err) { Toast.error(err.message); }
  },
  
  async respondRequestBySender(senderId, action) {
    try {
       const data = await API.get('/v1/friends');
       const req = data.incomingRequests.find(r => r.sender_id === senderId);
       if (req) {
         await API.post('/v1/friends/accept', { request_id: req.request_id, action });
         Toast.success('Friend accepted!');
         this.render();
       }
    } catch(err) { Toast.error('Error accepting'); }
  }
};

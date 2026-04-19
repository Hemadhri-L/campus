// ============================================================
// Messages (Chat) Page
// ============================================================
const MessagesPage = {
  selectedUser: null,
  pollInterval: null,
  users: [],
  searchQuery: '',

  // ── activeProductId lives here, NOT on window ─────────────
  // Set by MarketplacePage before navigation
  pendingProductId: null,
  activeProductId: null,
  pendingSeller: null,

  async render() {
    const content = document.getElementById('page-content');
    content.classList.add('full-width');
    content.innerHTML = `
      <div class="page-loader">
        <div class="loader loader-blue" style="width:36px;height:36px"></div>
        <p>Loading chat...</p>
      </div>`;

    try {
      this.users = await API.get('/v1/messages/users');

      // ── If a pending seller inject exists (from marketplace) ──
      if (this.pendingSeller) {
        const alreadyInList = this.users.some(u => u.id === this.pendingSeller.id);
        if (!alreadyInList) {
          this.users.unshift(this.pendingSeller);
        }
      }

      const filteredUsers = this.users.filter(u =>
        u.name?.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        u.role?.toLowerCase().includes(this.searchQuery.toLowerCase())
      );

      content.innerHTML = `
        <div class="flex flex-col md:flex-row h-[calc(100vh-130px)] -mt-2 -mx-4 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div class="w-full md:w-80 flex-shrink-0 border-b md:border-b-0 md:border-r border-gray-100 chat-users flex flex-col h-1/3 md:h-full bg-white relative z-10">
            <div class="p-4 border-b border-gray-100">
              <h4 class="text-sm font-bold text-gray-900 mb-3">
                Conversations
              </h4>
              <input
                placeholder="Search users..."
                id="chat-search"
                value="${this.searchQuery}"
                class="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all outline-none placeholder-gray-400"
              />
            </div>
            <div class="flex-1 overflow-y-auto" id="chat-user-list">
              ${filteredUsers.length === 0
          ? '<p class="p-5 text-xs text-gray-400 text-center">No users found</p>'
          : filteredUsers.map(u => `
                    <div
                      class="chat-user-item flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors relative group ${this.selectedUser?.id === u.id ? 'active bg-blue-50/60' : 'hover:bg-gray-50'}"
                      data-id="${u.id}"
                      data-name="${(u.name || 'User').replace(/"/g, '&quot;')}"
                      style="border-left:3px solid ${this.selectedUser?.id === u.id ? '#0ea5e9' : 'transparent'}"
                    >
                      <div class="relative w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-teal-400 flex items-center justify-center text-white text-sm font-bold shrink-0">
                        ${(u.name || 'U')[0].toUpperCase()}
                        ${u.unread_count > 0
              ? `<div class="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] font-extrabold rounded-full px-1.5 py-0.5 border-2 border-white">
                               ${u.unread_count}
                             </div>`
              : ''}
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="text-sm font-medium truncate ${u.unread_count > 0 ? 'text-gray-900' : 'text-gray-700'}">
                          ${u.name || 'Unknown'}
                        </div>
                        <div class="text-xs text-gray-400 capitalize">
                          ${u.role || ''}${u.department ? ' · ' + u.department : ''}
                        </div>
                      </div>
                      
                      <!-- Delete Button (shows on hover) -->
                      <button
                        class="chat-delete-btn opacity-0 group-hover:opacity-100 transition-opacity bg-red-50 text-red-500 border-none w-7 h-7 rounded-lg cursor-pointer flex items-center justify-center text-sm shrink-0 hover:bg-red-100"
                        data-user-id="${u.id}"
                        data-user-name="${(u.name || 'User').replace(/"/g, '&quot;')}"
                        title="Delete conversation"
                        onclick="event.stopPropagation(); MessagesPage.confirmDelete(${u.id}, '${(u.name || 'User').replace(/'/g, "\\'")}');"
                      >🗑️</button>
                    </div>
                  `).join('')
        }
            </div>
          </div>

          <div class="flex-1 chat-area flex flex-col bg-gray-50 h-2/3 md:h-full min-w-0" id="chat-area">
            <div class="flex-1 flex flex-col items-center justify-center gap-3 text-gray-400">
              <span class="text-5xl opacity-20">💬</span>
              <p class="text-sm font-medium">Select a user to start chatting</p>
            </div>
          </div>
        </div>
      `;

      // ── Search ────────────────────────────────────────────────
      const searchInput = document.getElementById('chat-search');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          this.searchQuery = e.target.value;
          this.render();
          setTimeout(() => {
            const input = document.getElementById('chat-search');
            if (input) {
              input.focus();
              input.setSelectionRange(input.value.length, input.value.length);
            }
          }, 0);
        });
      }

      // ── User click handlers ───────────────────────────────────
      document.querySelectorAll('.chat-user-item').forEach(item => {
        // Hover effect for delete button
        item.addEventListener('mouseenter', () => {
          const deleteBtn = item.querySelector('.chat-delete-btn');
          if (deleteBtn) deleteBtn.style.opacity = '1';
        });
        item.addEventListener('mouseleave', () => {
          const deleteBtn = item.querySelector('.chat-delete-btn');
          if (deleteBtn) deleteBtn.style.opacity = '0';
        });

        // Click to open chat
        item.addEventListener('click', () => {
          document.querySelectorAll('.chat-user-item').forEach(i => {
            i.style.background = 'transparent';
            i.style.borderLeftColor = 'transparent';
            i.classList.remove('active');
          });
          item.style.background = 'rgba(14,165,233,0.08)';
          item.style.borderLeftColor = '#0ea5e9';
          item.classList.add('active');

          this.selectedUser = {
            id: parseInt(item.dataset.id),
            name: item.dataset.name,
          };

          const dot = item.querySelector('[style*="ef4444"]');
          if (dot) dot.remove();

          this.loadChat();
        });
      });

      // ── Auto-open pending seller from marketplace ─────────────
      if (this.pendingSeller) {
        const targetId = this.pendingSeller.id;
        this.pendingSeller = null;

        setTimeout(() => {
          const item = document.querySelector(`.chat-user-item[data-id="${targetId}"]`);
          if (item) item.click();
        }, 50);

      } else if (this.selectedUser) {
        this.loadChat();
      }

    } catch (err) {
      console.error('[MessagesPage.render]', err);
      content.innerHTML = `<div class="empty-state"><p>Failed to load chat.</p></div>`;
    }
  },

  // ── Load chat thread ────────────────────────────────────────
  async loadChat() {
    if (!this.selectedUser) return;

    const user = API.getUser();
    const area = document.getElementById('chat-area');
    if (!area) return;

    if (this.pendingProductId !== null) {
      this.activeProductId = this.pendingProductId;
      this.pendingProductId = null;
      console.log('[MessagesPage.loadChat] Consumed pendingProductId:', this.activeProductId);
    }

    console.log('[MessagesPage.loadChat] selectedUser:', this.selectedUser);
    console.log('[MessagesPage.loadChat] activeProductId:', this.activeProductId);

    try {
      const query = new URLSearchParams({ user_id: String(this.selectedUser.id) });
      if (this.activeProductId !== null && this.activeProductId !== undefined) {
        query.set('product_id', String(this.activeProductId));
      }

      const messages = await API.get(`/v1/messages?${query.toString()}`);

      area.innerHTML = `
        <div class="px-5 py-4 border-b border-gray-100 flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-teal-400 flex items-center justify-center text-white text-sm font-bold">
            ${this.selectedUser.name[0].toUpperCase()}
          </div>
          <div class="flex-1">
            <div class="text-sm font-semibold text-gray-900">
              ${this.selectedUser.name}
            </div>
            <div class="flex items-center gap-1.5">
              <div class="w-1.5 h-1.5 rounded-full bg-emerald-400"></div>
              <div class="text-xs text-gray-500">Active Session</div>
            </div>
          </div>
          ${this.activeProductId
          ? `<div class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100">🛒 Product #${this.activeProductId}</div>`
          : ''}
        </div>

        <div
          class="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-2"
          id="chat-messages"
        >
          ${messages.length === 0
          ? '<div class="flex-1 flex items-center justify-center text-gray-400 text-sm">No messages yet. Say hello!</div>'
          : messages.map(m => {
            const isMine = m.sender_id === user.id;
            return `
                  <div class="flex ${isMine ? 'justify-end' : 'justify-start'}">
                    <div class="chat-message ${isMine ? 'chat-mine' : 'chat-theirs'}">
                      <p>${m.message}</p>
                      <p class="chat-time">
                        ${new Date(m.created_at).toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            })}
                      </p>
                    </div>
                  </div>`;
          }).join('')
        }
        </div>

        <form
          id="chat-form"
          class="px-4 py-3 border-t border-gray-100 flex gap-2"
        >
          <input
            id="chat-input"
            placeholder="Type a message..."
            class="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all outline-none placeholder-gray-400"
            autocomplete="off"
          />
          <button type="submit" class="px-4 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow transition-all">
            📤
          </button>
        </form>
      `;

      const msgContainer = document.getElementById('chat-messages');
      if (msgContainer) msgContainer.scrollTop = msgContainer.scrollHeight;

      document.getElementById('chat-form').onsubmit = async (e) => {
        e.preventDefault();
        const input = document.getElementById('chat-input');
        const text = input.value.trim();
        if (!text) return;

        const payload = {
          receiver_id: this.selectedUser.id,
          message: text,
        };

        if (this.activeProductId !== null && this.activeProductId !== undefined) {
          payload.product_id = this.activeProductId;
        }

        console.log('=== [MessagesPage] Sending message ===');
        console.log('payload:', JSON.stringify(payload));

        try {
          input.disabled = true;
          await API.post('/v1/messages', payload);
          input.value = '';
          input.disabled = false;
          input.focus();
          this.loadChat();
        } catch (err) {
          console.error('[MessagesPage] Send failed:', err);
          input.disabled = false;
          Toast.error(err.message);
        }
      };

      // ── Poll for new messages (preserve draft input) ─────────
      clearInterval(this.pollInterval);

      this.pollInterval = setInterval(async () => {
        const input = document.getElementById('chat-input');
        const draft = input ? input.value : '';

        if (!document.getElementById('chat-messages')) {
          clearInterval(this.pollInterval);
          return;
        }

        await this.loadChat();

        const newInput = document.getElementById('chat-input');
        if (newInput && draft) {
          newInput.value = draft;
        }

      }, 5000);

    } catch (err) {
      console.error('[MessagesPage.loadChat]', err);
      if (area) {
        area.innerHTML = `
          <div class="p-6 text-center text-gray-400">
            Failed to load messages.
          </div>`;
      }
    }
  },

  // ── Confirm Delete ──────────────────────────────────────────
  confirmDelete(userId, userName) {
    Modal.open('Delete Conversation', `
      <div class="text-center py-6">
        <div class="text-5xl mb-5">🗑️</div>
        <p class="text-sm text-gray-700 mb-2">
          Are you sure you want to delete your conversation with
        </p>
        <p class="text-lg font-bold text-gray-900 mb-5">
          ${userName}?
        </p>
        <p class="text-xs text-gray-500">
          This will permanently delete all messages between you and this user.
        </p>
      </div>
      <div class="flex gap-3 justify-center pt-4 border-t border-gray-100">
        <button class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors" onclick="Modal.close()">Cancel</button>
        <button 
          class="px-5 py-2.5 bg-red-500 hover:bg-red-600 text-white font-medium rounded-xl shadow transition-all"
          onclick="MessagesPage.deleteConversation(${userId})"
        >Delete</button>
      </div>
    `);
  },

  // ── Delete Conversation ─────────────────────────────────────
  async deleteConversation(userId) {
    try {
      await API.delete(`/v1/messages/${userId}`);
      Toast.success('Conversation deleted successfully');
      Modal.close();

      // If this was the selected user, clear selection
      if (this.selectedUser?.id === userId) {
        this.selectedUser = null;
        this.activeProductId = null;
        const area = document.getElementById('chat-area');
        if (area) {
          area.innerHTML = `
            <div class="flex-1 flex flex-col items-center justify-center gap-3 text-gray-400">
              <span class="text-5xl opacity-20">💬</span>
              <p class="text-sm font-medium">Select a user to start chatting</p>
            </div>`;
        }
      }

      // Re-render to update user list
      this.render();

    } catch (err) {
      console.error('[MessagesPage.deleteConversation]', err);
      Toast.error(err.message || 'Failed to delete conversation');
    }
  },

  destroy() {
    clearInterval(this.pollInterval);
    this.pollInterval = null;
    this.activeProductId = null;
    this.pendingProductId = null;
    this.pendingSeller = null;
    const content = document.getElementById('page-content');
    if (content) content.classList.remove('full-width');
  },

  showFindUsers() {
    Modal.open('Find Users', `
      <div id="find-users-content">
        <input
          placeholder="Search name or department..."
          id="find-user-search"
          class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none mb-4 placeholder-gray-400"
        />
        <div
          id="find-user-results"
          class="flex flex-col gap-2 max-h-96 overflow-y-auto"
        >
          <p class="text-center text-gray-400 text-xs py-4">
            Type to start searching...
          </p>
        </div>
      </div>
    `);

    const renderResults = async () => {
      const q = document.getElementById('find-user-search').value;
      const resContainer = document.getElementById('find-user-results');
      resContainer.innerHTML = '<p class="text-center text-xs py-4">Searching...</p>';
      try {
        const users = await API.get(`/v1/users?search=${encodeURIComponent(q)}`);
        if (users.length === 0) {
          resContainer.innerHTML = '<p class="text-center text-gray-400 text-xs py-4">No users found.</p>';
          return;
        }
        resContainer.innerHTML = users.map(u => {
          let btn = '';
          if (u.isFriend) {
            btn = `<button class="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-400 text-xs font-medium cursor-not-allowed" disabled>Friends</button>`;
          } else if (u.pendingSent) {
            btn = `<button class="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-400 text-xs font-medium cursor-not-allowed" disabled>Added</button>`;
          } else if (u.pendingReceived) {
            btn = `<button class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg shadow transition-all" onclick="ProfilePage.acceptRequest(${u.id}); renderResults()">Accept</button>`;
          } else {
            btn = `<button class="px-3 py-1.5 bg-gray-900 hover:bg-black text-white text-xs font-medium rounded-lg shadow transition-all" onclick="ProfilePage.sendRequest(${u.id}); setTimeout(renderResults, 500)">Add Friend</button>`;
          }
          return `
            <div class="bg-white rounded-xl border border-gray-100 shadow-sm p-3 flex items-center gap-3 hover:shadow-md transition-all">
              <div class="w-9 h-9 rounded-lg bg-blue-500 text-white flex items-center justify-center font-bold text-sm">
                ${(u.name || 'U')[0].toUpperCase()}
              </div>
              <div
                class="flex-1 cursor-pointer"
                onclick="Modal.close(); App.navigate('profile'); setTimeout(() => ProfilePage.render(${u.id}), 100)"
              >
                <div class="font-semibold text-sm text-gray-900">${u.name}</div>
                <div class="text-xs text-gray-500">${u.department || 'Student'}</div>
              </div>
              ${btn}
            </div>
          `;
        }).join('');
      } catch (err) {
        resContainer.innerHTML = '<p class="text-red-500 text-xs py-4">Error searching users.</p>';
      }
    };

    document.getElementById('find-user-search').addEventListener('input', () => {
      clearTimeout(window.searchTimeout);
      window.searchTimeout = setTimeout(renderResults, 300);
    });
    renderResults();
  },
};
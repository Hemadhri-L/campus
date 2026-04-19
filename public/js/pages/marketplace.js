// ============================================================
// Marketplace Page
// ============================================================
const MarketplacePage = {
  activeCategory: 'All',
  activeTab: 'browse',
  products: [],

  renderProductMedia(product, size = 'large') {
    if (size === 'small') {
      return `
        <div class="w-14 h-14 rounded-xl bg-gray-100 flex items-center justify-center overflow-hidden shrink-0 text-xs text-gray-400 text-center ring-1 ring-gray-200">
          ${product.image_url
            ? `<img src="${product.image_url}" alt="${product.title}" style="width:100%;height:100%;object-fit:cover" onerror="this.parentNode.textContent='No image'"/>`
            : 'No image'}
        </div>
      `;
    }

    return product.image_url
      ? `<img src="${product.image_url}" alt="${product.title}" class="product-img" onerror="this.closest('.product-img-container').innerHTML='<div class=&quot;product-placeholder&quot;>No image</div>'"/>`
      : '<div class="product-placeholder">No image</div>';
  },

  async render() {
    const user = API.getUser();
    const content = document.getElementById('page-content');
    content.innerHTML = `
      <div class="page-loader">
        <div class="loader loader-blue" style="width:36px;height:36px"></div>
        <p>Loading marketplace...</p>
      </div>
    `;

    try {
      this.products = await API.get('/v1/products');
      const categorySet = new Set(this.products.map((p) => p.category).filter(Boolean));
      const categories = ['All', ...categorySet];
      const filtered = this.activeCategory === 'All'
        ? this.products
        : this.products.filter((p) => p.category === this.activeCategory);
      const myListings = this.products.filter((p) => p.user_id === user?.id);

      content.innerHTML = `
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 border-b border-gray-100 pb-4">
          <div class="flex-1">
            <h3 class="text-xl font-bold text-gray-900 tracking-tight">Campus Marketplace</h3>
            <p class="text-sm text-gray-500 mt-1">${this.products.length} items available</p>
          </div>
          <button class="px-5 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all outline-none w-full sm:w-auto" id="btn-sell">+ Sell Item</button>
        </div>

        <div class="flex gap-2 p-1.5 bg-gray-100/80 rounded-2xl mb-6 flex-wrap sm:flex-nowrap border border-gray-200/50 shadow-sm">
          ${[
            { key: 'browse', label: `Browse (${this.products.length})` },
            { key: 'listings', label: `My Listings (${myListings.length})` },
          ].map((t) => `
            <button class="tab-btn flex-1 sm:flex-none px-6 py-2.5 text-sm font-semibold rounded-xl transition-all duration-200 ${this.activeTab === t.key ? 'bg-white text-gray-900 shadow-sm border border-gray-200' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'}" data-tab="${t.key}">${t.label}</button>
          `).join('')}
        </div>

        <div id="mp-content">
          ${this.activeTab === 'listings'
            ? this.renderListings(myListings)
            : this.renderBrowse(filtered, categories, user)}
        </div>
      `;

      document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.onclick = () => {
          this.activeTab = btn.dataset.tab;
          this.render();
        };
      });

      document.querySelectorAll('.pill').forEach((pill) => {
        pill.onclick = () => {
          this.activeCategory = pill.dataset.cat;
          this.render();
        };
      });

      document.getElementById('btn-sell')?.addEventListener('click', () => this.showSellModal());

      if (window.gsap) {
        gsap.fromTo(
          '#mp-content .glass-sm, #mp-content .product-card',
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.4, stagger: 0.05, ease: 'power2.out' }
        );
      }
    } catch (err) {
      content.innerHTML = `<div class="empty-state"><p>Failed to load marketplace. ${err.message}</p></div>`;
    }
  },

  renderBrowse(filtered, categories, user) {
    return `
      <div class="flex gap-3 overflow-x-auto pb-4 mb-6 scrollbar-hide shrink-0 items-center">
        ${categories.map((c) => `
          <button class="pill px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 border border-gray-200 shadow-sm ${this.activeCategory === c ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-700 hover:bg-gray-50'}" data-cat="${c}">${c}</button>
        `).join('')}
      </div>

      ${filtered.length === 0 ? `
        <div class="bg-white border border-gray-100 rounded-2xl p-12 text-center shadow-sm max-w-lg mx-auto">
          <p class="text-6xl mb-4">📦</p>
          <p class="text-gray-500 font-medium">No products found in this category.</p>
        </div>
      ` : `
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          ${filtered.map((p) => `
            <div class="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col group">
              <div class="product-img-container">
                ${this.renderProductMedia(p)}
              </div>

              <div class="p-5 flex flex-col flex-1">
                <div class="flex justify-between gap-2 mb-1.5">
                  <h4 class="text-base font-bold text-gray-900 tracking-tight overflow-hidden text-ellipsis whitespace-nowrap">${p.title}</h4>
                  <span class="text-lg font-extrabold text-blue-600 shrink-0">₹${Number(p.price).toLocaleString()}</span>
                </div>

                <p class="text-sm text-gray-500 mb-4 overflow-hidden text-ellipsis whitespace-nowrap">${p.description || 'No description'}</p>

                <div class="flex justify-between items-center mb-2.5">
                  <span class="text-xs font-medium text-gray-500">By <span class="text-gray-700">${p.seller_name || 'Unknown'}</span></span>
                  <span class="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded-md">${p.seller_phone ? `Ph: ${p.seller_phone}` : ''}</span>
                </div>

                <div class="mt-auto">
                  ${p.user_id !== user?.id ? `
                    <button class="w-full py-2.5 bg-gray-900 hover:bg-black text-white text-sm font-medium rounded-xl shadow-sm hover:shadow transition-all outline-none flex justify-center items-center"
                      onclick="MarketplacePage.contactSeller(${p.user_id}, '${(p.seller_name || 'Seller').replace(/'/g, "\\'")}', '${p.title.replace(/'/g, "\\'")}', ${p.id})">Message Seller</button>
                  ` : `
                    <button class="w-full py-2.5 bg-gray-50 border border-gray-200 text-gray-400 text-sm font-medium rounded-xl outline-none flex justify-center items-center cursor-not-allowed" disabled>Your Listing</button>
                  `}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    `;
  },

  renderListings(listings) {
    if (listings.length === 0) {
      return `
        <div class="bg-white border border-gray-100 rounded-2xl p-12 text-center shadow-sm max-w-lg mx-auto">
          <p class="text-6xl mb-4">📋</p>
          <p class="text-gray-500 font-medium">You haven't listed any items yet. Click "+ Sell Item" to start.</p>
        </div>
      `;
    }

    return `
      <div class="flex flex-col gap-3">
        ${listings.map((p) => `
          <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:px-6 sm:py-5 flex items-center gap-4 hover:shadow-md transition-shadow group">
            ${this.renderProductMedia(p, 'small')}
            <div class="flex-1 min-w-0">
              <div class="text-base font-bold text-gray-900 tracking-tight group-hover:text-blue-600 transition-colors">${p.title}</div>
              <div class="text-sm font-semibold text-gray-500 mt-0.5">₹${Number(p.price).toLocaleString()}</div>
            </div>
            <span class="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-600 border border-blue-100">Active</span>
          </div>
        `).join('')}
      </div>
    `;
  },

  contactSeller(sellerId, sellerName, productTitle, productId) {
    if (typeof MessagesPage === 'undefined') {
      Toast.error('Messages module not loaded.');
      return;
    }

    MessagesPage.pendingProductId = productId;
    MessagesPage.activeProductId = productId;
    MessagesPage.pendingSeller = {
      id: sellerId,
      name: sellerName,
      role: 'seller',
      department: '',
      unread_count: 0,
    };

    App.navigate('messages');

    setTimeout(() => {
      const input = document.getElementById('chat-input');
      if (input) {
        input.value = `Hi ${sellerName}! I'm interested in "${productTitle}". Is it still available?`;
      }
    }, 800);
  },

  showSellModal() {
    Modal.open('List a Product', `
      <form id="sell-form" enctype="multipart/form-data">
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Title *</label>
          <input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" id="sell-title" placeholder="e.g. Physics Textbook" required />
        </div>
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Description</label>
          <textarea class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none resize-y" id="sell-desc" placeholder="Describe your item - condition, defects, what's included..." rows="3"></textarea>
        </div>
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Price (₹) *</label>
          <input class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none" type="number" id="sell-price" min="1" step="1" placeholder="e.g. 500" required />
        </div>
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Category</label>
          <select class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-gray-900 focus:ring-1 focus:ring-gray-900 transition-all text-sm outline-none cursor-pointer" id="sell-category">
            <option value="Books">Books</option>
            <option value="Electronics">Electronics</option>
            <option value="Clothing">Clothing</option>
            <option value="Stationery">Stationery</option>
            <option value="Food">Food</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div class="mb-5">
          <label class="block text-sm font-semibold text-gray-700 mb-2">Product Image *</label>
          <input type="file" id="sell-image-file" class="w-full px-4 py-2 border border-gray-200 rounded-xl bg-gray-50 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-gray-200 file:text-gray-700 hover:file:bg-gray-300 transition-all outline-none" accept="image/*" required />
          <p class="text-[11px] text-gray-500 mt-1">Upload a real photo of the product so buyers see the actual item.</p>
        </div>
        <div class="flex gap-2.5 justify-end mt-5">
          <button type="button" class="px-5 py-2.5 rounded-xl hover:bg-gray-100 text-gray-700 font-medium transition-colors outline-none" onclick="Modal.close()">Cancel</button>
          <button type="submit" class="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all outline-none">List Product</button>
        </div>
      </form>
    `);

    document.getElementById('sell-form').onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type="submit"]');
      const originalText = btn.textContent;

      try {
        btn.disabled = true;
        btn.textContent = 'Listing...';

        const fileInput = document.getElementById('sell-image-file');
        if (!fileInput.files[0]) {
          throw new Error('Please upload a product image.');
        }

        const formData = new FormData();
        formData.append('title', document.getElementById('sell-title').value);
        formData.append('description', document.getElementById('sell-desc').value);
        formData.append('price', document.getElementById('sell-price').value);
        formData.append('category', document.getElementById('sell-category').value);
        formData.append('product_image', fileInput.files[0]);

        await API.request('/v1/products', {
          method: 'POST',
          body: formData,
          headers: {},
        });

        Toast.success('Product listed successfully!');
        Modal.close();
        this.activeTab = 'listings';
        this.render();
      } catch (err) {
        Toast.error(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    };
  },

  async markAsSold(id) {
    if (!confirm('Mark this item as sold? It will no longer be visible to others.')) return;
    try {
      await API.put(`/v1/products/${id}`, { status: 'sold' });
      Toast.success('Product marked as sold');
      this.render();
    } catch (err) {
      Toast.error(err.message);
    }
  },

  async deleteProduct(id) {
    if (!confirm('Delete this listing permanently?')) return;
    try {
      await API.delete(`/v1/products/${id}`);
      Toast.success('Listing deleted');
      this.render();
    } catch (err) {
      Toast.error(err.message);
    }
  },
};

// ============================================================
// Modal System
// ============================================================
const Modal = {
  open(title, contentHTML) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = contentHTML;
    document.getElementById('modal-overlay').style.display = 'flex';
  },
  close() {
    document.getElementById('modal-overlay').style.display = 'none';
    document.getElementById('modal-body').innerHTML = '';
  },
  init() {
    document.getElementById('modal-close').onclick = () => this.close();
    document.getElementById('modal-overlay').onclick = (e) => {
      if (e.target === e.currentTarget) this.close();
    };
  }
};

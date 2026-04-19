// ============================================================
// Constants
// ============================================================
const ATTENDANCE_CONFIG = {
  MIN_ATTENDANCE_PCT: 75,
  DATE_FORMAT: 'en-US',
  API_ENDPOINTS: {
    SUBJECTS: '/v1/subjects/teacher/mine',
    SUBJECT_STUDENTS: (id) => `/v1/attendance/subject/${id}/students`,
    SUBJECT_CALENDAR: (id) => `/v1/attendance/subject/${id}/calendar`,
    MARK: '/v1/attendance/mark',
    STUDENT: (id) => `/v1/attendance/student/${id}`,
    STUDENT_CALENDAR: (id) => `/v1/attendance/student/${id}/calendar`,
    SUMMARY: '/v1/attendance/summary',
  },
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ============================================================
// Utility Helpers
// ============================================================
const AttendanceUtils = {
  escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  clamp(value, min = 0, max = 100) {
    return Math.min(max, Math.max(min, value));
  },

  getTodayDate() {
    return new Date().toISOString().split('T')[0];
  },

  getTodayMonth() {
    return new Date().toISOString().slice(0, 7);
  },

  // BUG #13 FIX: Validate format before comparing
  isFutureDate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
    return dateStr > this.getTodayDate();
  },

  // BUG #13 FIX: Validate format before comparing
  isFutureMonth(monthStr) {
    if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return false;
    return monthStr > this.getTodayMonth();
  },

  formatMonthYear(monthStr) {
    const [year, month] = monthStr.split('-').map(Number);
    return `${MONTH_NAMES[month - 1]} ${year}`;
  },

  prevMonth(monthStr) {
    const [year, month] = monthStr.split('-').map(Number);
    const d = new Date(year, month - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },

  nextMonth(monthStr) {
    const [year, month] = monthStr.split('-').map(Number);
    const d = new Date(year, month, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },

  getDaysInMonth(monthStr) {
    const [year, month] = monthStr.split('-').map(Number);
    return new Date(year, month, 0).getDate();
  },

  getFirstDayOfWeek(monthStr) {
    const [year, month] = monthStr.split('-').map(Number);
    return new Date(year, month - 1, 1).getDay();
  },

  formatDateStr(monthStr, day) {
    return `${monthStr}-${String(day).padStart(2, '0')}`;
  },

  renderErrorBlock(message) {
    return `
      <div class="empty-state">
        <div class="empty-icon">⚠</div>
        <p class="error-text">${this.escapeHTML(message)}</p>
      </div>
    `;
  },

  renderLoadingBlock(message = 'Loading...') {
    return `
      <div class="page-loader">
        <div class="loader loader-blue"></div>
        <p>${this.escapeHTML(message)}</p>
      </div>
    `;
  },

  getAttendanceColorVar(pct) {
    const { MIN_ATTENDANCE_PCT } = ATTENDANCE_CONFIG;
    if (pct >= MIN_ATTENDANCE_PCT) return 'var(--mint)';
    if (pct >= MIN_ATTENDANCE_PCT - 10) return 'var(--warning)';
    return 'var(--error)';
  },

  getProgressClass(pct) {
    const { MIN_ATTENDANCE_PCT } = ATTENDANCE_CONFIG;
    if (pct >= MIN_ATTENDANCE_PCT) return 'progress-green';
    if (pct >= MIN_ATTENDANCE_PCT - 10) return 'progress-yellow';
    return 'progress-red';
  },

  getErrorMessage(err) {
    if (err instanceof Error) return err.message;
    if (typeof err === 'string') return err;
    return 'An unexpected error occurred.';
  },
};

// ============================================================
// Attendance Page (Role-Based)
// ============================================================
const AttendancePage = {
  // State
  viewMode: 'normal', // 'normal' | 'calendar'
  calMonth: AttendanceUtils.getTodayMonth(),
  calSubjectId: null,
  _subjects: [],
  _calSelectedDate: null,
  _calPanelToken: null,
  _prefillSubject: null,
  _prefillDate: null,

  // ─────────────────────────────────────────────
  // Entry Point
  // ─────────────────────────────────────────────
  async render() {
    const content = document.getElementById('page-content');

    let user = API.getUser();
    if (!user) {
      Router.navigate('/login');
      return;
    }

    try {
      const latestUser = await API.get('/v1/profile');
      API.setUser(latestUser);
      user = latestUser;
      if (typeof App !== 'undefined' && typeof App.updateUI === 'function') {
        App.updateUI();
      }
    } catch (_err) {
      // Fall back to locally stored user
    }

    content.innerHTML = AttendanceUtils.renderLoadingBlock('Loading attendance...');

    try {
      if (user.role === 'teacher' || user.role === 'admin') {
        await this.renderTeacherView(content, user);
      } else {
        await this.renderStudentView(content, user.id);
      }
    } catch (err) {
      content.innerHTML = AttendanceUtils.renderErrorBlock(
        AttendanceUtils.getErrorMessage(err)
      );
    }
  },

  // ─────────────────────────────────────────────
  // VIEW TOGGLE
  // ─────────────────────────────────────────────
  buildViewToggle() {
    return `
      <div
        class="flex items-center bg-gray-100 p-1 rounded-full border border-gray-200 shadow-sm"
        id="attendance-view-toggle"
      >
        <button
          class="view-toggle-btn flex-1 flex items-center justify-center gap-2 px-4 py-1.5
                 rounded-full text-sm font-medium transition-all duration-200
                 ${this.viewMode === 'normal'
        ? 'bg-white text-gray-900 shadow border border-gray-200'
        : 'text-gray-500 hover:text-gray-700'}"
          data-view="normal"
          aria-pressed="${this.viewMode === 'normal'}"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="2" aria-hidden="true">
            <line x1="8" y1="6" x2="21" y2="6"></line>
            <line x1="8" y1="12" x2="21" y2="12"></line>
            <line x1="8" y1="18" x2="21" y2="18"></line>
            <line x1="3" y1="6" x2="3.01" y2="6"></line>
            <line x1="3" y1="12" x2="3.01" y2="12"></line>
            <line x1="3" y1="18" x2="3.01" y2="18"></line>
          </svg>
          Normal
        </button>
        <button
          class="view-toggle-btn flex-1 flex items-center justify-center gap-2 px-4 py-1.5
                 rounded-full text-sm font-medium transition-all duration-200
                 ${this.viewMode === 'calendar'
        ? 'bg-white text-gray-900 shadow border border-gray-200'
        : 'text-gray-500 hover:text-gray-700'}"
          data-view="calendar"
          aria-pressed="${this.viewMode === 'calendar'}"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
               stroke="currentColor" stroke-width="2" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
          Calendar
        </button>
      </div>
    `;
  },

  bindViewToggle() {
    document.querySelectorAll('#attendance-view-toggle .view-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.viewMode = btn.dataset.view;
        this.render();
      });
    });
  },

  // ═════════════════════════════════════════════
  // TEACHER / ADMIN VIEW
  // ═════════════════════════════════════════════
  async renderTeacherView(content, user) {
    let subjects = [];

    try {
      const endpoint = user.role === 'admin'
        ? '/v1/subjects'
        : ATTENDANCE_CONFIG.API_ENDPOINTS.SUBJECTS;
      subjects = await API.get(endpoint);
      this._subjects = subjects;
    } catch (err) {
      content.innerHTML = AttendanceUtils.renderErrorBlock(
        `Failed to load subjects: ${AttendanceUtils.getErrorMessage(err)}`
      );
      return;
    }

    if (this.viewMode === 'calendar') {
      this.renderTeacherCalendarView(content, subjects);
    } else {
      this.renderTeacherNormalView(content, subjects);
    }
  },

  // ── Teacher NORMAL View ──────────────────────
  renderTeacherNormalView(content, subjects) {
    const { escapeHTML } = AttendanceUtils;
    const today = AttendanceUtils.getTodayDate();

    const subjectOptions = subjects.length
      ? subjects
        .map(
          (s) =>
            `<option value="${parseInt(s.id, 10)}">
                ${escapeHTML(s.code)}: ${escapeHTML(s.name)}
              </option>`
        )
        .join('')
      : '<option disabled>No subjects assigned yet</option>';

    content.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-6">

        <!-- View Toggle -->
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 class="text-xl font-bold text-gray-900 tracking-tight">Attendance Management</h3>
            <p class="text-sm text-gray-500 mt-1">Mark and manage student attendance</p>
          </div>
          ${this.buildViewToggle()}
        </div>

        <!-- Filter Panel -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 transition-all">
          <h3 class="text-base font-semibold text-gray-800 mb-4">Filter Roster</h3>

          ${subjects.length === 0 ? `
            <div class="bg-yellow-50 text-yellow-800 border-l-4 border-yellow-400 p-4
                        rounded-xl mb-4 text-sm font-medium">
              No subjects are assigned to you yet. Ask the admin to assign you as the
              instructor for a subject.
            </div>
          ` : ''}

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label class="block text-sm font-medium text-gray-600 mb-2"
                     for="teacher-subject-select">Subject</label>
              <select
                id="teacher-subject-select"
                class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl
                       focus:border-gray-800 focus:ring-2 focus:ring-gray-100
                       transition-all text-sm outline-none"
                aria-label="Select Subject"
              >
                <option value="">-- Select Subject --</option>
                ${subjectOptions}
              </select>
            </div>

            <div>
              <label class="block text-sm font-medium text-gray-600 mb-2"
                     for="teacher-date-select">Date</label>
              <input
                type="date"
                id="teacher-date-select"
                class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl
                       focus:border-gray-800 focus:ring-2 focus:ring-gray-100
                       transition-all text-sm outline-none"
                value="${today}"
                max="${today}"
                aria-label="Select Date"
              />
            </div>

            <button
              class="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-medium
                     rounded-xl shadow-sm hover:shadow-md hover:-translate-y-0.5
                     transition-all outline-none"
              id="btn-load-students"
            >
              Load Students
            </button>
          </div>
        </div>

        <!-- Students Panel -->
        <!-- BUG #3 FIX: style="display:none" instead of class="hidden" so JS toggle works -->
        <div
          id="attendance-students-container"
          class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 transition-all duration-300"
          style="display:none;"
          aria-live="polite"
        >
          <div class="flex flex-col sm:flex-row justify-between items-start
                      sm:items-center gap-4 mb-6">
            <h4 class="font-semibold text-gray-900">Enrolled Students</h4>
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 text-sm
                       font-medium border border-gray-200 rounded-lg transition-colors outline-none"
                id="btn-mark-all-present"
              >
                ✓ All Present
              </button>
              <button
                type="button"
                class="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 text-gray-700 text-sm
                       font-medium border border-gray-200 rounded-lg transition-colors outline-none"
                id="btn-mark-all-absent"
              >
                ✗ All Absent
              </button>
            </div>
          </div>

          <!-- Summary Bar -->
          <div
            id="attendance-summary-bar"
            class="flex gap-4 mb-4 text-sm font-medium bg-gray-50 p-3
                   rounded-xl border border-gray-100 flex-wrap"
          >
            <!-- BUG #14 FIX: Colors applied by updateSummaryBar/resetSummaryBar, not hardcoded -->
            <span id="summary-present">Present: 0</span>
            <span id="summary-absent">Absent: 0</span>
            <span id="summary-unmarked">Unmarked: 0</span>
          </div>

          <form id="mark-attendance-form" novalidate>
            <div id="students-list" class="flex flex-col gap-2 mb-6" role="list"></div>

            <div class="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                class="px-5 py-2.5 bg-white border border-gray-200 text-gray-700
                       hover:bg-gray-50 font-medium rounded-xl transition-colors outline-none"
                id="btn-reset-attendance"
              >
                Reset
              </button>
              <button
                type="submit"
                class="px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-medium
                       rounded-xl shadow-sm hover:shadow-md hover:-translate-y-0.5
                       transition-all outline-none"
                id="btn-submit-attendance"
              >
                Save Attendance
              </button>
            </div>
          </form>
        </div>

      </div>
    `;

    this.bindViewToggle();
    this.bindTeacherEvents();

    if (this._prefillSubject) {
      const subjectSelect = document.getElementById('teacher-subject-select');
      if (subjectSelect) subjectSelect.value = this._prefillSubject;
      this._prefillSubject = null;
    }
    if (this._prefillDate) {
      const dateInput = document.getElementById('teacher-date-select');
      if (dateInput) dateInput.value = this._prefillDate;
      this._prefillDate = null;
      this.loadEnrolledStudents();
    }
  },

  bindTeacherEvents() {
    document
      .getElementById('btn-load-students')
      .addEventListener('click', () => this.loadEnrolledStudents());

    document
      .getElementById('btn-mark-all-present')
      .addEventListener('click', () => {
        document.querySelectorAll('.radio-present').forEach((r) => (r.checked = true));
        this.updateSummaryBar();
      });

    document
      .getElementById('btn-mark-all-absent')
      .addEventListener('click', () => {
        document.querySelectorAll('.radio-absent').forEach((r) => (r.checked = true));
        this.updateSummaryBar();
      });

    document
      .getElementById('btn-reset-attendance')
      .addEventListener('click', () => {
        document
          .querySelectorAll('.student-row input[type="radio"]')
          .forEach((r) => (r.checked = false));
        this.updateSummaryBar();
      });

    document
      .getElementById('mark-attendance-form')
      .addEventListener('submit', (e) => this.handleAttendanceSubmit(e));
  },

  async loadEnrolledStudents() {
    const subjectId = document.getElementById('teacher-subject-select').value;
    const date = document.getElementById('teacher-date-select').value;

    if (!subjectId) { Toast.error('Please select a subject.'); return; }
    if (!date) { Toast.error('Please select a date.'); return; }
    if (AttendanceUtils.isFutureDate(date)) {
      Toast.error('Cannot load attendance for a future date.');
      return;
    }

    const container = document.getElementById('attendance-students-container');
    const list = document.getElementById('students-list');

    // BUG #3 FIX: style.display reliably overrides without Tailwind class conflict
    container.style.display = 'block';

    list.innerHTML = `
      <div class="p-5 text-center text-gray-500">
        <div class="loader loader-blue mx-auto mb-2"></div>
        Loading students...
      </div>
    `;
    this.resetSummaryBar();

    try {
      const endpoint = ATTENDANCE_CONFIG.API_ENDPOINTS.SUBJECT_STUDENTS(subjectId);
      const response = await API.get(`${endpoint}?date=${date}`);
      const students = Array.isArray(response?.students) ? response.students : [];
      const hasExistingAttendance = students.some(
        (s) => s.status === 'Present' || s.status === 'Absent'
      );

      if (students.length === 0) {
        list.innerHTML = `
          <div class="p-5 text-center text-gray-500">
            No students are enrolled in this subject.
          </div>
        `;
        return;
      }

      list.innerHTML = students.map((s) => this.buildStudentRow(s)).join('');

      const submitBtn = document.getElementById('btn-submit-attendance');
      const summaryBar = document.getElementById('attendance-summary-bar');

      if (submitBtn) {
        submitBtn.textContent = hasExistingAttendance
          ? 'Update Attendance'
          : 'Save Attendance';
      }

      if (summaryBar) {
        const infoId = 'attendance-edit-info';
        document.getElementById(infoId)?.remove();
        const info = document.createElement('span');
        info.id = infoId;
        info.style.marginLeft = 'auto';
        info.style.fontSize = '12px';
        info.style.color = hasExistingAttendance ? 'var(--blue)' : 'var(--gray-500)';
        info.textContent = hasExistingAttendance
          ? 'Existing attendance found for this date. Saving will update it.'
          : 'No attendance recorded yet for this date.';
        summaryBar.appendChild(info);
      }

      list.querySelectorAll('input[type="radio"]').forEach((radio) => {
        radio.addEventListener('change', () => this.updateSummaryBar());
      });

      this.updateSummaryBar();
    } catch (err) {
      list.innerHTML = `
        <div class="p-4 text-center text-red-600">
          ${AttendanceUtils.escapeHTML(AttendanceUtils.getErrorMessage(err))}
        </div>
      `;
    }
  },

  // BUG #1 FIX: Removed duplicate class attribute — merged into single class attr
  buildStudentRow(s) {
    const { escapeHTML } = AttendanceUtils;
    const studentId = parseInt(s.id, 10);
    const isPresentChecked = s.status === 'Present' ? 'checked' : '';
    const isAbsentChecked = s.status === 'Absent' ? 'checked' : '';

    return `
      <div
        class="student-row flex flex-col sm:flex-row sm:items-center justify-between p-4
               bg-gray-50 hover:bg-gray-100 border border-transparent
               hover:border-gray-200 hover:shadow-sm rounded-xl transition-all duration-200 gap-4"
        data-id="${studentId}"
        role="listitem"
      >
        <div class="flex flex-col">
          <div class="font-bold text-gray-900 text-sm tracking-tight">
            ${escapeHTML(s.name)}
          </div>
          <div class="text-xs text-gray-500 font-medium mt-0.5">
            ID: ${studentId}
          </div>
        </div>

        <div class="flex items-center gap-6 bg-white px-4 py-2 rounded-lg
                    border border-gray-200 shadow-sm">
          <label class="flex items-center gap-2 cursor-pointer text-sm select-none group">
            <input
              type="radio"
              class="radio-present w-4 h-4 text-emerald-600 border-gray-300
                     focus:ring-emerald-500 cursor-pointer"
              name="status-${studentId}"
              value="Present"
              aria-label="Mark ${escapeHTML(s.name)} present"
              ${isPresentChecked}
            />
            <span class="text-gray-600 group-hover:text-emerald-700 font-semibold
                         transition-colors">Present</span>
          </label>

          <label class="flex items-center gap-2 cursor-pointer text-sm select-none group">
            <input
              type="radio"
              class="radio-absent w-4 h-4 text-rose-600 border-gray-300
                     focus:ring-rose-500 cursor-pointer"
              name="status-${studentId}"
              value="Absent"
              aria-label="Mark ${escapeHTML(s.name)} absent"
              ${isAbsentChecked}
            />
            <span class="text-gray-600 group-hover:text-rose-700 font-semibold
                         transition-colors">Absent</span>
          </label>
        </div>
      </div>
    `;
  },

  async handleAttendanceSubmit(e) {
    e.preventDefault();

    const subjectId = document.getElementById('teacher-subject-select').value;
    const date = document.getElementById('teacher-date-select').value;
    const btn = document.getElementById('btn-submit-attendance');

    if (!subjectId) { Toast.error('Please select a subject first.'); return; }
    if (!date) { Toast.error('Please select a date first.'); return; }

    const studentRows = document.querySelectorAll('.student-row');
    const allStudentsData = Array.from(studentRows).map((row) => {
      const id = parseInt(row.dataset.id, 10);
      const status = row.querySelector(`input[name="status-${id}"]:checked`)?.value;
      return { student_id: id, status };
    });

    const unmarked = allStudentsData.filter((s) => !s.status);
    if (unmarked.length > 0) {
      Toast.error(`Please mark attendance for all students. (${unmarked.length} unmarked)`);
      return;
    }

    // BUG #2 FIX: Capture original button text BEFORE changing it
    const originalBtnText = btn.textContent.trim();
    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
      const response = await API.post(ATTENDANCE_CONFIG.API_ENDPOINTS.MARK, {
        subject_id: parseInt(subjectId, 10),
        date,
        students: allStudentsData,
      });

      Toast.success(
        response?.updated_count > 0
          ? `Attendance updated. ${response.updated_count} record(s) refreshed.`
          : 'Attendance saved successfully!'
      );

      // After any successful save, always show Update
      btn.textContent = 'Update Attendance';
    } catch (err) {
      Toast.error(`Failed to save: ${AttendanceUtils.getErrorMessage(err)}`);
      // BUG #2 FIX: Restore original text (not hardcoded 'Save Attendance')
      btn.textContent = originalBtnText;
    } finally {
      btn.disabled = false;
    }
  },

  // BUG #14 FIX: Always apply correct semantic colors for all summary spans
  updateSummaryBar() {
    const rows = document.querySelectorAll('.student-row');
    let present = 0, absent = 0, unmarked = 0;

    rows.forEach((row) => {
      const id = row.dataset.id;
      const checked = row.querySelector(`input[name="status-${id}"]:checked`)?.value;
      if (checked === 'Present') present++;
      else if (checked === 'Absent') absent++;
      else unmarked++;
    });

    const summaryPresent = document.getElementById('summary-present');
    const summaryAbsent = document.getElementById('summary-absent');
    const summaryUnmarked = document.getElementById('summary-unmarked');

    if (summaryPresent) {
      summaryPresent.textContent = `Present: ${present}`;
      summaryPresent.style.color = '#065f46'; // Always emerald
    }
    if (summaryAbsent) {
      summaryAbsent.textContent = `Absent: ${absent}`;
      summaryAbsent.style.color = '#9f1239'; // Always rose
    }
    if (summaryUnmarked) {
      summaryUnmarked.textContent = `Unmarked: ${unmarked}`;
      summaryUnmarked.style.color = unmarked > 0 ? 'var(--warning)' : 'var(--gray-500)';
    }
  },

  // BUG #11 FIX: Preserve semantic colors when resetting, not all gray
  resetSummaryBar() {
    const summaryPresent = document.getElementById('summary-present');
    const summaryAbsent = document.getElementById('summary-absent');
    const summaryUnmarked = document.getElementById('summary-unmarked');

    if (summaryPresent) {
      summaryPresent.textContent = 'Present: 0';
      summaryPresent.style.color = '#065f46';
    }
    if (summaryAbsent) {
      summaryAbsent.textContent = 'Absent: 0';
      summaryAbsent.style.color = '#9f1239';
    }
    if (summaryUnmarked) {
      summaryUnmarked.textContent = 'Unmarked: 0';
      summaryUnmarked.style.color = 'var(--gray-500)';
    }
  },

  // ── Teacher CALENDAR View ──────────────────────
  renderTeacherCalendarView(content, subjects) {
    const { escapeHTML } = AttendanceUtils;
    this._calSelectedDate = null;

    const subjectOptions = subjects.length
      ? subjects
        .map(
          (s) =>
            `<option value="${parseInt(s.id, 10)}"
                ${parseInt(this.calSubjectId, 10) === parseInt(s.id, 10) ? 'selected' : ''}>
                ${escapeHTML(s.code)}: ${escapeHTML(s.name)}
              </option>`
        )
        .join('')
      : '<option disabled>No subjects assigned</option>';

    content.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-6 pb-20">

        <!-- View Toggle -->
        <div class="flex flex-col sm:flex-row items-start sm:items-center
                    justify-between gap-4 mb-2">
          <div>
            <h3 class="text-xl font-bold text-gray-900 tracking-tight">Attendance Calendar</h3>
            <p class="text-sm text-gray-500 mt-1">
              Click any past date to mark or update attendance
            </p>
          </div>
          ${this.buildViewToggle()}
        </div>

        <!-- Subject Picker -->
        <div class="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 mb-6">
          <div class="flex flex-col sm:flex-row gap-4 items-center">
            <div class="w-full sm:flex-1">
              <select
                id="cal-subject-select"
                class="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl
                       focus:border-gray-900 focus:ring-1 focus:ring-gray-900
                       transition-all text-sm outline-none"
                aria-label="Select Subject"
              >
                <option value="">-- Select Subject --</option>
                ${subjectOptions}
              </select>
            </div>
            <!-- BUG #4 FIX: Single unified class attribute, no duplicate class attrs -->
            <button
              id="btn-load-calendar"
              class="w-full sm:w-auto px-6 py-2.5 bg-gray-900 hover:bg-black text-white
                     font-medium rounded-xl shadow hover:-translate-y-0.5 transition-all outline-none"
            >
              Load Calendar
            </button>
          </div>
        </div>

        <!-- Calendar + Inline Mark Panel -->
        <div id="teacher-calendar-container"></div>

      </div>
    `;

    this.bindViewToggle();

    document.getElementById('btn-load-calendar').addEventListener('click', () => {
      const subjectId = document.getElementById('cal-subject-select').value;
      if (!subjectId) { Toast.error('Please select a subject.'); return; }
      this.calSubjectId = parseInt(subjectId, 10);
      this._calSelectedDate = null;
      this.loadTeacherCalendar();
    });

    if (this.calSubjectId) {
      document.getElementById('cal-subject-select').value = this.calSubjectId;
      this.loadTeacherCalendar();
    }
  },

  async loadTeacherCalendar() {
    const container = document.getElementById('teacher-calendar-container');
    if (!container) return;

    container.innerHTML = AttendanceUtils.renderLoadingBlock('Loading calendar...');

    try {
      const endpoint = ATTENDANCE_CONFIG.API_ENDPOINTS.SUBJECT_CALENDAR(this.calSubjectId);
      const data = await API.get(`${endpoint}?month=${this.calMonth}`);
      const dayMap = new Map();
      (data.days || []).forEach((d) => {
        const dateStr = typeof d.date === 'string' ? d.date.slice(0, 10) : d.date;
        dayMap.set(dateStr, d);
      });

      container.innerHTML = this.buildTeacherCalendarGrid(data, dayMap);
      this.bindTeacherCalendarEvents(dayMap, data);

      // BUG #12 FIX: Re-apply selected cell highlight after grid rebuild
      if (this._calSelectedDate) {
        const selectedCell = document.querySelector(
          `#teacher-cal-grid .cal-cell[data-date="${this._calSelectedDate}"]`
        );
        if (selectedCell && !selectedCell.classList.contains('cal-cell--future')) {
          selectedCell.classList.add(
            'cal-cell--selected', 'ring-2', 'ring-indigo-500',
            'ring-offset-1', 'ring-offset-white', 'shadow-md', 'scale-[1.02]'
          );
          selectedCell.style.setProperty('background-color', '#eef2ff', 'important');
          selectedCell.style.setProperty('border-color', '#c7d2fe', 'important');
        }
      }
    } catch (err) {
      container.innerHTML = AttendanceUtils.renderErrorBlock(
        `Failed to load calendar: ${AttendanceUtils.getErrorMessage(err)}`
      );
    }
  },

  buildTeacherCalendarGrid(data, dayMap) {
    const { escapeHTML, formatMonthYear } = AttendanceUtils;
    const today = AttendanceUtils.getTodayDate();
    const todayMonth = AttendanceUtils.getTodayMonth();
    const daysInMonth = AttendanceUtils.getDaysInMonth(this.calMonth);
    const firstDow = AttendanceUtils.getFirstDayOfWeek(this.calMonth);

    // BUG #6 FIX: Strict equality — only disable next button ON the current month
    const isCurrentMonth = this.calMonth === todayMonth;
    const totalStudents = data.total_students || 0;

    let monthPresent = 0, monthAbsent = 0, daysMarked = 0;
    dayMap.forEach((info) => {
      if ((info.marked_count || 0) > 0) daysMarked++;
      monthPresent += info.present_count || 0;
      monthAbsent += info.absent_count || 0;
    });

    let gridHTML = DAY_LABELS
      .map(
        (d) =>
          `<div class="text-center font-bold text-xs uppercase text-gray-400
                       tracking-wider py-2">${d}</div>`
      )
      .join('');

    for (let i = 0; i < firstDow; i++) {
      gridHTML += '<div class="cal-cell cal-cell--empty p-2 opacity-0"></div>';
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = AttendanceUtils.formatDateStr(this.calMonth, day);
      const isFuture = dateStr > today;
      const isToday = dateStr === today;
      const info = dayMap.get(dateStr);
      const isSelected = dateStr === this._calSelectedDate;

      let cellClass =
        'cal-cell relative p-3 flex flex-col items-center justify-center ' +
        'h-[72px] sm:h-[88px] rounded-2xl border border-transparent ' +
        'transition-all overflow-hidden';
      let tagHTML = '';

      if (isFuture) {
        cellClass += ' cal-cell--future text-gray-400 bg-gray-50/50 cursor-not-allowed';
      } else if (info && (info.marked_count || 0) > 0) {
        cellClass += ' cursor-pointer shadow-sm hover:shadow-md';
        const markedCount = info.marked_count || 0;
        if (markedCount >= totalStudents && totalStudents > 0) {
          cellClass += ' bg-emerald-50 border-emerald-100 text-emerald-900';
          tagHTML = `
            <span class="absolute bottom-1.5 font-bold text-[9px] sm:text-[10px]
                         text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded-lg
                         border border-emerald-200 whitespace-nowrap">
              ${info.present_count}&#x2713; ${info.absent_count}&#x2717;
            </span>`;
        } else {
          cellClass += ' bg-amber-50 border-amber-100 text-amber-900';
          tagHTML = `
            <span class="absolute bottom-1.5 font-bold text-[10px] sm:text-[11px]
                         text-amber-700 bg-amber-100/80 px-1.5 py-0.5 rounded-lg
                         border border-amber-200 whitespace-nowrap">
              ${markedCount}/${totalStudents}
            </span>`;
        }
      } else {
        cellClass +=
          ' cal-cell--not-marked bg-white hover:bg-gray-50 hover:border-gray-200 ' +
          'border-dashed border-gray-200 shadow-sm cursor-pointer';
      }

      if (isToday) {
        cellClass +=
          ' cal-cell--today ring-2 ring-blue-500 ring-offset-1 ' +
          'ring-offset-white font-extrabold';
      }
      if (isSelected) {
        cellClass +=
          ' cal-cell--selected ring-2 ring-indigo-500 ring-offset-1 ' +
          'ring-offset-white shadow-md scale-[1.02] bg-indigo-50 border-indigo-200';
      }

      gridHTML += `
        <div
          class="${cellClass}"
          data-date="${dateStr}"
          ${isFuture ? '' : 'role="button" tabindex="0"'}
        >
          <span class="text-sm font-semibold cal-day">${day}</span>
          ${tagHTML}
        </div>
      `;
    }

    return `
      <div class="bg-white rounded-3xl border border-gray-100 shadow-sm
                  p-5 sm:p-7 overflow-hidden mt-6">

        <!-- Month Navigation -->
        <div class="flex items-center justify-between mb-8">
          <button
            class="w-10 h-10 rounded-full bg-gray-50 border border-gray-200
                   hover:bg-gray-100 hover:border-gray-300 text-gray-600
                   flex items-center justify-center transition-all duration-200 shadow-sm"
            id="cal-prev-month"
            title="Previous month"
            aria-label="Go to previous month"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="2.5" aria-hidden="true">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>

          <div class="text-center">
            <div class="text-xl font-bold tracking-tight text-gray-900">
              ${formatMonthYear(this.calMonth)}
            </div>
            <div class="text-xs text-gray-500 font-medium mt-1 bg-gray-100/50
                        inline-block px-3 py-1 rounded-full border border-gray-100">
              ${escapeHTML(data.subject_name || '')}
              &middot;
              ${totalStudents} student${totalStudents !== 1 ? 's' : ''}
            </div>
          </div>

          <!-- BUG #6 FIX: Only disabled on current month (strict ===) -->
          <button
            class="w-10 h-10 rounded-full bg-gray-50 border border-gray-200
                   hover:bg-gray-100 hover:border-gray-300 text-gray-600
                   flex items-center justify-center transition-all duration-200 shadow-sm
                   disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
            id="cal-next-month"
            title="Next month"
            aria-label="Go to next month"
            ${isCurrentMonth ? 'disabled' : ''}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="2.5" aria-hidden="true">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </button>
        </div>

        <!-- Calendar Grid -->
        <div class="grid grid-cols-7 gap-1.5 sm:gap-2.5 mb-8"
             id="teacher-cal-grid">${gridHTML}</div>

        <!-- Monthly Summary -->
        <div class="flex flex-wrap items-center bg-gray-50 rounded-2xl p-4
                    mb-6 border border-gray-100">
          <div class="flex items-center gap-3 flex-1 min-w-[120px]
                      border-r border-gray-200 pr-4">
            <span class="bg-emerald-100 text-emerald-800 text-lg font-bold px-3 py-1
                         rounded-xl shadow-sm border border-emerald-200">
              ${monthPresent}
            </span>
            <span class="text-sm font-bold text-gray-700">Total Present</span>
          </div>
          <div class="flex items-center gap-3 flex-1 min-w-[120px]
                      border-r border-gray-200 px-4">
            <span class="bg-rose-100 text-rose-800 text-lg font-bold px-3 py-1
                         rounded-xl shadow-sm border border-rose-200">
              ${monthAbsent}
            </span>
            <span class="text-sm font-bold text-gray-700">Total Absent</span>
          </div>
          <div class="flex items-center gap-3 flex-1 pl-4 min-w-[120px]">
            <span class="bg-gray-100 text-gray-800 text-lg font-bold px-3 py-1
                         rounded-xl shadow-sm border border-gray-200">
              ${daysMarked}
            </span>
            <span class="text-sm font-bold text-gray-700">Days Marked</span>
          </div>
          <div class="w-full sm:w-auto mt-4 sm:mt-0 text-right sm:ml-auto
                      text-xs font-semibold px-3 text-blue-500">
            Click a date to mark attendance
          </div>
        </div>

        <!-- Legend -->
        <div class="flex flex-wrap justify-center items-center gap-6
                    text-sm text-gray-600 font-medium">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full bg-emerald-400 border border-emerald-500
                        shadow-sm opacity-90"></div>
            Fully marked
          </div>
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full bg-amber-300 border border-amber-400
                        shadow-sm opacity-90"></div>
            Partial
          </div>
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full bg-white border border-gray-300 shadow-sm"></div>
            Not marked
          </div>
        </div>
      </div>

      <!-- Inline Mark Panel -->
      <div id="cal-inline-mark-panel"></div>
    `;
  },

  bindTeacherCalendarEvents(dayMap, data) {
    document.getElementById('cal-prev-month')?.addEventListener('click', () => {
      this._calSelectedDate = null;
      this.calMonth = AttendanceUtils.prevMonth(this.calMonth);
      this.loadTeacherCalendar();
    });

    document.getElementById('cal-next-month')?.addEventListener('click', () => {
      const next = AttendanceUtils.nextMonth(this.calMonth);
      // BUG #6 FIX: Guard with isFutureMonth
      if (!AttendanceUtils.isFutureMonth(next)) {
        this._calSelectedDate = null;
        this.calMonth = next;
        this.loadTeacherCalendar();
      }
    });

    document.querySelectorAll('#teacher-cal-grid .cal-cell[data-date]').forEach((cell) => {
      if (
        cell.classList.contains('cal-cell--future') ||
        cell.classList.contains('cal-cell--empty')
      ) return;

      // BUG #10 FIX: Shared handler for both click and keyboard activation
      const handleActivation = () => {
        const date = cell.dataset.date;

        // Deselect all cells
        document.querySelectorAll('#teacher-cal-grid .cal-cell').forEach((c) => {
          c.classList.remove(
            'cal-cell--selected', 'ring-2', 'ring-indigo-500',
            'ring-offset-1', 'ring-offset-white', 'shadow-md', 'scale-[1.02]'
          );
          c.style.removeProperty('background-color');
          c.style.removeProperty('border-color');
        });

        // Toggle off if same date clicked again
        if (this._calSelectedDate === date) {
          this._calSelectedDate = null;
          const panel = document.getElementById('cal-inline-mark-panel');
          if (panel) panel.innerHTML = '';
          return;
        }

        this._calSelectedDate = date;

        cell.classList.add(
          'cal-cell--selected', 'ring-2', 'ring-indigo-500',
          'ring-offset-1', 'ring-offset-white', 'shadow-md', 'scale-[1.02]'
        );
        cell.style.setProperty('background-color', '#eef2ff', 'important');
        cell.style.setProperty('border-color', '#c7d2fe', 'important');

        this.openCalendarMarkPanel(date, data.total_students || 0);
      };

      cell.addEventListener('click', handleActivation);

      // BUG #10 FIX: Keyboard Enter/Space support for accessibility
      cell.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleActivation();
        }
      });
    });
  },

  async openCalendarMarkPanel(date, totalStudents) {
    // BUG #5 FIX: Symbol token to detect and discard stale async responses
    const callToken = Symbol(date);
    this._calPanelToken = callToken;

    const panel = document.getElementById('cal-inline-mark-panel');
    if (!panel) return;

    const pretty = new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });

    panel.innerHTML = `
      <div class="cal-mark-panel">
        <div class="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div>
            <div class="font-bold text-[15px] text-gray-900">${pretty}</div>
            <div class="text-xs text-gray-500 mt-0.5">Mark attendance below</div>
          </div>
          <div class="flex gap-2">
            <button
              class="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg
                     hover:bg-gray-100 text-gray-700 text-sm font-medium
                     transition-colors outline-none"
              id="cal-mark-all-present"
            >✓ All Present</button>
            <button
              class="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg
                     hover:bg-gray-100 text-gray-700 text-sm font-medium
                     transition-colors outline-none"
              id="cal-mark-all-absent"
            >✗ All Absent</button>
          </div>
        </div>

        <div id="cal-mark-students-list" class="min-h-[60px]">
          <div class="page-loader">
            <div class="loader"></div>
            <span>Loading students...</span>
          </div>
        </div>

        <div id="cal-mark-summary" class="flex gap-3 mt-3 text-xs text-gray-500"></div>

        <div class="flex justify-end gap-2.5 mt-4">
          <button
            class="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg
                   hover:bg-gray-100 text-gray-700 text-sm font-medium
                   transition-colors outline-none"
            id="cal-mark-cancel"
          >Cancel</button>
          <button
            class="px-5 py-2 bg-gray-900 hover:bg-black text-white font-medium
                   rounded-xl shadow transition-all"
            id="cal-mark-save"
          >Save Attendance</button>
        </div>
      </div>
    `;

    // Cancel
    document.getElementById('cal-mark-cancel').addEventListener('click', () => {
      this._calSelectedDate = null;
      this._calPanelToken = null;
      document.querySelectorAll('#teacher-cal-grid .cal-cell').forEach((c) => {
        c.classList.remove('cal-cell--selected');
        c.style.removeProperty('background-color');
        c.style.removeProperty('border-color');
      });
      panel.innerHTML = '';
    });

    try {
      const endpoint = ATTENDANCE_CONFIG.API_ENDPOINTS.SUBJECT_STUDENTS(this.calSubjectId);
      const response = await API.get(`${endpoint}?date=${date}`);

      // BUG #5 FIX: Discard stale response if newer panel was requested
      if (this._calPanelToken !== callToken) return;

      const students = Array.isArray(response?.students) ? response.students : [];
      const listEl = document.getElementById('cal-mark-students-list');
      if (!listEl) return;

      if (students.length === 0) {
        listEl.innerHTML =
          '<div class="text-center p-5 text-gray-400">No students enrolled</div>';
        return;
      }

      listEl.innerHTML = `
        <div class="flex flex-col gap-0.5 border border-gray-100 rounded-xl overflow-hidden">
          ${students
          .map((s) => {
            const sid = parseInt(s.id, 10);
            const isPresent = s.status === 'Present';
            const isAbsent = s.status === 'Absent';
            return `
                <div
                  class="cal-student-row flex items-center justify-between
                         px-3.5 py-2.5 bg-white border-b border-gray-50"
                  data-sid="${sid}"
                >
                  <div class="font-medium text-sm text-gray-900">
                    ${AttendanceUtils.escapeHTML(s.name)}
                  </div>
                  <div class="flex gap-1.5">
                    <label class="flex items-center gap-1.5 cursor-pointer px-2.5 py-1
                                  rounded-md border transition-all
                                  ${isPresent
                ? 'border-emerald-300 bg-emerald-50'
                : 'border-gray-200 bg-white'}">
                      <input
                        type="radio"
                        name="cs-${sid}"
                        value="Present"
                        class="cal-radio-present accent-emerald-500"
                        ${isPresent ? 'checked' : ''}
                      />
                      <span class="text-xs font-semibold
                                   ${isPresent ? 'text-emerald-800' : 'text-gray-500'}">
                        Present
                      </span>
                    </label>
                    <label class="flex items-center gap-1.5 cursor-pointer px-2.5 py-1
                                  rounded-md border transition-all
                                  ${isAbsent
                ? 'border-red-300 bg-red-50'
                : 'border-gray-200 bg-white'}">
                      <input
                        type="radio"
                        name="cs-${sid}"
                        value="Absent"
                        class="cal-radio-absent accent-red-500"
                        ${isAbsent ? 'checked' : ''}
                      />
                      <span class="text-xs font-semibold
                                   ${isAbsent ? 'text-red-800' : 'text-gray-500'}">
                        Absent
                      </span>
                    </label>
                  </div>
                </div>
              `;
          })
          .join('')}
        </div>
      `;

      const updatePanelSummary = () => {
        const rows = panel.querySelectorAll('.cal-student-row');
        let p = 0, a = 0, u = 0;

        rows.forEach((row) => {
          const sid = row.dataset.sid;
          const checked = row.querySelector(`input[name="cs-${sid}"]:checked`)?.value;
          if (checked === 'Present') p++;
          else if (checked === 'Absent') a++;
          else u++;

          // Update label highlight dynamically
          const labels = row.querySelectorAll('label');
          const radios = row.querySelectorAll('input[type=radio]');
          radios.forEach((r, i) => {
            const lbl = labels[i];
            if (!lbl) return;
            const span = lbl.querySelector('span');
            if (r.checked && r.value === 'Present') {
              lbl.style.borderColor = '#6ee7b7';
              lbl.style.background = '#ecfdf5';
              if (span) span.style.color = '#065f46';
            } else if (r.checked && r.value === 'Absent') {
              lbl.style.borderColor = '#fca5a5';
              lbl.style.background = '#fef2f2';
              if (span) span.style.color = '#991b1b';
            } else {
              lbl.style.borderColor = '';
              lbl.style.background = '';
              if (span) span.style.color = '';
            }
          });
        });

        const summaryEl = document.getElementById('cal-mark-summary');
        if (summaryEl) {
          summaryEl.innerHTML = `
            <span class="flex items-center gap-1">
              <span class="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                ${p}
              </span> Present
            </span>
            <span class="flex items-center gap-1">
              <span class="bg-red-100 text-red-800 font-bold px-2 py-0.5 rounded">
                ${a}
              </span> Absent
            </span>
            ${u > 0
              ? `<span class="flex items-center gap-1">
                  <span class="bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded">
                    ${u}
                  </span> Not Marked
                </span>`
              : ''}
          `;
        }
      };

      panel.querySelectorAll('input[type=radio]').forEach((r) =>
        r.addEventListener('change', updatePanelSummary)
      );
      updatePanelSummary();

      document.getElementById('cal-mark-all-present').addEventListener('click', () => {
        panel.querySelectorAll('.cal-radio-present').forEach((r) => (r.checked = true));
        updatePanelSummary();
      });

      document.getElementById('cal-mark-all-absent').addEventListener('click', () => {
        panel.querySelectorAll('.cal-radio-absent').forEach((r) => (r.checked = true));
        updatePanelSummary();
      });

      document.getElementById('cal-mark-save').addEventListener('click', async () => {
        const rows2 = panel.querySelectorAll('.cal-student-row');
        const studentsData = Array.from(rows2).map((row) => {
          const sid = parseInt(row.dataset.sid, 10);
          const status = row.querySelector(`input[name="cs-${sid}"]:checked`)?.value;
          return { student_id: sid, status };
        });

        const unmarked = studentsData.filter((s) => !s.status);
        if (unmarked.length > 0) {
          Toast.error(`${unmarked.length} student(s) not marked`);
          return;
        }

        const saveBtn = document.getElementById('cal-mark-save');
        if (!saveBtn) return;
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';

        try {
          await API.post(ATTENDANCE_CONFIG.API_ENDPOINTS.MARK, {
            subject_id: this.calSubjectId,
            date,
            students: studentsData,
          });

          Toast.success('Attendance saved!');

          // BUG #5 FIX: Reload calendar first (preserves _calSelectedDate for cell highlight)
          await this.loadTeacherCalendar();
          // Then re-open panel with fresh data — DOM is stable after await
          await this.openCalendarMarkPanel(date, totalStudents);
        } catch (err) {
          Toast.error(`Failed: ${AttendanceUtils.getErrorMessage(err)}`);
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Attendance';
          }
        }
      });
    } catch (err) {
      // BUG #5 FIX: Don't render into stale panel
      if (this._calPanelToken !== callToken) return;
      const listEl = document.getElementById('cal-mark-students-list');
      if (listEl) {
        listEl.innerHTML = `
          <div class="text-red-600 text-center p-4">
            ${AttendanceUtils.escapeHTML(AttendanceUtils.getErrorMessage(err))}
          </div>
        `;
      }
    }
  },

  // ═════════════════════════════════════════════
  // STUDENT VIEW
  // ═════════════════════════════════════════════
  async renderStudentView(content, studentId) {
    if (this.viewMode === 'calendar') {
      await this.renderStudentCalendarView(content, studentId);
    } else {
      await this.renderStudentNormalView(content, studentId);
    }
  },

  // ── Student NORMAL View ──────────────────────
  async renderStudentNormalView(content, studentId) {
    let data;

    try {
      data = await API.get(ATTENDANCE_CONFIG.API_ENDPOINTS.STUDENT(studentId));
    } catch (err) {
      content.innerHTML = AttendanceUtils.renderErrorBlock(
        `Failed to load attendance: ${AttendanceUtils.getErrorMessage(err)}`
      );
      return;
    }

    const overallPct = AttendanceUtils.clamp(parseFloat(data.overall_percentage) || 0);
    const subjects = Array.isArray(data.subject_wise) ? data.subject_wise : [];
    const { MIN_ATTENDANCE_PCT } = ATTENDANCE_CONFIG;

    content.innerHTML = `
      <div class="max-w-3xl mx-auto">

        <!-- View Toggle -->
        <div class="flex flex-col sm:flex-row items-start sm:items-center
                    justify-between gap-4 mb-2">
          <div>
            <h3 class="text-xl font-bold text-gray-900 tracking-tight">My Attendance</h3>
            <p class="text-sm text-gray-500 mt-1">Summary and subject-wise breakdown</p>
          </div>
          ${this.buildViewToggle()}
        </div>

        <!-- Alerts -->
        ${this.buildStudentAlerts(overallPct, subjects)}

        <!-- Overall + Stats Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          ${this.buildOverallCard(overallPct)}
          ${this.buildStatsCard(subjects)}
        </div>

        <!-- Subject Breakdown -->
        <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
          <h3 class="text-base font-semibold text-gray-800 mb-4">
            Subject-wise Breakdown
          </h3>
          ${this.buildSubjectTable(subjects)}
        </div>

        <!-- Attendance Tip -->
        ${overallPct < MIN_ATTENDANCE_PCT ? this.buildAttendanceTip(overallPct, subjects) : ''}

      </div>
    `;

    this.bindViewToggle();
  },

  // ── Student CALENDAR View ──────────────────────
  async renderStudentCalendarView(content, studentId) {
    let summaryData;
    try {
      summaryData = await API.get(ATTENDANCE_CONFIG.API_ENDPOINTS.STUDENT(studentId));
    } catch (err) {
      content.innerHTML = AttendanceUtils.renderErrorBlock(
        `Failed to load attendance: ${AttendanceUtils.getErrorMessage(err)}`
      );
      return;
    }

    const subjects = Array.isArray(summaryData.subject_wise) ? summaryData.subject_wise : [];

    // BUG #9 FIX: parseInt to avoid string vs number comparison mismatches
    if (!this.calSubjectId && subjects.length > 0) {
      this.calSubjectId = parseInt(subjects[0].subject_id, 10);
    }

    content.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-6 pb-20">

        <!-- View Toggle -->
        <div class="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <h3 class="text-xl font-bold text-gray-900 tracking-tight">
              My Attendance Calendar
            </h3>
            <p class="text-sm text-gray-500 mt-1">Subject-wise monthly attendance view</p>
          </div>
          ${this.buildViewToggle()}
        </div>

        ${subjects.length > 0
        ? `<div class="subject-pills" id="student-subject-pills">
              ${subjects
          .map((s) => {
            const pct = parseFloat(s.attendance_percentage) || 0;
            const color =
              pct >= 75 ? '#065f46' : pct >= 65 ? '#92400e' : '#991b1b';
            const bg =
              pct >= 75 ? '#dcfce7' : pct >= 65 ? '#fef3c7' : '#fee2e2';
            // BUG #9 FIX: parseInt for consistent comparison
            const isActive =
              parseInt(this.calSubjectId, 10) === parseInt(s.subject_id, 10);
            return `
                    <button
                      class="subject-pill ${isActive ? 'active' : ''}"
                      data-subject-id="${parseInt(s.subject_id, 10)}"
                    >
                      ${AttendanceUtils.escapeHTML(s.subject_code || s.subject_name)}
                      <span
                        class="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold"
                        style="background:${bg};color:${color}"
                      >${pct}%</span>
                    </button>
                  `;
          })
          .join('')}
            </div>`
        : `<div class="bg-white border border-gray-100 rounded-2xl p-12
                         text-center shadow-sm mb-4">
              <p class="text-gray-500">No subjects enrolled yet.</p>
            </div>`}

        <div id="student-calendar-container"></div>

      </div>
    `;

    this.bindViewToggle();

    document.querySelectorAll('#student-subject-pills .subject-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        // BUG #9 FIX: Always parse as integer
        this.calSubjectId = parseInt(pill.dataset.subjectId, 10);
        document
          .querySelectorAll('#student-subject-pills .subject-pill')
          .forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        this.loadStudentCalendar(studentId);
      });
    });

    if (this.calSubjectId && subjects.length > 0) {
      this.loadStudentCalendar(studentId);
    }
  },

  async loadStudentCalendar(studentId) {
    const container = document.getElementById('student-calendar-container');
    if (!container) return;

    container.innerHTML = AttendanceUtils.renderLoadingBlock('Loading calendar...');

    try {
      const endpoint = ATTENDANCE_CONFIG.API_ENDPOINTS.STUDENT_CALENDAR(studentId);
      const data = await API.get(
        `${endpoint}?subject_id=${this.calSubjectId}&month=${this.calMonth}`
      );
      const dayMap = new Map();
      (data.days || []).forEach((d) => {
        const dateStr = typeof d.date === 'string' ? d.date.slice(0, 10) : d.date;
        dayMap.set(dateStr, d.status);
      });
      container.innerHTML = this.buildStudentCalendarGrid(data, dayMap, studentId);
      this.bindStudentCalendarEvents(studentId);
    } catch (err) {
      container.innerHTML = AttendanceUtils.renderErrorBlock(
        `Failed to load calendar: ${AttendanceUtils.getErrorMessage(err)}`
      );
    }
  },

  buildStudentCalendarGrid(data, dayMap, studentId) {
    const { escapeHTML, formatMonthYear } = AttendanceUtils;
    const today = AttendanceUtils.getTodayDate();
    const todayMonth = AttendanceUtils.getTodayMonth();
    const daysInMonth = AttendanceUtils.getDaysInMonth(this.calMonth);
    const firstDow = AttendanceUtils.getFirstDayOfWeek(this.calMonth);

    // BUG #6 FIX: Strict equality for current month
    const isCurrentMonth = this.calMonth === todayMonth;

    let presentCount = 0, absentCount = 0;
    dayMap.forEach((status) => {
      if (status === 'Present') presentCount++;
      else if (status === 'Absent') absentCount++;
    });
    const totalMarked = presentCount + absentCount;
    const pct = totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : null;
    const pctColor =
      pct === null
        ? 'var(--gray-400)'
        : pct >= 75
          ? '#065f46'
          : pct >= 65
            ? '#92400e'
            : '#991b1b';

    let gridHTML = DAY_LABELS
      .map(
        (d) =>
          `<div class="text-center font-bold text-xs uppercase text-gray-400
                       tracking-wider py-2">${d}</div>`
      )
      .join('');

    for (let i = 0; i < firstDow; i++) {
      gridHTML += '<div class="p-2 opacity-0"></div>';
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = AttendanceUtils.formatDateStr(this.calMonth, day);
      const isFuture = dateStr > today;
      const isToday = dateStr === today;
      const status = dayMap.get(dateStr);

      let cellClass =
        'relative p-3 flex flex-col items-center justify-center ' +
        'h-[72px] sm:h-[88px] rounded-2xl border border-transparent ' +
        'transition-all overflow-hidden';
      let tagHTML = '';

      if (isFuture) {
        cellClass += ' text-gray-400 bg-gray-50/50';
      } else if (status === 'Present') {
        cellClass +=
          ' bg-emerald-50 border-emerald-100 text-emerald-900 shadow-sm hover:shadow-md';
        tagHTML = `
          <span class="absolute bottom-1.5 right-1.5 font-bold text-[10px] sm:text-xs
                       text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded-lg
                       border border-emerald-200">P</span>`;
      } else if (status === 'Absent') {
        cellClass +=
          ' bg-rose-50 border-rose-100 text-rose-900 shadow-sm hover:shadow-md';
        tagHTML = `
          <span class="absolute bottom-1.5 right-1.5 font-bold text-[10px] sm:text-xs
                       text-rose-700 bg-rose-100/80 px-1.5 py-0.5 rounded-lg
                       border border-rose-200">A</span>`;
      } else {
        cellClass +=
          ' bg-gray-50 text-gray-500 hover:bg-gray-100 hover:border-gray-200 ' +
          'border-dashed border-gray-200';
      }

      if (isToday) {
        cellClass +=
          ' ring-2 ring-blue-500 ring-offset-1 ring-offset-white font-extrabold';
      }

      gridHTML += `
        <div class="${cellClass}">
          <span class="text-sm font-semibold">${day}</span>
          ${tagHTML}
        </div>
      `;
    }

    return `
      <div class="bg-white rounded-3xl border border-gray-100 shadow-sm
                  p-5 sm:p-7 overflow-hidden mt-6">

        <!-- Month Navigation -->
        <div class="flex items-center justify-between mb-8">
          <button
            class="w-10 h-10 rounded-full bg-gray-50 border border-gray-200
                   hover:bg-gray-100 hover:border-gray-300 text-gray-600
                   flex items-center justify-center transition-all duration-200 shadow-sm"
            id="scal-prev-month"
            aria-label="Previous month"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="2.5" aria-hidden="true">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>

          <div class="text-center">
            <div class="text-xl font-bold tracking-tight text-gray-900">
              ${formatMonthYear(this.calMonth)}
            </div>
            <div class="text-xs text-gray-500 font-medium mt-1 bg-gray-100/50
                        inline-block px-3 py-1 rounded-full border border-gray-100">
              ${escapeHTML(data.subject_name || '')}
              &middot;
              ${escapeHTML(data.subject_code || '')}
            </div>
          </div>

          <!-- BUG #6 FIX: Strict current month check -->
          <button
            class="w-10 h-10 rounded-full bg-gray-50 border border-gray-200
                   hover:bg-gray-100 hover:border-gray-300 text-gray-600
                   flex items-center justify-center transition-all duration-200 shadow-sm
                   disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
            id="scal-next-month"
            aria-label="Next month"
            ${isCurrentMonth ? 'disabled' : ''}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="2.5" aria-hidden="true">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </button>
        </div>

        <!-- Calendar Grid -->
        <div class="grid grid-cols-7 gap-1.5 sm:gap-2.5 mb-8">${gridHTML}</div>

        <!-- Monthly Stats -->
        <div class="flex flex-wrap items-center bg-gray-50 rounded-2xl p-4
                    mb-6 border border-gray-100">
          <div class="flex items-center gap-3 flex-1 min-w-[120px]
                      border-r border-gray-200 pr-4">
            <span class="bg-emerald-100 text-emerald-800 text-lg font-bold px-3 py-1
                         rounded-xl shadow-sm border border-emerald-200">
              ${presentCount}
            </span>
            <span class="text-sm font-bold text-gray-700">Present</span>
          </div>
          <div class="flex items-center gap-3 flex-1 pl-4 min-w-[120px]">
            <span class="bg-rose-100 text-rose-800 text-lg font-bold px-3 py-1
                         rounded-xl shadow-sm border border-rose-200">
              ${absentCount}
            </span>
            <span class="text-sm font-bold text-gray-700">Absent</span>
          </div>
          <div class="w-full sm:w-auto mt-4 sm:mt-0 text-right sm:ml-auto
                      text-base font-extrabold px-3" style="color:${pctColor}">
            ${pct !== null
        ? `${pct}% this month`
        : '<span class="text-gray-400 font-medium text-sm">No records</span>'}
          </div>
        </div>

        <!-- Legend -->
        <div class="flex flex-wrap justify-center items-center gap-6
                    text-sm text-gray-600 font-medium">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full bg-emerald-400 border border-emerald-500
                        shadow-sm opacity-90"></div>
            Present
          </div>
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full bg-rose-400 border border-rose-500
                        shadow-sm opacity-90"></div>
            Absent
          </div>
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full bg-gray-200 border border-gray-300 shadow-sm"></div>
            No record
          </div>
        </div>
      </div>
    `;
  },

  bindStudentCalendarEvents(studentId) {
    document.getElementById('scal-prev-month')?.addEventListener('click', () => {
      this.calMonth = AttendanceUtils.prevMonth(this.calMonth);
      this.loadStudentCalendar(studentId);
    });

    document.getElementById('scal-next-month')?.addEventListener('click', () => {
      const next = AttendanceUtils.nextMonth(this.calMonth);
      // BUG #6 FIX: Guard against navigating into future month
      if (!AttendanceUtils.isFutureMonth(next)) {
        this.calMonth = next;
        this.loadStudentCalendar(studentId);
      }
    });
  },

  // ─────────────────────────────────────────────
  // Student Helpers
  // ─────────────────────────────────────────────

  // BUG #7 FIX: Removed overallPct > 0 guard — 0% attendance now shows warning
  buildStudentAlerts(overallPct, subjects) {
    const { MIN_ATTENDANCE_PCT } = ATTENDANCE_CONFIG;
    let alerts = '';

    if (overallPct < MIN_ATTENDANCE_PCT) {
      alerts += `
        <div class="mb-5 text-sm font-semibold px-4 py-3.5 bg-red-50 border border-red-200
                    rounded-xl text-red-800" role="alert">
          ⚠ Your overall attendance (${overallPct}%) is below the required
          ${MIN_ATTENDANCE_PCT}% minimum.
        </div>
      `;
    }

    subjects.forEach((s) => {
      const pct = parseFloat(s.attendance_percentage);
      if (pct < MIN_ATTENDANCE_PCT) {
        alerts += `
          <div class="mb-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl
                      text-sm text-amber-800" role="alert">
            Low attendance in
            <strong>${AttendanceUtils.escapeHTML(s.subject_name)}</strong>:
            ${AttendanceUtils.escapeHTML(String(s.attendance_percentage))}%
          </div>
        `;
      }
    });

    return alerts;
  },

  buildOverallCard(overallPct) {
    const colorVar = AttendanceUtils.getAttendanceColorVar(overallPct);
    const progressClass = AttendanceUtils.getProgressClass(overallPct);
    const clampedPct = AttendanceUtils.clamp(overallPct);

    return `
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div class="text-xs text-gray-500 uppercase font-bold tracking-wider mb-2">
          Overall Attendance
        </div>
        <div class="text-4xl font-extrabold leading-none" style="color:${colorVar}">
          ${overallPct}%
        </div>
        <div class="text-xs text-gray-400 mt-1">
          ${overallPct >= ATTENDANCE_CONFIG.MIN_ATTENDANCE_PCT
        ? '✓ Meeting minimum requirement'
        : '✗ Below minimum requirement'}
        </div>
        <div class="progress-bar mt-3 h-2">
          <div
            class="progress-fill ${progressClass} transition-all duration-500"
            style="width:${clampedPct}%"
            role="progressbar"
            aria-valuenow="${overallPct}"
            aria-valuemin="0"
            aria-valuemax="100"
          ></div>
        </div>
      </div>
    `;
  },

  buildStatsCard(subjects) {
    const { MIN_ATTENDANCE_PCT } = ATTENDANCE_CONFIG;
    const totalSubjects = subjects.length;
    const goodSubjects = subjects.filter(
      (s) => parseFloat(s.attendance_percentage) >= MIN_ATTENDANCE_PCT
    ).length;
    const atRiskSubjects = totalSubjects - goodSubjects;
    const totalClasses = subjects.reduce(
      (sum, s) => sum + (parseInt(s.total_classes, 10) || 0), 0
    );
    const totalPresent = subjects.reduce(
      (sum, s) => sum + (parseInt(s.present_classes, 10) || 0), 0
    );

    return `
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-6
                  flex flex-col gap-3.5">
        <div class="text-xs text-gray-500 uppercase font-bold tracking-wider">
          Quick Stats
        </div>
        ${this.buildStatRow('Total Subjects', totalSubjects)}
        ${this.buildStatRow('On Track', goodSubjects, 'var(--mint)')}
        ${this.buildStatRow(
      'At Risk',
      atRiskSubjects,
      atRiskSubjects > 0 ? 'var(--error)' : 'var(--gray-400)'
    )}
        ${this.buildStatRow('Classes Attended', `${totalPresent} / ${totalClasses}`)}
      </div>
    `;
  },

  buildStatRow(label, value, color = 'var(--gray-900)') {
    return `
      <div class="flex justify-between items-center text-sm">
        <span class="text-gray-500">${AttendanceUtils.escapeHTML(String(label))}</span>
        <span class="font-bold" style="color:${color}">
          ${AttendanceUtils.escapeHTML(String(value))}
        </span>
      </div>
    `;
  },

  buildSubjectTable(subjects) {
    const { escapeHTML } = AttendanceUtils;

    if (subjects.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <p>No subject enrollments found.</p>
        </div>
      `;
    }

    const rows = subjects
      .map((s) => {
        const pct = parseFloat(s.attendance_percentage) || 0;
        const colorVar = AttendanceUtils.getAttendanceColorVar(pct);
        const clampedPct = AttendanceUtils.clamp(pct);
        const progressClass = AttendanceUtils.getProgressClass(pct);

        return `
          <tr class="border-b border-gray-100">
            <td class="py-3.5 px-3">
              <div class="font-semibold text-sm text-gray-900">
                ${escapeHTML(s.subject_name)}
              </div>
              <div class="text-xs text-gray-400 mt-0.5">
                ${escapeHTML(s.subject_code || `ID: ${s.subject_id}`)}
              </div>
            </td>
            <td class="py-3.5 px-3 text-center text-sm">
              ${escapeHTML(String(s.total_classes))}
            </td>
            <td class="py-3.5 px-3 text-center text-sm">
              ${escapeHTML(String(s.present_classes))}
            </td>
            <td class="py-3.5 px-3 min-w-[120px]">
              <div class="font-bold mb-1" style="color:${colorVar}">
                ${escapeHTML(String(s.attendance_percentage))}%
              </div>
              <div class="progress-bar h-1">
                <div class="progress-fill ${progressClass}"
                     style="width:${clampedPct}%"></div>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse"
               aria-label="Subject attendance breakdown">
          <thead>
            <tr class="bg-gray-50/80">
              <th class="py-3 px-3 text-xs uppercase text-gray-500 font-bold tracking-wider">
                Subject
              </th>
              <th class="py-3 px-3 text-xs uppercase text-gray-500 font-bold
                         tracking-wider text-center">
                Classes Held
              </th>
              <th class="py-3 px-3 text-xs uppercase text-gray-500 font-bold
                         tracking-wider text-center">
                Attended
              </th>
              <th class="py-3 px-3 text-xs uppercase text-gray-500 font-bold tracking-wider">
                Percentage
              </th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  },

  // BUG #8 FIX: Math.max(0, ...) prevents negative/NaN class count in recovery tip
  buildAttendanceTip(overallPct, subjects) {
    const { MIN_ATTENDANCE_PCT } = ATTENDANCE_CONFIG;

    const tips = subjects
      .filter((s) => parseFloat(s.attendance_percentage) < MIN_ATTENDANCE_PCT)
      .map((s) => {
        const total = parseInt(s.total_classes, 10) || 0;
        const present = parseInt(s.present_classes, 10) || 0;
        const minPct = MIN_ATTENDANCE_PCT / 100;

        // BUG #8 FIX: Clamp to 0 — raw formula can be negative due to rounding edge cases
        const rawNeeded = (minPct * total - present) / (1 - minPct);
        const needed = Math.max(0, Math.ceil(rawNeeded));

        if (needed <= 0) return '';

        return `
          <li>
            <strong>${AttendanceUtils.escapeHTML(s.subject_name)}</strong>:
            attend <strong>${needed}</strong> more consecutive
            class${needed > 1 ? 'es' : ''} to reach ${MIN_ATTENDANCE_PCT}%
          </li>
        `;
      })
      .filter(Boolean)
      .join('');

    if (!tips) return '';

    return `
      <div class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5
                  border-l-4 border-l-amber-400">
        <h4 class="text-sm font-bold mb-2.5 text-amber-600">
          💡 Attendance Recovery Plan
        </h4>
        <ul class="m-0 pl-5 text-sm text-gray-600 leading-relaxed">
          ${tips}
        </ul>
      </div>
    `;
  },
};
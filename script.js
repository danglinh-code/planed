/* ==========================================================================
   My Little Planner — Full Vanilla JavaScript Application
   100% Client-Side · LocalStorage · Smart Planner · Pomodoro · Sync
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'my_little_planner_v1';
  const WEEKDAY_NAMES = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const MON_FIRST_ORDER = [1, 2, 3, 4, 5, 6, 0];

  const VIEW_TITLES = {
    dashboard: 'Tổng quan',
    calendar: 'Lịch trình',
    timetable: 'Thời khóa biểu',
    tasks: 'Công việc',
    'smart-planner': 'Gợi ý sắp xếp lịch',
    goals: 'Mục tiêu',
    focus: 'Chế độ tập trung',
    habits: 'Thói quen',
    review: 'Tổng kết'
  };

  /* ==================== DATE & TIME HELPERS (LOCAL TIMEZONE SAFE) ==================== */
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDate(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseDate(str) {
    if (!str) return null;
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function todayStr() {
    return formatDate(new Date());
  }

  function addDaysStr(dateStr, delta) {
    const d = parseDate(dateStr);
    d.setDate(d.getDate() + delta);
    return formatDate(d);
  }

  function getMondayOfWeek(dateStr) {
    const d = parseDate(dateStr);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return formatDate(d);
  }

  function formatDateVN(dateStr, includeWeekday = false) {
    const d = parseDate(dateStr);
    if (!d) return '';
    const base = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
    return includeWeekday ? `${WEEKDAY_NAMES[d.getDay()]}, ${base}` : base;
  }

  function formatDateShortVN(dateStr) {
    const d = parseDate(dateStr);
    if (!d) return '';
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
  }

  function timeToMin(t) {
    if (!t || !t.includes(':')) return null;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  }

  function minToTime(mins) {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
    return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
  }

  function formatDurationVN(mins) {
    const m = Math.max(0, Math.round(mins));
    if (m < 60) return `${m} phút`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h} giờ` : `${h}g ${rem}p`;
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hexToSoftBg(hex) {
    if (!hex || !hex.startsWith('#') || hex.length !== 7) return 'var(--bg-subtle)';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return `rgba(${r}, ${g}, ${b}, ${isDark ? 0.18 : 0.28})`;
  }

  /* ==================== DEFAULT CATEGORIES & SAMPLE DATA ==================== */
  function createDefaultCategories() {
    return [
      { id: 'cat_uni', name: 'Đại học', color: '#8EC5F5', icon: '🎓', isStudy: true },
      { id: 'cat_eng', name: 'Tiếng Anh', color: '#B7A6F6', icon: '📘', isStudy: true },
      { id: 'cat_art', name: 'Học vẽ', color: '#F4A6C4', icon: '🎨', isStudy: true },
      { id: 'cat_skill', name: 'Kỹ năng khác', color: '#8ADBC0', icon: '💻', isStudy: true },
      { id: 'cat_personal', name: 'Cá nhân', color: '#E9C5A0', icon: '🏡', isStudy: false },
      { id: 'cat_fun', name: 'Giải trí', color: '#F2DC84', icon: '🎬', isStudy: false },
      { id: 'cat_rest', name: 'Nghỉ ngơi', color: '#B7DFD1', icon: '☁️', isStudy: false }
    ];
  }

  function createEmptyState() {
    return {
      version: 2,
      settings: {
        theme: 'light',
        userName: 'Bạn',
        timeBuffer: 15,
        dayStart: '07:00',
        dayEnd: '23:30',
        protectMeals: true,
        notificationsEnabled: false,
        soundEnabled: true,
        onboardingDone: false,
        overloadHoursThreshold: 7.5
      },
      categories: createDefaultCategories(),
      timetable: [],
      tasks: [],
      freeBlocks: [],
      goals: [],
      habits: [],
      energyByDate: {},
      focusSessions: []
    };
  }

  function createSampleState() {
    const today = todayStr();
    const yesterday = addDaysStr(today, -1);
    const tomorrow = addDaysStr(today, 1);
    const in2Days = addDaysStr(today, 2);
    const in3Days = addDaysStr(today, 3);
    const monday = getMondayOfWeek(today);
    const saturday = addDaysStr(monday, 5);
    const semStart = addDaysStr(today, -30);
    const semEnd = addDaysStr(today, 120);

    const state = createEmptyState();
    state.energyByDate[today] = 'normal';

    // Fixed University Timetable
    state.timetable = [
      {
        id: 'tt_1',
        name: 'Cấu trúc dữ liệu và giải thuật',
        dayOfWeek: 1,
        startTime: '07:00',
        endTime: '09:30',
        room: 'Phòng C302',
        startDate: semStart,
        endDate: semEnd,
        weekly: true,
        color: '#CBE6FA'
      },
      {
        id: 'tt_2',
        name: 'Cơ sở dữ liệu',
        dayOfWeek: 2,
        startTime: '13:00',
        endTime: '15:00',
        room: 'Phòng B205',
        startDate: semStart,
        endDate: semEnd,
        weekly: true,
        color: '#DDD4F8'
      },
      {
        id: 'tt_3',
        name: 'Lập trình hướng đối tượng',
        dayOfWeek: 3,
        startTime: '07:00',
        endTime: '09:30',
        room: 'Phòng Lab A104',
        startDate: semStart,
        endDate: semEnd,
        weekly: true,
        color: '#C8EFE0'
      },
      {
        id: 'tt_4',
        name: 'Tiếng Anh chuyên ngành',
        dayOfWeek: 4,
        startTime: '09:30',
        endTime: '11:30',
        room: 'Phòng D101',
        startDate: semStart,
        endDate: semEnd,
        weekly: true,
        color: '#F7C6D9'
      }
    ];

    // Protected Busy / Meal Blocks (Lunch + Evening busy 18:00-20:00; open free time after 21:00!)
    state.freeBlocks = [
      {
        id: 'fb_lunch',
        label: 'Ăn trưa & nghỉ ngơi',
        startTime: '11:45',
        endTime: '13:00',
        repeat: 'daily',
        date: today
      },
      {
        id: 'fb_dinner',
        label: 'Khung giờ bận buổi tối (không xếp lịch)',
        startTime: '18:00',
        endTime: '20:00',
        repeat: 'daily',
        date: today
      }
    ];

    // Tasks (Scheduled today, recurring daily, unscheduled for Smart Planner, weekend fun, 1 missed yesterday)
    state.tasks = [
      {
        id: 't_1',
        title: 'Tự học CTDL&GT: Ôn cây nhị phân & làm 3 bài tập',
        description: 'Xem lại slide bài giảng và code thử phép duyệt cây trước buổi học tuần sau.',
        categoryId: 'cat_uni',
        date: today,
        deadline: in2Days,
        startTime: '09:45',
        duration: 60,
        priority: 'high',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      },
      {
        id: 't_2',
        title: 'Học tiếng Anh 30 phút (Từ vựng + Nghe VSTEP)',
        description: 'Ôn 20 từ mới chủ đề Education và nghe 1 đoạn ngắn Part 1.',
        categoryId: 'cat_eng',
        date: addDaysStr(today, -3),
        deadline: '',
        startTime: '15:30',
        duration: 30,
        priority: 'high',
        status: 'todo',
        repeat: 'daily',
        customDays: [],
        reminder: 10,
        completedDates: { [addDaysStr(today, -2)]: true, [yesterday]: true },
        skippedDates: {}
      },
      {
        id: 't_3',
        title: 'Luyện vẽ 60 phút: Ký họa & phối màu pastel',
        description: 'Vẽ phác thảo chậu cây nhỏ trên bàn học, tập tô màu nhẹ nhàng.',
        categoryId: 'cat_art',
        date: today,
        deadline: '',
        startTime: '16:30',
        duration: 60,
        priority: 'medium',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      },
      {
        id: 't_4',
        title: 'Thực hành lập trình mini web app',
        description: 'Luyện tập CSS Grid và viết hàm lọc dữ liệu JavaScript (khung giờ rảnh sau 21h).',
        categoryId: 'cat_skill',
        date: today,
        deadline: in3Days,
        startTime: '21:00',
        duration: 60,
        priority: 'high',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      },
      {
        id: 't_5',
        title: 'Đọc sách 20 phút trước khi ngủ',
        description: 'Đọc vài trang sách yêu thích để thư giãn mắt và tâm trí.',
        categoryId: 'cat_personal',
        date: addDaysStr(today, -3),
        deadline: '',
        startTime: '22:20',
        duration: 20,
        priority: 'low',
        status: 'todo',
        repeat: 'daily',
        customDays: [],
        reminder: 0,
        completedDates: { [yesterday]: true },
        skippedDates: {}
      },
      {
        id: 't_6',
        title: 'Đi chơi cà phê & xem phim cuối tuần',
        description: 'Hẹn bạn thân đi uống trà sữa và xem phim thư giãn sau tuần học.',
        categoryId: 'cat_fun',
        date: saturday >= today ? saturday : addDaysStr(today, 2),
        deadline: '',
        startTime: '15:00',
        duration: 120,
        priority: 'low',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 30,
        completedDates: {},
        skippedDates: {}
      },
      // Unscheduled tasks (ideal to demo Smart Planner immediately!)
      {
        id: 't_7',
        title: 'Làm bài tập thực hành Cơ sở dữ liệu (SQL)',
        description: 'Hoàn thành 5 câu truy vấn JOIN và GROUP BY nộp thầy.',
        categoryId: 'cat_uni',
        date: '',
        deadline: in2Days,
        startTime: '',
        duration: 60,
        priority: 'high',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      },
      {
        id: 't_8',
        title: 'Ôn ngữ pháp tiếng Anh Unit 5',
        description: 'Làm bài tập thì hiện tại hoàn thành và câu điều kiện.',
        categoryId: 'cat_eng',
        date: '',
        deadline: in3Days,
        startTime: '',
        duration: 45,
        priority: 'medium',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      },
      {
        id: 't_9',
        title: 'Luyện nét vẽ tay cơ bản & dựng hình khối',
        description: 'Tập đánh bóng hình cầu và hình trụ 45 phút.',
        categoryId: 'cat_art',
        date: '',
        deadline: '',
        startTime: '',
        duration: 45,
        priority: 'medium',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 10,
        completedDates: {},
        skippedDates: {}
      },
      {
        id: 't_10',
        title: 'Sắp xếp lại góc học tập & tưới cây',
        description: 'Dọn bàn học gọn gàng để có thêm cảm hứng.',
        categoryId: 'cat_personal',
        date: '',
        deadline: '',
        startTime: '',
        duration: 30,
        priority: 'low',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 0,
        completedDates: {},
        skippedDates: {}
      },
      // 1 completed task from yesterday + 1 missed task from yesterday
      {
        id: 't_11',
        title: 'Hoàn thành ghi chú chương 2 Cơ sở dữ liệu',
        description: 'Tóm tắt mô hình thực thể liên kết ERD.',
        categoryId: 'cat_uni',
        date: yesterday,
        deadline: yesterday,
        startTime: '19:45',
        duration: 50,
        priority: 'high',
        status: 'done',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      },
      {
        id: 't_12',
        title: 'Xem lại slide chương 3 CTDL&GT',
        description: 'Chưa kịp xem hôm qua — bạn có thể dời sang ngày rảnh hơn nhé!',
        categoryId: 'cat_uni',
        date: yesterday,
        deadline: tomorrow,
        startTime: '16:00',
        duration: 45,
        priority: 'medium',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      }
    ];

    // Goals
    state.goals = [
      { id: 'g_1', title: 'Học tiếng Anh 30 phút mỗi ngày', categoryId: 'cat_eng', period: 'daily', target: 30, unit: 'phút', current: 15, deadline: '', status: 'active' },
      { id: 'g_2', title: 'Ôn tập môn Đại học 5 buổi mỗi tuần', categoryId: 'cat_uni', period: 'weekly', target: 5, unit: 'buổi', current: 3, deadline: addDaysStr(monday, 6), status: 'active' },
      { id: 'g_3', title: 'Luyện vẽ 2 buổi mỗi tuần', categoryId: 'cat_art', period: 'weekly', target: 2, unit: 'buổi', current: 1, deadline: addDaysStr(monday, 6), status: 'active' },
      { id: 'g_4', title: 'Thực hành lập trình 3 buổi mỗi tuần', categoryId: 'cat_skill', period: 'weekly', target: 3, unit: 'buổi', current: 2, deadline: addDaysStr(monday, 6), status: 'active' },
      { id: 'g_5', title: 'Đọc sách 20 phút mỗi ngày', categoryId: 'cat_personal', period: 'daily', target: 20, unit: 'phút', current: 20, deadline: '', status: 'completed' },
      { id: 'g_6', title: 'Hoàn thành 4 bức tranh ký họa trong tháng', categoryId: 'cat_art', period: 'monthly', target: 4, unit: 'bài', current: 2, deadline: '', status: 'active' }
    ];

    // Habits
    state.habits = [
      { id: 'h_1', name: 'Học tiếng Anh', icon: '📘', color: '#DDD4F8', completedDates: [addDaysStr(today, -3), addDaysStr(today, -2), yesterday] },
      { id: 'h_2', name: 'Đọc sách', icon: '📖', color: '#F6E6D3', completedDates: [addDaysStr(today, -2), yesterday, today] },
      { id: 'h_3', name: 'Luyện vẽ', icon: '🎨', color: '#F7C6D9', completedDates: [addDaysStr(today, -3), yesterday] },
      { id: 'h_4', name: 'Ôn bài đại học', icon: '🎓', color: '#CBE6FA', completedDates: [addDaysStr(today, -4), addDaysStr(today, -1)] },
      { id: 'h_5', name: 'Tập thể dục nhẹ', icon: '🧘‍♀️', color: '#C8EFE0', completedDates: [addDaysStr(today, -2), today] },
      { id: 'h_6', name: 'Ngủ đúng giờ', icon: '🌙', color: '#DDD4F8', completedDates: [addDaysStr(today, -3), yesterday] }
    ];

    // Focus Sessions
    state.focusSessions = [
      { id: 'fs_1', date: yesterday, minutes: 50, taskId: 't_11', taskTitle: 'Hoàn thành ghi chú chương 2 Cơ sở dữ liệu', categoryId: 'cat_uni', createdAt: Date.now() - 86400000 },
      { id: 'fs_2', date: addDaysStr(today, -2), minutes: 25, taskId: 't_2', taskTitle: 'Học tiếng Anh 30 phút', categoryId: 'cat_eng', createdAt: Date.now() - 172800000 }
    ];

    return state;
  }

  /* ==================== APP STATE & PERSISTENCE ==================== */
  let state = loadState();
  let currentView = 'dashboard';
  let calMode = 'day'; // 'day' | 'week' | 'month'
  let calCursorDate = todayStr();
  let calSelectedMonthDate = todayStr();
  let goalFilterPeriod = 'all';
  let habitEndDate = todayStr();
  let habitRangeDays = 7;
  let reviewMode = 'week'; // 'week' | 'month'
  let reviewCursorDate = todayStr();
  let currentProposal = null;
  let firedReminders = {};
  let confirmCallback = null;

  // Pomodoro runtime state
  const pomo = {
    workMin: 25,
    breakMin: 5,
    phase: 'work', // 'work' | 'break'
    totalSec: 25 * 60,
    remainingSec: 25 * 60,
    running: false,
    paused: false,
    endTimestamp: null,
    startedAt: null,
    accumulatedElapsedSec: 0,
    intervalId: null
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const sample = createSampleState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sample));
        return sample;
      }
      const parsed = JSON.parse(raw);
      return normalizeState(parsed);
    } catch (err) {
      console.error('Lỗi đọc LocalStorage, dùng dữ liệu mẫu:', err);
      return createSampleState();
    }
  }

  function normalizeState(raw) {
    const base = createEmptyState();
    const merged = {
      ...base,
      ...raw,
      settings: { ...base.settings, ...(raw.settings || {}) },
      categories: Array.isArray(raw.categories) && raw.categories.length ? raw.categories : base.categories,
      timetable: Array.isArray(raw.timetable) ? raw.timetable : [],
      tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
      freeBlocks: Array.isArray(raw.freeBlocks) ? raw.freeBlocks : [],
      goals: Array.isArray(raw.goals) ? raw.goals : [],
      habits: Array.isArray(raw.habits) ? raw.habits : [],
      energyByDate: raw.energyByDate && typeof raw.energyByDate === 'object' ? raw.energyByDate : {},
      focusSessions: Array.isArray(raw.focusSessions) ? raw.focusSessions : []
    };
    merged.tasks.forEach(t => {
      if (!t.completedDates) t.completedDates = {};
      if (!t.skippedDates) t.skippedDates = {};
      if (!Array.isArray(t.customDays)) t.customDays = [];
    });

    // Seamless migration v1 -> v2 (busy 18:00-20:00, open free time after 21:00 up to 23:30)
    if (!raw.version || raw.version < 2) {
      if (merged.settings.dayEnd === '22:30') merged.settings.dayEnd = '23:30';
      const dinner = merged.freeBlocks.find(fb => fb.id === 'fb_dinner');
      if (dinner && dinner.startTime === '18:30' && dinner.endTime === '19:30') {
        dinner.label = 'Khung giờ bận buổi tối (không xếp lịch)';
        dinner.startTime = '18:00';
        dinner.endTime = '20:00';
      }
      merged.freeBlocks = merged.freeBlocks.filter(
        fb => !(fb.id === 'fb_relax' && fb.startTime === '21:30' && fb.endTime === '22:30')
      );
      const t4 = merged.tasks.find(t => t.id === 't_4' && t.startTime === '20:00');
      if (t4) t4.startTime = '21:00';
      const t5 = merged.tasks.find(t => t.id === 't_5' && t.startTime === '21:05');
      if (t5) t5.startTime = '22:20';
      merged.version = 2;
    }

    return merged;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Không thể lưu dữ liệu vào trình duyệt (bộ nhớ đầy).', 'warning');
    }
  }

  /* ==================== LOOKUPS & DOMAIN LOGIC ==================== */
  function getCategory(catId) {
    return state.categories.find(c => c.id === catId) || state.categories[0] || {
      id: 'default', name: 'Khác', color: '#DDD4F8', icon: '✨', isStudy: false
    };
  }

  function getClassesForDate(dateStr) {
    const d = parseDate(dateStr);
    const dow = d.getDay();
    return state.timetable
      .filter(cls => {
        if (Number(cls.dayOfWeek) !== dow) return false;
        if (cls.startDate && dateStr < cls.startDate) return false;
        if (cls.endDate && dateStr > cls.endDate) return false;
        if (!cls.weekly && cls.startDate && dateStr !== cls.startDate) return false;
        return true;
      })
      .sort((a, b) => (timeToMin(a.startTime) || 0) - (timeToMin(b.startTime) || 0));
  }

  function getFreeBlocksForDate(dateStr) {
    const dow = parseDate(dateStr).getDay();
    return state.freeBlocks
      .filter(fb => {
        if (fb.repeat === 'daily') return true;
        if (fb.repeat === 'weekly') return fb.date ? parseDate(fb.date).getDay() === dow : true;
        return fb.date === dateStr;
      })
      .sort((a, b) => (timeToMin(a.startTime) || 0) - (timeToMin(b.startTime) || 0));
  }

  function taskOccursOnDate(task, dateStr) {
    if (task.skippedDates && task.skippedDates[dateStr]) return false;
    if (!task.repeat || task.repeat === 'none') {
      return task.date === dateStr;
    }
    const anchor = task.date || todayStr();
    if (dateStr < anchor) return false;
    const dow = parseDate(dateStr).getDay();
    if (task.repeat === 'daily') return true;
    if (task.repeat === 'weekly') return parseDate(anchor).getDay() === dow;
    if (task.repeat === 'custom') return Array.isArray(task.customDays) && task.customDays.includes(dow);
    return false;
  }

  function isTaskDoneOnDate(task, dateStr) {
    if (!task.repeat || task.repeat === 'none') {
      return task.status === 'done';
    }
    return Boolean(task.completedDates && task.completedDates[dateStr]);
  }

  function getTasksForDate(dateStr) {
    return state.tasks
      .filter(t => taskOccursOnDate(t, dateStr))
      .map(t => ({
        ...t,
        _occurrenceDate: dateStr,
        _isDone: isTaskDoneOnDate(t, dateStr)
      }))
      .sort((a, b) => {
        const ta = timeToMin(a.startTime);
        const tb = timeToMin(b.startTime);
        if (ta !== null && tb !== null) return ta - tb;
        if (ta !== null) return -1;
        if (tb !== null) return 1;
        const prioRank = { high: 0, medium: 1, low: 2 };
        return (prioRank[a.priority] ?? 1) - (prioRank[b.priority] ?? 1);
      });
  }

  function getMissedTasks() {
    const today = todayStr();
    return state.tasks.filter(t => {
      if (t.repeat && t.repeat !== 'none') return false;
      if (t.status === 'done') return false;
      if (!t.date) return false;
      if (t.skippedDates && t.skippedDates[t.date]) return false;
      return t.date < today;
    }).sort((a, b) => b.date.localeCompare(a.date));
  }

  function mergeIntervals(intervals) {
    if (!intervals.length) return [];
    const sorted = intervals
      .filter(iv => iv.end > iv.start)
      .sort((a, b) => a.start - b.start);
    if (!sorted.length) return [];
    const merged = [{ ...sorted[0] }];
    for (let i = 1; i < sorted.length; i++) {
      const prev = merged[merged.length - 1];
      if (sorted[i].start <= prev.end) {
        prev.end = Math.max(prev.end, sorted[i].end);
      } else {
        merged.push({ ...sorted[i] });
      }
    }
    return merged;
  }

  function getDayScheduleSummary(dateStr) {
    const dayStart = timeToMin(state.settings.dayStart) ?? 420; // 07:00
    const dayEnd = timeToMin(state.settings.dayEnd) ?? 1350;   // 22:30
    const classes = getClassesForDate(dateStr);
    const tasks = getTasksForDate(dateStr);
    const freeBlocks = getFreeBlocksForDate(dateStr);

    const busyIntervals = [];
    const lockedIntervals = [];
    let scheduledWorkMin = 0;
    let heavyTaskCount = 0;

    classes.forEach(c => {
      const s = timeToMin(c.startTime);
      const e = timeToMin(c.endTime);
      if (s !== null && e !== null && e > s) {
        busyIntervals.push({ start: s, end: e });
        lockedIntervals.push({ start: s, end: e });
        scheduledWorkMin += (e - s);
      }
    });

    tasks.forEach(t => {
      const dur = Number(t.duration) || 45;
      if (t.priority === 'high' && !t._isDone) heavyTaskCount++;
      const s = timeToMin(t.startTime);
      if (s !== null) {
        const e = Math.min(1440, s + dur);
        busyIntervals.push({ start: s, end: e });
        lockedIntervals.push({ start: s, end: e });
        scheduledWorkMin += dur;
      } else if (t.date === dateStr) {
        scheduledWorkMin += dur;
      }
    });

    freeBlocks.forEach(fb => {
      const s = timeToMin(fb.startTime);
      const e = timeToMin(fb.endTime);
      if (s !== null && e !== null && e > s) {
        lockedIntervals.push({ start: s, end: e });
      }
    });

    const mergedLocked = mergeIntervals(lockedIntervals.map(iv => ({
      start: Math.max(dayStart, iv.start),
      end: Math.min(dayEnd, iv.end)
    })));

    const freeGaps = [];
    let cursor = dayStart;
    mergedLocked.forEach(iv => {
      if (iv.start > cursor) {
        const dur = iv.start - cursor;
        if (dur >= 20) freeGaps.push({ start: cursor, end: iv.start, duration: dur });
      }
      cursor = Math.max(cursor, iv.end);
    });
    if (dayEnd > cursor && (dayEnd - cursor) >= 20) {
      freeGaps.push({ start: cursor, end: dayEnd, duration: dayEnd - cursor });
    }

    const freeMinutes = freeGaps.reduce((sum, g) => sum + g.duration, 0);
    const thresholdMin = (state.settings.overloadHoursThreshold || 7.5) * 60;
    const isOverloaded = scheduledWorkMin > thresholdMin || (scheduledWorkMin >= 360 && freeMinutes < 120) || heavyTaskCount >= 5;
    const loadLevel = isOverloaded ? 'overloaded' : (scheduledWorkMin >= 270 ? 'moderate' : 'comfortable');

    return {
      classes,
      tasks,
      freeBlocks,
      freeGaps,
      freeMinutes,
      scheduledWorkMin,
      heavyTaskCount,
      isOverloaded,
      loadLevel
    };
  }

  function getStudyMinutesForDate(dateStr) {
    let total = 0;
    // Focus sessions logged on dateStr
    state.focusSessions.forEach(fs => {
      if (fs.date === dateStr) total += Number(fs.minutes) || 0;
    });
    // Completed study tasks on dateStr (avoid double counting if focus already logged for same taskId on same date)
    const loggedTaskIds = new Set(
      state.focusSessions.filter(fs => fs.date === dateStr && fs.taskId).map(fs => fs.taskId)
    );
    getTasksForDate(dateStr).forEach(t => {
      const cat = getCategory(t.categoryId);
      if (t._isDone && cat.isStudy && !loggedTaskIds.has(t.id)) {
        total += Number(t.duration) || 30;
      }
    });
    return total;
  }

  function toggleTaskCompletion(taskId, occurrenceDate) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    const targetDate = occurrenceDate || task.date || todayStr();

    if (task.repeat && task.repeat !== 'none') {
      if (!task.completedDates) task.completedDates = {};
      if (task.completedDates[targetDate]) {
        delete task.completedDates[targetDate];
        showToast('Đã chuyển lại sang chưa hoàn thành.', 'info');
      } else {
        task.completedDates[targetDate] = true;
        showToast('Tuyệt vời! Bạn vừa hoàn thành thêm một việc nhỏ ✨', 'success');
      }
    } else {
      if (task.status === 'done') {
        task.status = 'todo';
        showToast('Đã mở lại công việc.', 'info');
      } else {
        task.status = 'done';
        showToast('Làm tốt lắm! Đã đánh dấu hoàn thành ✨', 'success');
      }
    }
    saveState();
    renderAll();
  }

  /* ==================== THEME & NAVIGATION ==================== */
  function applyTheme(theme) {
    state.settings.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    const isDark = theme === 'dark';
    const themeIcon = document.getElementById('theme-icon');
    const themeLabel = document.getElementById('theme-label');
    const mobileThemeBtn = document.getElementById('btn-mobile-theme');
    const metaTheme = document.getElementById('meta-theme-color');
    if (themeIcon) themeIcon.textContent = isDark ? '☀️' : '🌙';
    if (themeLabel) themeLabel.textContent = isDark ? 'Chế độ sáng' : 'Chế độ tối';
    if (mobileThemeBtn) mobileThemeBtn.textContent = isDark ? '☀️' : '🌙';
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#121824' : '#f7faff');
    saveState();
  }

  function switchView(viewName) {
    if (!VIEW_TITLES[viewName]) return;
    currentView = viewName;

    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('#sidebar-nav .nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('#mobile-bottom-nav .bottom-nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    const mobileTitle = document.getElementById('mobile-page-title');
    if (mobileTitle) mobileTitle.textContent = VIEW_TITLES[viewName];

    closeSidebarDrawer();
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openSidebarDrawer() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-backdrop').classList.add('open');
  }

  function closeSidebarDrawer() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  }

  /* ==================== MODALS & TOASTS ==================== */
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
  }

  function openConfirm(title, message, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    confirmCallback = onConfirm;
    openModal('modal-confirm');
  }

  function showToast(message, type = 'info', duration = 3600) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, duration);
  }

  /* ==================== POPULATE CATEGORY SELECTS ==================== */
  function populateCategorySelects() {
    const ids = ['dash-quick-category', 'qa-category', 'task-category', 'goal-category', 'filter-category'];
    ids.forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      const isFilter = id === 'filter-category';
      let html = isFilter ? '<option value="all">Tất cả nhóm</option>' : '';
      state.categories.forEach(c => {
        html += `<option value="${escapeHtml(c.id)}">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</option>`;
      });
      sel.innerHTML = html;
      if (prev && [...sel.options].some(o => o.value === prev)) {
        sel.value = prev;
      }
    });
  }

  function updateGlobalBadges() {
    const pendingCount = state.tasks.filter(t => t.status !== 'done').length;
    const badge = document.getElementById('badge-pending-tasks');
    if (badge) badge.textContent = pendingCount;

    const missedCount = getMissedTasks().length;
    const missedBadge = document.getElementById('badge-missed-count');
    if (missedBadge) missedBadge.textContent = missedCount;
  }

  /* ==================== RENDER ALL & ROUTER ==================== */
  function renderAll() {
    populateCategorySelects();
    updateGlobalBadges();
    renderCurrentView();
  }

  function renderCurrentView() {
    switch (currentView) {
      case 'dashboard': renderDashboard(); break;
      case 'calendar': renderCalendar(); break;
      case 'timetable': renderTimetable(); break;
      case 'tasks': renderTasks(); break;
      case 'smart-planner': renderSmartPlannerView(); break;
      case 'goals': renderGoals(); break;
      case 'focus': renderFocusView(); break;
      case 'habits': renderHabits(); break;
      case 'review': renderReview(); break;
    }
  }

  /* ==================== VIEW A: DASHBOARD ==================== */
  function renderDashboard() {
    const today = todayStr();
    const now = new Date();
    const hour = now.getHours();
    const name = state.settings.userName || 'Bạn';

    // Date & gentle greeting
    const dateLine = `${WEEKDAY_NAMES[now.getDay()]}, ngày ${now.getDate()} tháng ${now.getMonth() + 1}, ${now.getFullYear()}`;
    document.getElementById('dash-date-text').textContent = dateLine;

    let greeting = `Chào buổi tối dịu dàng, ${name} 🌙`;
    let subtext = 'Khép lại ngày nhẹ nhàng thôi, bạn đã cố gắng nhiều rồi.';
    if (hour >= 5 && hour < 12) {
      greeting = `Chào buổi sáng nhẹ nhàng, ${name} 🌸`;
      subtext = 'Bắt đầu từ một việc nhỏ dễ làm nhất để tạo đà thoải mái nhé.';
    } else if (hour >= 12 && hour < 18) {
      greeting = `Chào buổi chiều bình yên, ${name} ☀️`;
      subtext = 'Nhớ uống một ngụm nước và nghỉ mắt giữa các buổi học nhé.';
    }
    document.getElementById('dash-greeting').textContent = greeting;
    document.getElementById('dash-subtext').textContent = subtext;

    const summary = getDayScheduleSummary(today);
    const todayTasks = summary.tasks;
    const doneCount = todayTasks.filter(t => t._isDone).length;

    // Gentle Banners (Overload + Missed Tasks)
    const alertsEl = document.getElementById('dash-alerts-container');
    let alertsHtml = '';
    if (summary.isOverloaded) {
      alertsHtml += `
        <div class="gentle-banner warning">
          <div>
            <strong>🌷 Cảnh báo lịch hôm nay hơi dày (${formatDurationVN(summary.scheduledWorkMin)})</strong>
            <div>Bạn chỉ còn khoảng ${formatDurationVN(summary.freeMinutes)} trống. Hãy cân nhắc dời 1–2 việc chưa gấp để giữ sức nhé!</div>
          </div>
          <button class="btn btn-soft btn-sm" data-jump-view="calendar">Xem lịch để giãn bớt</button>
        </div>`;
    }
    const missed = getMissedTasks();
    if (missed.length > 0) {
      alertsHtml += `
        <div class="gentle-banner warm">
          <div>
            <strong>🕰️ Có ${missed.length} việc từ hôm trước chưa kịp hoàn thành</strong>
            <div>Mình giữ riêng ở đây chứ không tự dồn sang hôm nay để bạn không bị ngợp.</div>
          </div>
          <button class="btn btn-primary btn-sm" id="btn-dash-review-missed">Xử lý nhẹ nhàng</button>
        </div>`;
    }
    alertsEl.innerHTML = alertsHtml;
    const btnMissed = document.getElementById('btn-dash-review-missed');
    if (btnMissed) btnMissed.addEventListener('click', openMissedTasksModal);

    // Energy Level
    const energy = state.energyByDate[today] || 'normal';
    document.querySelectorAll('#dash-energy-pills .energy-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.energy === energy);
    });
    const energyTips = {
      high: 'Năng lượng dồi dào — rất hợp để xử lý 1–2 môn khó hoặc thực hành lập trình!',
      normal: 'Nhịp độ ổn định — hãy xen kẽ việc học và sở thích để duy trì hứng thú cả ngày.',
      low: 'Năng lượng hôm nay hơi thấp cũng không sao — ưu tiên việc nhẹ ngắn, ôn từ vựng hoặc nghỉ ngơi sớm nhé.'
    };
    document.getElementById('dash-energy-tip').textContent = energyTips[energy];

    // Energy-matched task suggestions
    const pendingCandidates = state.tasks.filter(t => !isTaskDoneOnDate(t, today) && (!t.date || t.date === today));
    let matched = [];
    if (energy === 'high') {
      matched = pendingCandidates.filter(t => t.priority === 'high' || (Number(t.duration) || 45) >= 60).slice(0, 3);
    } else if (energy === 'low') {
      matched = pendingCandidates.filter(t => t.priority !== 'high' || (Number(t.duration) || 45) <= 45).slice(0, 3);
    } else {
      matched = pendingCandidates.slice(0, 3);
    }
    const sugEl = document.getElementById('dash-energy-suggestions');
    if (matched.length) {
      sugEl.innerHTML = `<span class="muted-text">Gợi ý hợp năng lượng:</span>` +
        matched.map(t => {
          const cat = getCategory(t.categoryId);
          return `<span class="energy-suggest-chip"><span class="cat-dot" style="background:${cat.color}"></span>${escapeHtml(t.title)} (${t.duration || 45}p)</span>`;
        }).join('');
    } else {
      sugEl.innerHTML = `<span class="muted-text">Hôm nay lịch khá thoáng — bạn có thể nghỉ ngơi hoặc thêm 1 việc nhỏ yêu thích!</span>`;
    }

    // Metrics
    document.getElementById('stat-tasks-done').textContent = `${doneCount} / ${todayTasks.length}`;
    document.getElementById('stat-tasks-hint').textContent = todayTasks.length === 0
      ? 'Chưa có việc nào hôm nay'
      : (doneCount === todayTasks.length ? 'Hoàn thành hết rồi 🎉' : `Còn ${todayTasks.length - doneCount} việc nhẹ nhàng`);

    const studyMin = getStudyMinutesForDate(today);
    document.getElementById('stat-study-time').textContent = formatDurationVN(studyMin);

    document.getElementById('stat-free-time').textContent = formatDurationVN(summary.freeMinutes);
    document.getElementById('stat-free-hint').textContent = `${summary.freeGaps.length} khoảng trống trong ngày`;

    const weeklyGoals = state.goals.filter(g => g.period === 'weekly' && g.status !== 'paused');
    const goalPool = weeklyGoals.length ? weeklyGoals : state.goals.filter(g => g.status !== 'paused');
    const avgGoalPct = goalPool.length
      ? Math.round(goalPool.reduce((acc, g) => acc + Math.min(100, (g.current / Math.max(1, g.target)) * 100), 0) / goalPool.length)
      : 0;
    document.getElementById('stat-weekly-goals').textContent = `${avgGoalPct}%`;
    document.getElementById('stat-goals-hint').textContent = `${goalPool.length} mục tiêu đang theo dõi`;

    // Top 3 Priorities Today
    const prioRank = { high: 0, medium: 1, low: 2 };
    const top3 = [...todayTasks]
      .sort((a, b) => {
        if (a._isDone !== b._isDone) return a._isDone ? 1 : -1;
        const pa = prioRank[a.priority] ?? 1;
        const pb = prioRank[b.priority] ?? 1;
        if (pa !== pb) return pa - pb;
        if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
        if (a.deadline) return -1;
        return 0;
      })
      .slice(0, 3);

    const top3El = document.getElementById('dash-top-priorities');
    if (!top3.length) {
      top3El.innerHTML = `<div class="empty-state-soft"><p>Hôm nay chưa có nhiệm vụ ưu tiên nào. Bạn có thể thêm 1–3 việc quan trọng nhất để tập trung nhé!</p></div>`;
    } else {
      top3El.innerHTML = top3.map(t => {
        const cat = getCategory(t.categoryId);
        return `
          <div class="priority-item ${t._isDone ? 'done' : ''}">
            <button class="check-circle ${t._isDone ? 'checked' : ''}" data-action="toggle-task" data-id="${t.id}" data-date="${today}" aria-label="Đánh dấu hoàn thành">✓</button>
            <div class="item-body">
              <div class="item-title">${escapeHtml(t.title)}</div>
              <div class="item-meta">
                <span class="cat-dot" style="background:${cat.color}"></span>
                <span>${escapeHtml(cat.name)}</span>
                ${t.startTime ? `<span>· ⏰ ${t.startTime}</span>` : ''}
                <span>· ${t.duration || 45} phút</span>
                ${t.deadline ? `<span>· Hạn ${formatDateShortVN(t.deadline)}</span>` : ''}
              </div>
            </div>
            <div class="item-actions">
              <button class="icon-btn" data-action="focus-task" data-id="${t.id}" title="Tập trung Pomodoro">⏳</button>
              <button class="icon-btn" data-action="reschedule-task" data-id="${t.id}" title="Đổi lịch">📅</button>
              <button class="icon-btn" data-action="edit-task" data-id="${t.id}" title="Sửa">✏️</button>
            </div>
          </div>`;
      }).join('');
    }

    // "Hôm nay mình sẽ làm gì?" Chronological Gentle Timeline
    const timelineItems = [];
    summary.classes.forEach(c => {
      timelineItems.push({
        type: 'class',
        start: timeToMin(c.startTime) || 0,
        end: timeToMin(c.endTime) || 0,
        timeLabel: `${c.startTime}–${c.endTime}`,
        title: c.name,
        sub: `🎓 Lịch học cố định${c.room ? ' · ' + c.room : ''}`,
        id: c.id
      });
    });
    todayTasks.forEach(t => {
      const s = timeToMin(t.startTime);
      const dur = Number(t.duration) || 45;
      timelineItems.push({
        type: 'task',
        start: s !== null ? s : 9999,
        end: s !== null ? s + dur : 9999,
        timeLabel: s !== null ? `${t.startTime}–${minToTime(s + dur)}` : 'Linh hoạt',
        title: t.title,
        sub: `${getCategory(t.categoryId).icon} ${getCategory(t.categoryId).name} · ${dur}p`,
        color: getCategory(t.categoryId).color,
        done: t._isDone,
        id: t.id
      });
    });
    summary.freeBlocks.forEach(fb => {
      timelineItems.push({
        type: 'free',
        start: timeToMin(fb.startTime) || 0,
        end: timeToMin(fb.endTime) || 0,
        timeLabel: `${fb.startTime}–${fb.endTime}`,
        title: fb.label,
        sub: '🍃 Thời gian tự do được bảo vệ',
        id: fb.id
      });
    });
    // Include up to 2 notable free gaps (>= 60m) so user sees breathing space
    summary.freeGaps.filter(g => g.duration >= 60).slice(0, 2).forEach(g => {
      timelineItems.push({
        type: 'gap',
        start: g.start,
        end: g.end,
        timeLabel: `${minToTime(g.start)}–${minToTime(g.end)}`,
        title: `Khoảng trống ${formatDurationVN(g.duration)}`,
        sub: 'Nhấn để thêm nhẹ một việc hoặc để dành nghỉ ngơi',
        startStr: minToTime(g.start)
      });
    });
    timelineItems.sort((a, b) => a.start - b.start);

    const tlEl = document.getElementById('dash-today-timeline');
    if (!timelineItems.length) {
      tlEl.innerHTML = `<div class="empty-state-soft"><p>Hôm nay lịch hoàn toàn trống! Bạn có thể tận hưởng ngày tự do hoặc dùng <strong>Gợi ý sắp xếp lịch</strong> nhé.</p></div>`;
    } else {
      tlEl.innerHTML = timelineItems.map(item => {
        if (item.type === 'class') {
          return `
            <div class="timeline-row">
              <div class="timeline-time">${item.timeLabel}</div>
              <div class="timeline-block is-class" data-action="edit-class" data-id="${item.id}">
                <div>
                  <div class="item-title">${escapeHtml(item.title)}</div>
                  <div class="cal-event-sub">${escapeHtml(item.sub)}</div>
                </div>
                <span class="pill pill-blue">Cố định</span>
              </div>
            </div>`;
        }
        if (item.type === 'free') {
          return `
            <div class="timeline-row">
              <div class="timeline-time">${item.timeLabel}</div>
              <div class="timeline-block is-free" data-action="edit-free" data-id="${item.id}">
                <div>
                  <div class="item-title">${escapeHtml(item.title)}</div>
                  <div class="cal-event-sub">${escapeHtml(item.sub)}</div>
                </div>
              </div>
            </div>`;
        }
        if (item.type === 'gap') {
          return `
            <div class="timeline-row">
              <div class="timeline-time">${item.timeLabel}</div>
              <div class="timeline-block is-gap" data-action="quick-add-at" data-date="${today}" data-time="${item.startStr}">
                <div>🌿 ${escapeHtml(item.title)} — ${escapeHtml(item.sub)}</div>
                <span>＋</span>
              </div>
            </div>`;
        }
        return `
          <div class="timeline-row">
            <div class="timeline-time">${item.timeLabel}</div>
            <div class="timeline-block ${item.done ? 'done' : ''}" style="border-left-color:${item.color}; background:${hexToSoftBg(item.color)};" data-action="edit-task" data-id="${item.id}">
              <div>
                <div class="item-title" style="${item.done ? 'text-decoration:line-through;opacity:.65;' : ''}">${escapeHtml(item.title)}</div>
                <div class="cal-event-sub">${escapeHtml(item.sub)}</div>
              </div>
              <button class="check-circle ${item.done ? 'checked' : ''}" data-action="toggle-task" data-id="${item.id}" data-date="${today}" title="Hoàn thành">✓</button>
            </div>
          </div>`;
      }).join('');
    }

    // Upcoming Activities (next 4 items from now today + tomorrow)
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const upcoming = [];
    timelineItems
      .filter(i => (i.type === 'class' || (i.type === 'task' && !i.done)) && i.start < 9999 && i.end > nowMin)
      .forEach(i => upcoming.push({ label: 'Hôm nay', time: i.timeLabel, title: i.title }));
    if (upcoming.length < 4) {
      const tom = addDaysStr(today, 1);
      const tomSum = getDayScheduleSummary(tom);
      tomSum.classes.forEach(c => upcoming.push({ label: 'Ngày mai', time: `${c.startTime}–${c.endTime}`, title: `🎓 ${c.name}` }));
      tomSum.tasks.filter(t => !t._isDone).forEach(t => upcoming.push({ label: 'Ngày mai', time: t.startTime || 'Linh hoạt', title: t.title }));
    }

    const upEl = document.getElementById('dash-upcoming');
    if (!upcoming.length) {
      upEl.innerHTML = `<p class="muted-text">Không còn lịch gấp nào sắp tới — thật dễ chịu!</p>`;
    } else {
      upEl.innerHTML = upcoming.slice(0, 4).map(u => `
        <div class="focus-session-row">
          <div style="min-width:0;">
            <div style="font-weight:600; font-size:.88rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(u.title)}</div>
            <div class="small-hint" style="margin:0;">${u.label} · ${escapeHtml(u.time)}</div>
          </div>
        </div>`).join('');
    }

    // Weekly Goals Snapshot
    const goalsSnapEl = document.getElementById('dash-goals-snapshot');
    if (!goalPool.length) {
      goalsSnapEl.innerHTML = `<p class="muted-text">Chưa có mục tiêu nào. Thêm một mục tiêu nhỏ để theo dõi nhé!</p>`;
    } else {
      goalsSnapEl.innerHTML = goalPool.slice(0, 4).map(g => {
        const pct = Math.min(100, Math.round((g.current / Math.max(1, g.target)) * 100));
        return `
          <div class="mini-goal-item">
            <div class="mini-goal-top">
              <span>${escapeHtml(g.title)}</span>
              <strong>${g.current}/${g.target} ${escapeHtml(g.unit)}</strong>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>`;
      }).join('');
    }
  }

  /* ==================== VIEW B: CALENDAR (DAY / WEEK / MONTH) ==================== */
  function renderCalendar() {
    document.querySelectorAll('#cal-view-switcher .seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.calMode === calMode);
    });

    if (calMode === 'day') renderCalendarDay();
    else if (calMode === 'week') renderCalendarWeek();
    else renderCalendarMonth();
  }

  function renderCalendarDay() {
    const dateStr = calCursorDate;
    const d = parseDate(dateStr);
    document.getElementById('cal-period-title').textContent =
      `${WEEKDAY_NAMES[d.getDay()]}, ${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;

    const summary = getDayScheduleSummary(dateStr);
    const statusEl = document.getElementById('cal-status-bar');
    const loadMap = {
      comfortable: { cls: 'mint', text: `🍃 Ngày khá thoáng — Đã xếp ${formatDurationVN(summary.scheduledWorkMin)}, còn ${formatDurationVN(summary.freeMinutes)} trống.` },
      moderate: { cls: 'warm', text: `🌤️ Lịch vừa phải — Đã xếp ${formatDurationVN(summary.scheduledWorkMin)}, còn ${formatDurationVN(summary.freeMinutes)} trống.` },
      overloaded: { cls: 'warning', text: `🌷 Lịch ngày này khá dày (${formatDurationVN(summary.scheduledWorkMin)}) — Bạn có thể kéo thả hoặc chuyển bớt việc sang ngày rảnh hơn nhé!` }
    };
    const info = loadMap[summary.loadLevel];
    statusEl.innerHTML = `<div class="gentle-banner ${info.cls}" style="margin-bottom:0;"><span>${info.text}</span><span class="muted-text">Mẹo: Kéo thả sự kiện sang giờ khác (laptop) hoặc nhấn ±30p (điện thoại)</span></div>`;

    // Bucket events by start hour (6..23 so evening free time after 21:00 is fully visible)
    const hourBuckets = {};
    for (let h = 6; h <= 23; h++) hourBuckets[h] = [];
    const flexibleTasks = [];

    summary.classes.forEach(c => {
      const h = Math.max(6, Math.min(23, Math.floor((timeToMin(c.startTime) || 420) / 60)));
      hourBuckets[h].push({ type: 'class', data: c });
    });
    summary.freeBlocks.forEach(fb => {
      const h = Math.max(6, Math.min(23, Math.floor((timeToMin(fb.startTime) || 720) / 60)));
      hourBuckets[h].push({ type: 'free', data: fb });
    });
    summary.tasks.forEach(t => {
      const m = timeToMin(t.startTime);
      if (m === null) {
        flexibleTasks.push(t);
      } else {
        const h = Math.max(6, Math.min(23, Math.floor(m / 60)));
        hourBuckets[h].push({ type: 'task', data: t });
      }
    });

    let slotsHtml = '';
    for (let h = 6; h <= 23; h++) {
      const hh = `${pad2(h)}:00`;
      const items = hourBuckets[h];
      const itemsHtml = items.map(item => {
        if (item.type === 'class') {
          const c = item.data;
          return `
            <div class="cal-event-card is-class" data-action="edit-class" data-id="${c.id}">
              <div>
                <div class="cal-event-title">🎓 ${escapeHtml(c.name)}</div>
                <div class="cal-event-sub">${c.startTime}–${c.endTime}${c.room ? ' · ' + escapeHtml(c.room) : ''} · Cố định</div>
              </div>
              <span class="pill pill-blue">🔒</span>
            </div>`;
        }
        if (item.type === 'free') {
          const fb = item.data;
          return `
            <div class="cal-event-card is-free" data-action="edit-free" data-id="${fb.id}">
              <div>
                <div class="cal-event-title">🍃 ${escapeHtml(fb.label)}</div>
                <div class="cal-event-sub">${fb.startTime}–${fb.endTime} · Thời gian tự do</div>
              </div>
            </div>`;
        }
        const t = item.data;
        const cat = getCategory(t.categoryId);
        const startM = timeToMin(t.startTime) || 0;
        const endStr = minToTime(startM + (Number(t.duration) || 45));
        return `
          <div class="cal-event-card ${t._isDone ? 'done' : ''}" draggable="true" data-drag-task-id="${t.id}" style="border-left-color:${cat.color}; background:${hexToSoftBg(cat.color)};" data-action="edit-task" data-id="${t.id}">
            <div style="display:flex; align-items:center; gap:9px; min-width:0;">
              <button class="check-circle ${t._isDone ? 'checked' : ''}" data-action="toggle-task" data-id="${t.id}" data-date="${dateStr}">✓</button>
              <div style="min-width:0;">
                <div class="cal-event-title">${escapeHtml(t.title)}</div>
                <div class="cal-event-sub">${t.startTime}–${endStr} · ${escapeHtml(cat.icon)} ${escapeHtml(cat.name)}</div>
              </div>
            </div>
            <div class="cal-event-controls">
              <button class="mini-move-btn" data-action="shift-task" data-id="${t.id}" data-delta="-30" title="Dời sớm hơn 30 phút">-30p</button>
              <button class="mini-move-btn" data-action="shift-task" data-id="${t.id}" data-delta="30" title="Dời muộn hơn 30 phút">+30p</button>
              <button class="mini-move-btn" data-action="reschedule-task" data-id="${t.id}" title="Đổi ngày">📅</button>
            </div>
          </div>`;
      }).join('');

      slotsHtml += `
        <div class="day-hour-slot" data-drop-hour="${h}" data-drop-date="${dateStr}">
          <div class="day-hour-label">${hh}</div>
          <div class="day-hour-content">
            ${itemsHtml}
            <div class="day-hour-add-hint" data-action="quick-add-at" data-date="${dateStr}" data-time="${hh}">＋ Thêm hoạt động lúc ${hh}</div>
          </div>
        </div>`;
    }

    // Side panel: Free gaps & flexible (no-time) tasks for this day
    const gapsHtml = summary.freeGaps.length
      ? summary.freeGaps.map(g => `
          <div class="free-gap-chip" data-action="quick-add-at" data-date="${dateStr}" data-time="${minToTime(g.start)}">
            <span>🌿 ${minToTime(g.start)} – ${minToTime(g.end)}</span>
            <strong>${formatDurationVN(g.duration)} ＋</strong>
          </div>`).join('')
      : `<p class="muted-text">Ngày này hiện không còn khoảng trống dài trên 20 phút.</p>`;

    const flexHtml = flexibleTasks.length
      ? flexibleTasks.map(t => {
          const cat = getCategory(t.categoryId);
          return `
            <div class="priority-item ${t._isDone ? 'done' : ''}" style="padding:10px 12px;">
              <button class="check-circle ${t._isDone ? 'checked' : ''}" data-action="toggle-task" data-id="${t.id}" data-date="${dateStr}">✓</button>
              <div class="item-body" data-action="edit-task" data-id="${t.id}" style="cursor:pointer;">
                <div class="item-title">${escapeHtml(t.title)}</div>
                <div class="item-meta"><span class="cat-dot" style="background:${cat.color}"></span>${escapeHtml(cat.name)} · ${t.duration || 45}p</div>
              </div>
            </div>`;
        }).join('')
      : `<p class="muted-text">Tất cả việc hôm nay đều đã có khung giờ rõ ràng.</p>`;

    document.getElementById('calendar-body').innerHTML = `
      <div class="day-view-layout">
        <div class="card day-timeline-card">${slotsHtml}</div>
        <div>
          <div class="card">
            <div class="card-header compact"><h3>🍃 Khoảng thời gian trống</h3></div>
            <p class="small-hint" style="margin-bottom:10px;">Nhấn vào một khoảng trống để thêm hoạt động đúng giờ đó.</p>
            <div class="free-gaps-list">${gapsHtml}</div>
          </div>
          <div class="card">
            <div class="card-header compact"><h3>📌 Việc trong ngày (chưa cố định giờ)</h3></div>
            <div class="priority-list">${flexHtml}</div>
          </div>
        </div>
      </div>`;

    bindDayDragAndDrop();
  }

  function bindDayDragAndDrop() {
    let draggedTaskId = null;
    document.querySelectorAll('[data-drag-task-id]').forEach(el => {
      el.addEventListener('dragstart', e => {
        draggedTaskId = el.dataset.dragTaskId;
        e.dataTransfer.setData('text/plain', draggedTaskId);
      });
    });
    document.querySelectorAll('.day-hour-slot').forEach(slot => {
      slot.addEventListener('dragover', e => {
        e.preventDefault();
        slot.classList.add('drag-over');
      });
      slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
      slot.addEventListener('drop', e => {
        e.preventDefault();
        slot.classList.remove('drag-over');
        const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
        const hour = Number(slot.dataset.dropHour);
        const task = state.tasks.find(t => t.id === id);
        if (task && !Number.isNaN(hour)) {
          const oldMin = timeToMin(task.startTime);
          const keepMins = oldMin !== null ? (oldMin % 60) : 0;
          task.startTime = `${pad2(hour)}:${pad2(keepMins)}`;
          saveState();
          showToast(`Đã chuyển "${task.title}" sang ${task.startTime}`, 'success');
          renderAll();
        }
      });
    });
  }

  function renderCalendarWeek() {
    const mon = getMondayOfWeek(calCursorDate);
    const sun = addDaysStr(mon, 6);
    const today = todayStr();
    document.getElementById('cal-period-title').textContent = `Tuần ${formatDateShortVN(mon)} – ${formatDateShortVN(sun)}`;

    let overloadedCount = 0;
    let colsHtml = '';

    for (let i = 0; i < 7; i++) {
      const ds = addDaysStr(mon, i);
      const d = parseDate(ds);
      const summary = getDayScheduleSummary(ds);
      if (summary.isOverloaded) overloadedCount++;

      const loadBadge = summary.loadLevel === 'overloaded'
        ? `<span class="pill pill-rose">Hơi dày</span>`
        : summary.loadLevel === 'moderate'
          ? `<span class="pill pill-blue">Vừa phải</span>`
          : `<span class="pill pill-mint">Thoải mái</span>`;

      const items = [];
      summary.classes.forEach(c => items.push({
        start: timeToMin(c.startTime) || 0,
        html: `<div class="week-event-pill is-class" data-action="edit-class" data-id="${c.id}"><span class="week-event-time">${c.startTime}–${c.endTime}</span><strong>🎓 ${escapeHtml(c.name)}</strong></div>`
      }));
      summary.tasks.forEach(t => {
        const cat = getCategory(t.categoryId);
        items.push({
          start: timeToMin(t.startTime) ?? 9999,
          html: `<div class="week-event-pill ${t._isDone ? 'done' : ''}" style="border-left-color:${cat.color}; background:${hexToSoftBg(cat.color)};" data-action="edit-task" data-id="${t.id}"><span class="week-event-time">${t.startTime || 'Linh hoạt'} · ${t.duration || 45}p</span>${escapeHtml(t.title)}</div>`
        });
      });
      summary.freeBlocks.slice(0, 2).forEach(fb => items.push({
        start: timeToMin(fb.startTime) || 0,
        html: `<div class="week-event-pill is-free" data-action="edit-free" data-id="${fb.id}"><span class="week-event-time">${fb.startTime}–${fb.endTime}</span>🍃 ${escapeHtml(fb.label)}</div>`
      }));
      items.sort((a, b) => a.start - b.start);

      colsHtml += `
        <div class="week-day-col ${ds === today ? 'is-today' : ''}">
          <div class="week-day-head" data-action="open-day" data-date="${ds}">
            <div class="week-day-top">
              <span class="week-day-name">${WEEKDAY_SHORT[d.getDay()]}</span>
              <span class="week-day-num">${d.getDate()}</span>
            </div>
            <div class="week-load-row">
              ${loadBadge}
              <span class="muted-text">Trống ${formatDurationVN(summary.freeMinutes)}</span>
            </div>
          </div>
          <div class="week-events-list">
            ${items.length ? items.map(x => x.html).join('') : `<p class="small-hint" style="text-align:center; padding-top:16px;">Ngày trống thoải mái 🍃</p>`}
          </div>
          <button class="week-add-btn" data-action="quick-add-at" data-date="${ds}" data-time="">＋ Thêm việc</button>
        </div>`;
    }

    const statusEl = document.getElementById('cal-status-bar');
    statusEl.innerHTML = overloadedCount > 0
      ? `<div class="gentle-banner warning" style="margin-bottom:0;"><span>Tuần này có <strong>${overloadedCount} ngày</strong> lịch hơi dày. Bạn có thể nhấn vào tiêu đề ngày để xem chi tiết và giãn bớt lịch nhé!</span></div>`
      : `<div class="gentle-banner mint" style="margin-bottom:0;"><span>✨ Tuần này lịch trình khá cân đối, không có ngày nào bị quá tải! Nhấn vào ngày bất kỳ để mở Lịch ngày.</span></div>`;

    document.getElementById('calendar-body').innerHTML = `<div class="week-scroll-wrap"><div class="week-grid">${colsHtml}</div></div>`;
  }

  function renderCalendarMonth() {
    const d = parseDate(calCursorDate);
    const year = d.getFullYear();
    const month = d.getMonth();
    const today = todayStr();

    document.getElementById('cal-period-title').textContent = `Tháng ${month + 1}, ${year}`;
    document.getElementById('cal-status-bar').innerHTML =
      `<div class="gentle-banner" style="margin-bottom:0;"><span>Nhấn vào một ngày bất kỳ để xem chi tiết lịch học, hạn nộp bài và sự kiện của ngày đó. Biểu tượng 🚩 đánh dấu ngày có hạn nộp bài.</span></div>`;

    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const startCellDate = new Date(year, month, 1 - startOffset);

    let cellsHtml = '';
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(startCellDate.getFullYear(), startCellDate.getMonth(), startCellDate.getDate() + i);
      const ds = formatDate(cellDate);
      const isOtherMonth = cellDate.getMonth() !== month;
      const summary = getDayScheduleSummary(ds);
      const deadlines = state.tasks.filter(t => t.deadline === ds && t.status !== 'done');

      const dots = [];
      if (summary.classes.length) dots.push('#5B9BD5');
      summary.tasks.slice(0, 4).forEach(t => dots.push(getCategory(t.categoryId).color));

      const previewLabel = summary.classes[0]?.name || summary.tasks[0]?.title || '';

      cellsHtml += `
        <div class="month-cell ${isOtherMonth ? 'other-month' : ''} ${ds === today ? 'is-today' : ''} ${ds === calSelectedMonthDate ? 'is-selected' : ''}" data-action="select-month-day" data-date="${ds}">
          <div class="month-cell-top">
            <span>${cellDate.getDate()}</span>
            <span>${deadlines.length ? '<span class="month-deadline-flag" title="Có hạn nộp bài">🚩</span>' : ''}${summary.isOverloaded ? '<span title="Ngày hơi dày">⚠️</span>' : ''}</span>
          </div>
          <div class="month-dots">
            ${dots.slice(0, 5).map(col => `<span class="month-dot" style="background:${col}"></span>`).join('')}
          </div>
          ${previewLabel ? `<div class="month-mini-tag">${escapeHtml(previewLabel)}</div>` : ''}
        </div>`;
    }

    // Selected Day Detail Panel
    const selDate = calSelectedMonthDate || today;
    const selSum = getDayScheduleSummary(selDate);
    const selDeadlines = state.tasks.filter(t => t.deadline === selDate);

    let detailHtml = '';
    if (selDeadlines.length) {
      detailHtml += `<div style="margin-bottom:12px;"><strong style="font-size:.86rem; color:var(--rose-alert-text);">🚩 Hạn hoàn thành trong ngày:</strong>` +
        selDeadlines.map(t => `<div class="focus-session-row" style="margin-top:6px; cursor:pointer;" data-action="edit-task" data-id="${t.id}"><span>${escapeHtml(t.title)}</span><span class="pill pill-rose">${t.status === 'done' ? 'Đã xong' : 'Hạn hôm nay'}</span></div>`).join('') +
        `</div>`;
    }
    if (selSum.classes.length) {
      detailHtml += `<div style="margin-bottom:12px;"><strong style="font-size:.86rem;">🎓 Lịch học cố định:</strong>` +
        selSum.classes.map(c => `<div class="focus-session-row" style="margin-top:6px; cursor:pointer;" data-action="edit-class" data-id="${c.id}"><span>${escapeHtml(c.name)}</span><span class="muted-text">${c.startTime}–${c.endTime}</span></div>`).join('') +
        `</div>`;
    }
    if (selSum.tasks.length) {
      detailHtml += `<div style="margin-bottom:12px;"><strong style="font-size:.86rem;">📝 Công việc & Hoạt động:</strong>` +
        selSum.tasks.map(t => {
          const cat = getCategory(t.categoryId);
          return `<div class="focus-session-row" style="margin-top:6px; cursor:pointer;" data-action="edit-task" data-id="${t.id}"><span>${cat.icon} ${escapeHtml(t.title)}</span><span class="muted-text">${t.startTime || 'Linh hoạt'}</span></div>`;
        }).join('') +
        `</div>`;
    }
    if (!selDeadlines.length && !selSum.classes.length && !selSum.tasks.length) {
      detailHtml = `<div class="empty-state-soft"><p>Ngày này chưa có lịch trình hay hạn nộp nào 🍃</p></div>`;
    }

    document.getElementById('calendar-body').innerHTML = `
      <div class="month-layout">
        <div class="card">
          <div class="month-weekdays">
            <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
          </div>
          <div class="month-grid">${cellsHtml}</div>
        </div>
        <div class="card">
          <div class="card-header">
            <div>
              <h3>Chi tiết ${formatDateVN(selDate, true)}</h3>
              <p class="card-subtitle">Còn trống khoảng ${formatDurationVN(selSum.freeMinutes)}</p>
            </div>
          </div>
          ${detailHtml}
          <div style="display:flex; gap:8px; margin-top:14px; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" data-action="quick-add-at" data-date="${selDate}" data-time="">＋ Thêm việc ngày này</button>
            <button class="btn btn-soft btn-sm" data-action="open-day" data-date="${selDate}">Xem dòng thời gian ngày →</button>
          </div>
        </div>
      </div>`;
  }

  /* ==================== VIEW C: TIMETABLE ==================== */
  function renderTimetable() {
    document.getElementById('timetable-count-badge').textContent = `${state.timetable.length} buổi/tuần`;

    const gridEl = document.getElementById('timetable-grid');
    gridEl.innerHTML = MON_FIRST_ORDER.map(dow => {
      const list = state.timetable
        .filter(c => Number(c.dayOfWeek) === dow)
        .sort((a, b) => (timeToMin(a.startTime) || 0) - (timeToMin(b.startTime) || 0));

      const cards = list.length
        ? list.map(c => `
            <div class="tt-class-card" style="background:${c.color || 'var(--blue-soft)'};" data-action="edit-class" data-id="${c.id}">
              <div class="tt-class-name" style="color:#2d2738;">${escapeHtml(c.name)}</div>
              <div class="tt-class-info" style="color:#4a4357;">⏰ ${c.startTime} – ${c.endTime}</div>
              ${c.room ? `<div class="tt-class-info" style="color:#4a4357;">📍 ${escapeHtml(c.room)}</div>` : ''}
            </div>`).join('')
        : `<p class="small-hint" style="text-align:center; padding-top:24px;">Trống</p>`;

      return `<div class="tt-col"><div class="tt-col-title">${WEEKDAY_NAMES[dow]}</div>${cards}</div>`;
    }).join('');

    const listEl = document.getElementById('timetable-list');
    if (!state.timetable.length) {
      listEl.innerHTML = `<div class="empty-state-soft"><div class="empty-emoji">🎓</div><h3>Chưa có môn học nào</h3><p>Thêm thời khóa biểu cố định để ứng dụng tự hiển thị lên Lịch và tránh xếp việc trùng giờ học.</p></div>`;
    } else {
      const sorted = [...state.timetable].sort((a, b) => {
        const da = MON_FIRST_ORDER.indexOf(Number(a.dayOfWeek));
        const db = MON_FIRST_ORDER.indexOf(Number(b.dayOfWeek));
        return da !== db ? da - db : (timeToMin(a.startTime) || 0) - (timeToMin(b.startTime) || 0);
      });
      listEl.innerHTML = sorted.map(c => `
        <div class="tt-detail-row">
          <div>
            <strong>${escapeHtml(c.name)}</strong>
            <div class="muted-text">${WEEKDAY_NAMES[c.dayOfWeek]} · ${c.startTime}–${c.endTime}${c.room ? ' · ' + escapeHtml(c.room) : ''}</div>
            <div class="small-hint">Áp dụng: ${c.startDate ? formatDateVN(c.startDate) : 'Từ nay'} – ${c.endDate ? formatDateVN(c.endDate) : 'Không giới hạn'} · ${c.weekly ? 'Lặp hàng tuần' : 'Một buổi'}</div>
          </div>
          <div class="item-actions">
            <button class="btn btn-soft btn-sm" data-action="edit-class" data-id="${c.id}">✏️ Sửa</button>
            <button class="btn btn-danger-soft btn-sm" data-action="delete-class" data-id="${c.id}">🗑️</button>
          </div>
        </div>`).join('');
    }
  }

  /* ==================== VIEW D: TASKS ==================== */
  function renderTasks() {
    const catFilter = document.getElementById('filter-category').value || 'all';
    const prioFilter = document.getElementById('filter-priority').value || 'all';
    const statusFilter = document.getElementById('filter-status').value || 'all';
    const dateFilter = document.getElementById('filter-date').value || 'all';
    const customDate = document.getElementById('filter-custom-date').value;
    const deadlineFilter = document.getElementById('filter-deadline').value || 'all';
    const query = (document.getElementById('filter-search').value || '').trim().toLowerCase();

    // Category Quick Chips
    const chipsEl = document.getElementById('tasks-category-chips');
    chipsEl.innerHTML = `
      <button class="cat-chip ${catFilter === 'all' ? 'active' : ''}" data-quick-cat="all">✨ Tất cả</button>
      ${state.categories.map(c => `
        <button class="cat-chip ${catFilter === c.id ? 'active' : ''}" data-quick-cat="${escapeHtml(c.id)}">
          <span class="cat-dot" style="background:${c.color}"></span>${escapeHtml(c.icon)} ${escapeHtml(c.name)}
        </button>`).join('')}`;

    const today = todayStr();
    const in3 = addDaysStr(today, 3);
    const in7 = addDaysStr(today, 7);

    const filtered = state.tasks.filter(t => {
      if (catFilter !== 'all' && t.categoryId !== catFilter) return false;
      if (prioFilter !== 'all' && t.priority !== prioFilter) return false;
      const effectiveDone = isTaskDoneOnDate(t, today);
      if (statusFilter === 'done' && !effectiveDone) return false;
      if (statusFilter === 'todo' && (t.status !== 'todo' || effectiveDone)) return false;
      if (statusFilter === 'in_progress' && t.status !== 'in_progress') return false;

      if (dateFilter === 'today' && !taskOccursOnDate(t, today)) return false;
      if (dateFilter === 'unscheduled' && t.date) return false;
      if (dateFilter === 'week') {
        if (!t.date && (!t.repeat || t.repeat === 'none')) return false;
        if ((!t.repeat || t.repeat === 'none') && (t.date < today || t.date > in7)) return false;
      }
      if (dateFilter === 'custom' && customDate && !taskOccursOnDate(t, customDate)) return false;

      if (deadlineFilter === 'has' && !t.deadline) return false;
      if (deadlineFilter === 'overdue' && (!t.deadline || t.deadline >= today || t.status === 'done')) return false;
      if (deadlineFilter === 'soon' && (!t.deadline || t.deadline < today || t.deadline > in3 || t.status === 'done')) return false;
      if (deadlineFilter === 'week' && (!t.deadline || t.deadline < today || t.deadline > in7)) return false;

      if (query) {
        const hay = `${t.title} ${t.description || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    }).sort((a, b) => {
      const ad = isTaskDoneOnDate(a, today);
      const bd = isTaskDoneOnDate(b, today);
      if (ad !== bd) return ad ? 1 : -1;
      const pr = { high: 0, medium: 1, low: 2 };
      if (pr[a.priority] !== pr[b.priority]) return pr[a.priority] - pr[b.priority];
      return (a.date || '9999').localeCompare(b.date || '9999');
    });

    document.getElementById('tasks-result-count').textContent = `Hiển thị ${filtered.length} công việc`;

    const listEl = document.getElementById('tasks-list-container');
    if (!filtered.length) {
      listEl.innerHTML = `<div class="card empty-state-soft"><div class="empty-emoji">🌷</div><h3>Không tìm thấy công việc nào phù hợp</h3><p>Hãy thử đặt lại bộ lọc hoặc thêm một công việc mới nhé.</p></div>`;
      return;
    }

    const prioLabel = { high: { t: 'Ưu tiên cao', cls: 'pill-rose' }, medium: { t: 'Trung bình', cls: 'pill-lavender' }, low: { t: 'Nhẹ nhàng', cls: 'pill-mint' } };
    const statusLabel = { todo: 'Chưa làm', in_progress: 'Đang làm', done: 'Hoàn thành' };
    const repeatLabel = { daily: '🔁 Hàng ngày', weekly: '🔁 Hàng tuần', custom: '🔁 Tùy chỉnh' };

    listEl.innerHTML = filtered.map(t => {
      const cat = getCategory(t.categoryId);
      const done = isTaskDoneOnDate(t, today);
      const pr = prioLabel[t.priority] || prioLabel.medium;
      return `
        <div class="task-card ${done ? 'status-done' : ''}" style="border-left-color:${cat.color};">
          <button class="check-circle ${done ? 'checked' : ''}" data-action="toggle-task" data-id="${t.id}" data-date="${today}" aria-label="Đánh dấu xong">✓</button>
          <div class="task-card-main">
            <div class="task-card-title">${escapeHtml(t.title)}</div>
            ${t.description ? `<div class="task-card-desc">${escapeHtml(t.description)}</div>` : ''}
            <div class="task-card-tags">
              <span class="pill" style="background:${hexToSoftBg(cat.color)};">${escapeHtml(cat.icon)} ${escapeHtml(cat.name)}</span>
              <span class="pill ${pr.cls}">${pr.t}</span>
              <span class="pill pill-beige">${done ? 'Hoàn thành' : (statusLabel[t.status] || 'Chưa làm')}</span>
              <span class="muted-text">⏱ ${t.duration || 45} phút</span>
              ${t.date ? `<span class="muted-text">📅 ${formatDateShortVN(t.date)}${t.startTime ? ' · ' + t.startTime : ''}</span>` : `<span class="pill pill-blue">Chưa lên lịch</span>`}
              ${t.deadline ? `<span class="muted-text">🚩 Hạn: ${formatDateShortVN(t.deadline)}</span>` : ''}
              ${t.repeat && t.repeat !== 'none' ? `<span class="muted-text">${repeatLabel[t.repeat]}</span>` : ''}
            </div>
          </div>
          <div class="task-card-actions">
            <button class="btn btn-soft btn-sm" data-action="focus-task" data-id="${t.id}" title="Tập trung">⏳</button>
            <button class="btn btn-soft btn-sm" data-action="reschedule-task" data-id="${t.id}" title="Đổi lịch">📅</button>
            <button class="btn btn-soft btn-sm" data-action="edit-task" data-id="${t.id}" title="Chỉnh sửa">✏️</button>
            <button class="btn btn-danger-soft btn-sm" data-action="delete-task" data-id="${t.id}" title="Xóa">🗑️</button>
          </div>
        </div>`;
    }).join('');
  }

  /* ==================== VIEW E: SMART PLANNER ENGINE ==================== */
  function getUnscheduledCandidates(includeNoDateOnly = true) {
    return state.tasks.filter(t => {
      if (t.status === 'done') return false;
      if (t.repeat && t.repeat !== 'none') return false;
      if (includeNoDateOnly) return !t.date || !t.startTime;
      return true;
    });
  }

  function renderSmartPlannerView() {
    const startInput = document.getElementById('sp-start-date');
    if (!startInput.value) startInput.value = todayStr();

    const includeOnly = document.getElementById('sp-include-nodate-only').checked;
    const waiting = getUnscheduledCandidates(includeOnly);
    document.getElementById('sp-waiting-count').textContent = waiting.length;

    const listEl = document.getElementById('sp-waiting-list');
    if (!waiting.length) {
      listEl.innerHTML = `<p class="muted-text">Tất cả công việc hiện tại đều đã có khung giờ rõ ràng! Bạn có thể thêm việc mới chưa định giờ để dùng gợi ý sắp xếp.</p>`;
    } else {
      listEl.innerHTML = waiting.map(t => {
        const cat = getCategory(t.categoryId);
        return `<span class="waiting-chip"><span class="cat-dot" style="background:${cat.color}"></span>${escapeHtml(t.title)} · ${t.duration || 45}p${t.deadline ? ' · 🚩 ' + formatDateShortVN(t.deadline) : ''}</span>`;
      }).join('');
    }
  }

  function generateSmartPlan() {
    const startDate = document.getElementById('sp-start-date').value || todayStr();
    const spanDays = Number(document.getElementById('sp-days-span').value) || 3;
    const buffer = Number(document.getElementById('sp-buffer').value) || 15;
    const maxDailyChoice = document.getElementById('sp-max-daily').value;
    const protectMeals = document.getElementById('sp-protect-meals').checked;
    const preferEvening = document.getElementById('sp-prefer-evening') ? document.getElementById('sp-prefer-evening').checked : true;
    const keepBreathing = document.getElementById('sp-keep-breathing').checked;
    const includeNoDateOnly = document.getElementById('sp-include-nodate-only').checked;

    const candidates = getUnscheduledCandidates(includeNoDateOnly);
    if (!candidates.length) {
      showToast('Hiện không có công việc nào đang chờ xếp lịch.', 'info');
      return;
    }

    const dayStart = Math.max(timeToMin(state.settings.dayStart) ?? 420, 450); // >= 07:30
    const dayEnd = Math.min(timeToMin(state.settings.dayEnd) ?? 1410, 1410);   // <= 23:30 (free after 21:00)
    const today = todayStr();
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();

    // Prepare mutable day state across candidate days
    const days = [];
    for (let i = 0; i < spanDays; i++) {
      const ds = addDaysStr(startDate, i);
      const energy = state.energyByDate[ds] || 'normal';
      const baseSummary = getDayScheduleSummary(ds);

      const locked = [];
      baseSummary.classes.forEach(c => locked.push({ start: timeToMin(c.startTime), end: timeToMin(c.endTime) }));
      baseSummary.freeBlocks.forEach(fb => locked.push({ start: timeToMin(fb.startTime), end: timeToMin(fb.endTime) }));
      baseSummary.tasks.forEach(t => {
        const s = timeToMin(t.startTime);
        if (s !== null) locked.push({ start: s, end: s + (Number(t.duration) || 45) });
      });
      if (protectMeals) {
        locked.push({ start: 11 * 60 + 30, end: 13 * 60 });      // Lunch 11:30–13:00
        locked.push({ start: 18 * 60, end: 20 * 60 });           // Evening busy 18:00–20:00 (not free)
      }

      const effectiveStart = (ds === today) ? Math.max(dayStart, Math.ceil((nowMin + 20) / 15) * 15) : dayStart;
      const mergedLocked = mergeIntervals(locked.filter(iv => iv.start !== null && iv.end !== null));

      // Compute initial available free minutes
      let initialFree = 0;
      let cur = effectiveStart;
      mergedLocked.forEach(iv => {
        if (iv.end <= effectiveStart || iv.start >= dayEnd) return;
        const s = Math.max(effectiveStart, iv.start);
        const e = Math.min(dayEnd, iv.end);
        if (s > cur) initialFree += (s - cur);
        cur = Math.max(cur, e);
      });
      if (dayEnd > cur) initialFree += (dayEnd - cur);

      const energyCap = energy === 'high' ? 330 : (energy === 'low' ? 150 : 240);
      const chosenCap = maxDailyChoice === 'auto' ? energyCap : Number(maxDailyChoice);
      const breathingCap = keepBreathing ? Math.floor(initialFree * 0.68) : initialFree;
      const maxAddableMin = Math.max(0, Math.min(chosenCap, breathingCap));

      days.push({
        date: ds,
        energy,
        effectiveStart,
        dayEnd,
        locked: mergedLocked,
        addedMin: 0,
        maxAddableMin,
        heavyCount: baseSummary.heavyTaskCount,
        maxHeavy: energy === 'low' ? 1 : 2,
        lastCatId: null,
        catCounts: {}
      });
    }

    // Score candidates: urgency (deadline) > priority > duration
    const prioWeight = { high: 30, medium: 16, low: 6 };
    const scored = candidates.map(t => {
      let score = prioWeight[t.priority] || 15;
      let reason = t.priority === 'high' ? 'Ưu tiên cao' : 'Cân đối thời gian';
      if (t.deadline) {
        const diffDays = Math.round((parseDate(t.deadline) - parseDate(startDate)) / 86400000);
        if (diffDays <= 0) { score += 50; reason = 'Sát hạn nộp'; }
        else if (diffDays <= 2) { score += 35; reason = 'Gần đến hạn'; }
        else if (diffDays <= 5) { score += 18; reason = 'Có hạn trong tuần'; }
      }
      return { task: t, score, reason };
    }).sort((a, b) => b.score - a.score);

    const placements = [];
    const unplaced = [];

    function findSlotInRange(dayObj, duration, rangeStart, rangeEnd) {
      const startBound = Math.max(dayObj.effectiveStart, rangeStart);
      const endBound = Math.min(dayObj.dayEnd, rangeEnd);
      if (startBound + duration > endBound) return null;
      const intervals = mergeIntervals(dayObj.locked);
      let cursor = startBound;
      for (const iv of intervals) {
        if (iv.end <= cursor) continue;
        if (iv.start >= endBound) break;
        const gapEnd = Math.min(iv.start, endBound);
        if (cursor + duration + buffer <= gapEnd || (gapEnd === endBound && cursor + duration <= gapEnd)) {
          return cursor;
        }
        cursor = Math.max(cursor, iv.end + buffer);
      }
      if (cursor + duration <= endBound) {
        return cursor;
      }
      return null;
    }

    function findSlotInDay(dayObj, duration) {
      if (preferEvening) {
        const eveningSlot = findSlotInRange(dayObj, duration, 21 * 60, dayObj.dayEnd);
        if (eveningSlot !== null) return eveningSlot;
      }
      return findSlotInRange(dayObj, duration, dayObj.effectiveStart, dayObj.dayEnd);
    }

    scored.forEach(item => {
      const t = item.task;
      const dur = Math.max(15, Number(t.duration) || 45);
      const isHeavy = t.priority === 'high' || dur >= 90;

      // Pick best suitable day (respecting deadline, energy, category diversity, and load)
      let bestDay = null;
      let bestSlot = null;
      let bestDayScore = -9999;

      for (const dObj of days) {
        if (dObj.addedMin + dur > dObj.maxAddableMin) continue;
        if (isHeavy && dObj.heavyCount >= dObj.maxHeavy) continue;
        const slot = findSlotInDay(dObj, dur);
        if (slot === null) continue;

        let dScore = 100 - (dObj.addedMin / 10);
        if (t.deadline && dObj.date <= t.deadline) dScore += 25;
        if (t.deadline && dObj.date > t.deadline) dScore -= 40;
        if (dObj.lastCatId === t.categoryId) dScore -= 18; // Encourage variety across categories
        dScore -= (dObj.catCounts[t.categoryId] || 0) * 12;
        if (dObj.energy === 'low' && isHeavy) dScore -= 30;
        if (dObj.energy === 'high' && isHeavy) dScore += 15;

        if (dScore > bestDayScore) {
          bestDayScore = dScore;
          bestDay = dObj;
          bestSlot = slot;
        }
      }

      if (bestDay && bestSlot !== null) {
        bestDay.locked.push({ start: bestSlot, end: bestSlot + dur });
        bestDay.addedMin += dur;
        if (isHeavy) bestDay.heavyCount++;
        bestDay.lastCatId = t.categoryId;
        bestDay.catCounts[t.categoryId] = (bestDay.catCounts[t.categoryId] || 0) + 1;

        placements.push({
          taskId: t.id,
          title: t.title,
          categoryId: t.categoryId,
          date: bestDay.date,
          startTime: minToTime(bestSlot),
          endTime: minToTime(bestSlot + dur),
          duration: dur,
          reason: `${item.reason} · Đã chừa ${buffer}p nghỉ`,
          selected: true
        });
      } else {
        unplaced.push({
          taskId: t.id,
          title: t.title,
          duration: dur,
          suggestedDate: addDaysStr(startDate, spanDays)
        });
      }
    });

    currentProposal = { placements, unplaced, startDate, spanDays };
    renderSmartProposal();
  }

  function renderSmartProposal() {
    const emptyEl = document.getElementById('sp-empty-state');
    const contentEl = document.getElementById('sp-proposal-content');

    if (!currentProposal) {
      emptyEl.style.display = 'block';
      contentEl.style.display = 'none';
      return;
    }

    emptyEl.style.display = 'none';
    contentEl.style.display = 'block';

    const { placements, unplaced } = currentProposal;
    // Group placements by date
    const byDate = {};
    placements.forEach((p, idx) => {
      if (!byDate[p.date]) byDate[p.date] = [];
      byDate[p.date].push({ ...p, idx });
    });

    const datesSorted = Object.keys(byDate).sort();
    let html = `
      <div class="card-header">
        <div>
          <h3>✨ Bản xem trước lịch đề xuất (${placements.length} việc)</h3>
          <p class="card-subtitle">Chưa có gì bị thay đổi — hãy xem qua và bỏ chọn nếu muốn giữ lại sau.</p>
        </div>
      </div>`;

    if (!datesSorted.length) {
      html += `<div class="empty-state-soft"><p>Các ngày trong khoảng chọn hiện đã khá đầy để giữ sự thoải mái cho bạn. Hãy thử mở rộng sang 5–7 ngày tới nhé!</p></div>`;
    } else {
      datesSorted.forEach(ds => {
        const list = byDate[ds].sort((a, b) => a.startTime.localeCompare(b.startTime));
        html += `
          <div class="proposal-day-group">
            <div class="proposal-day-title">
              <span>📅 ${formatDateVN(ds, true)}</span>
              <span class="pill pill-mint">${list.length} hoạt động</span>
            </div>
            ${list.map(item => {
              const cat = getCategory(item.categoryId);
              return `
                <label class="proposal-item">
                  <input type="checkbox" data-proposal-idx="${item.idx}" ${item.selected ? 'checked' : ''} />
                  <div style="flex:1; min-width:0;">
                    <div style="font-weight:600;">${escapeHtml(item.title)}</div>
                    <div class="small-hint" style="margin:2px 0 0;">
                      ⏰ <strong>${item.startTime}–${item.endTime}</strong> (${item.duration}p) · ${escapeHtml(cat.icon)} ${escapeHtml(cat.name)} · ${escapeHtml(item.reason)}
                    </div>
                  </div>
                </label>`;
            }).join('')}
          </div>`;
      });
    }

    if (unplaced.length) {
      html += `
        <div class="proposal-overflow-box">
          <strong>🌷 Có ${unplaced.length} việc chưa xếp để tránh làm bạn quá tải:</strong>
          <ul style="margin:8px 0 10px; padding-left:18px;">
            ${unplaced.map(u => `<li><strong>${escapeHtml(u.title)}</strong> (${u.duration}p) — Đề xuất chuyển sang ngày ${formatDateVN(u.suggestedDate)}</li>`).join('')}
          </ul>
          <button class="btn btn-soft btn-sm" id="btn-move-unplaced-later">📅 Chuyển các việc này sang ngày ${formatDateShortVN(unplaced[0].suggestedDate)}</button>
        </div>`;
    }

    html += `
      <div class="proposal-footer-actions">
        <button class="btn btn-soft" id="btn-cancel-proposal">Hủy bản đề xuất</button>
        ${placements.length ? `<button class="btn btn-primary" id="btn-apply-proposal">✅ Xác nhận & Áp dụng vào Lịch</button>` : ''}
      </div>`;

    contentEl.innerHTML = html;

    contentEl.querySelectorAll('[data-proposal-idx]').forEach(cb => {
      cb.addEventListener('change', () => {
        const idx = Number(cb.dataset.proposalIdx);
        if (currentProposal && currentProposal.placements[idx]) {
          currentProposal.placements[idx].selected = cb.checked;
        }
      });
    });

    const cancelBtn = document.getElementById('btn-cancel-proposal');
    if (cancelBtn) cancelBtn.addEventListener('click', () => { currentProposal = null; renderSmartProposal(); });

    const applyBtn = document.getElementById('btn-apply-proposal');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        const chosen = currentProposal.placements.filter(p => p.selected);
        if (!chosen.length) {
          showToast('Bạn chưa chọn hoạt động nào để áp dụng.', 'info');
          return;
        }
        chosen.forEach(p => {
          const task = state.tasks.find(t => t.id === p.taskId);
          if (task) {
            task.date = p.date;
            task.startTime = p.startTime;
          }
        });
        saveState();
        currentProposal = null;
        showToast(`Đã sắp xếp gọn gàng ${chosen.length} công việc vào lịch của bạn ✨`, 'success');
        renderSmartProposal();
        renderAll();
      });
    }

    const moveLaterBtn = document.getElementById('btn-move-unplaced-later');
    if (moveLaterBtn) {
      moveLaterBtn.addEventListener('click', () => {
        unplaced.forEach(u => {
          const task = state.tasks.find(t => t.id === u.taskId);
          if (task) {
            task.date = u.suggestedDate;
            task.startTime = '';
          }
        });
        saveState();
        showToast(`Đã hẹn nhẹ ${unplaced.length} việc sang ngày ${formatDateShortVN(unplaced[0].suggestedDate)}!`, 'success');
        currentProposal.unplaced = [];
        renderSmartProposal();
        renderAll();
      });
    }
  }

  /* ==================== VIEW F: GOALS ==================== */
  function renderGoals() {
    document.querySelectorAll('#goals-period-tabs .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.goalPeriod === goalFilterPeriod);
    });

    const list = state.goals.filter(g => goalFilterPeriod === 'all' || g.period === goalFilterPeriod);
    const gridEl = document.getElementById('goals-grid');

    if (!list.length) {
      gridEl.innerHTML = `<div class="card empty-state-soft" style="grid-column:1/-1;"><div class="empty-emoji">🎯</div><h3>Chưa có mục tiêu nào ở mục này</h3><p>Hãy đặt một mục tiêu nhỏ vừa sức, ví dụ: Học tiếng Anh 30 phút mỗi ngày hoặc Luyện vẽ 2 buổi/tuần.</p></div>`;
      return;
    }

    const periodText = { daily: 'Hàng ngày', weekly: 'Hàng tuần', monthly: 'Hàng tháng' };
    const statusMap = {
      active: { label: 'Đang thực hiện', cls: 'pill-lavender' },
      completed: { label: 'Đã đạt ✨', cls: 'pill-mint' },
      paused: { label: 'Tạm nghỉ', cls: 'pill-beige' }
    };

    gridEl.innerHTML = list.map(g => {
      const cat = getCategory(g.categoryId);
      const pct = Math.min(100, Math.round((g.current / Math.max(1, g.target)) * 100));
      const st = statusMap[g.status] || statusMap.active;
      const stepAmt = g.unit === 'phút' ? 15 : 1;

      return `
        <div class="goal-card">
          <div class="goal-card-top">
            <div>
              <span class="pill" style="background:${hexToSoftBg(cat.color)}; margin-bottom:6px;">${escapeHtml(cat.icon)} ${escapeHtml(cat.name)} · ${periodText[g.period] || ''}</span>
              <div class="goal-card-title">${escapeHtml(g.title)}</div>
            </div>
            <span class="pill ${st.cls}">${st.label}</span>
          </div>

          <div>
            <div class="goal-progress-row">
              <span>${g.current} / ${g.target} ${escapeHtml(g.unit)}</span>
              <span>${pct}%</span>
            </div>
            <div class="progress-track" style="margin-top:6px;">
              <div class="progress-fill" style="width:${pct}%;"></div>
            </div>
            ${g.deadline ? `<div class="small-hint" style="margin-top:6px;">Hạn mục tiêu: ${formatDateVN(g.deadline)}</div>` : ''}
          </div>

          <div class="goal-card-actions">
            <div style="display:flex; gap:6px;">
              <button class="btn btn-soft btn-sm" data-action="goal-step" data-id="${g.id}" data-delta="${-stepAmt}">-${stepAmt}</button>
              <button class="btn btn-primary btn-sm" data-action="goal-step" data-id="${g.id}" data-delta="${stepAmt}">＋${stepAmt} ${escapeHtml(g.unit)}</button>
            </div>
            <div style="display:flex; gap:4px;">
              <button class="icon-btn" data-action="edit-goal" data-id="${g.id}" title="Điều chỉnh mục tiêu">✏️</button>
              <button class="icon-btn" data-action="delete-goal" data-id="${g.id}" title="Xóa">🗑️</button>
            </div>
          </div>
        </div>`;
    }).join('');
  }

  /* ==================== VIEW G: FOCUS MODE (POMODORO) ==================== */
  function renderFocusView() {
    const sel = document.getElementById('focus-task-select');
    const prevVal = sel.value;
    const pendingTasks = state.tasks.filter(t => t.status !== 'done');
    sel.innerHTML = `<option value="">-- Không gắn công việc cụ thể --</option>` +
      pendingTasks.map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.title)} (${t.duration || 45}p)</option>`).join('');
    if (prevVal && [...sel.options].some(o => o.value === prevVal)) sel.value = prevVal;

    updateFocusTaskLabel();
    updateFocusDisplay();

    // Sound toggle label
    document.getElementById('btn-focus-sound').textContent = state.settings.soundEnabled ? '🔔 Âm báo: Bật' : '🔕 Âm báo: Tắt';

    // Today's focus sessions
    const today = todayStr();
    const todaySessions = state.focusSessions.filter(s => s.date === today).reverse();
    const totalMin = todaySessions.reduce((acc, s) => acc + (Number(s.minutes) || 0), 0);
    document.getElementById('focus-today-total').textContent = formatDurationVN(totalMin);

    const listEl = document.getElementById('focus-sessions-list');
    if (!todaySessions.length) {
      listEl.innerHTML = `<p class="muted-text">Chưa có phiên tập trung nào hôm nay. Hãy thử 25 phút nhẹ nhàng nhé!</p>`;
    } else {
      listEl.innerHTML = todaySessions.map(s => `
        <div class="focus-session-row">
          <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(s.taskTitle || 'Phiên tự học')}</span>
          <strong class="pill pill-mint">${s.minutes} phút</strong>
        </div>`).join('');
    }
  }

  function updateFocusTaskLabel() {
    const selId = document.getElementById('focus-task-select').value;
    const custom = document.getElementById('focus-custom-label').value.trim();
    const task = state.tasks.find(t => t.id === selId);
    const label = custom || (task ? task.title : 'Phiên tập trung tự do');
    document.getElementById('focus-active-task-label').textContent = label;
  }

  function updateFocusDisplay() {
    const mins = Math.floor(pomo.remainingSec / 60);
    const secs = pomo.remainingSec % 60;
    document.getElementById('focus-time-display').textContent = `${pad2(mins)}:${pad2(secs)}`;

    const circumference = 2 * Math.PI * 96; // 603.19
    const ratio = pomo.totalSec > 0 ? (pomo.remainingSec / pomo.totalSec) : 0;
    const offset = circumference * (1 - ratio);
    const ring = document.getElementById('focus-ring-progress');
    if (ring) {
      ring.style.strokeDasharray = circumference.toFixed(2);
      ring.style.strokeDashoffset = offset.toFixed(2);
    }

    const badge = document.getElementById('focus-phase-badge');
    if (pomo.phase === 'work') {
      badge.textContent = '🌱 Phiên tập trung';
      badge.classList.remove('is-break');
    } else {
      badge.textContent = '☕ Giờ nghỉ thư giãn';
      badge.classList.add('is-break');
    }

    document.getElementById('btn-focus-start').style.display = (!pomo.running && !pomo.paused) ? 'inline-flex' : 'none';
    document.getElementById('btn-focus-pause').style.display = pomo.running ? 'inline-flex' : 'none';
    document.getElementById('btn-focus-resume').style.display = (!pomo.running && pomo.paused) ? 'inline-flex' : 'none';
  }

  function playGentleChime() {
    if (!state.settings.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + i * 0.16 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.16);
        osc.stop(ctx.currentTime + i * 0.16 + 0.6);
      });
    } catch (_) { /* ignore audio restrictions */ }
  }

  function startFocusTimer() {
    if (pomo.running) return;
    document.getElementById('focus-complete-prompt').style.display = 'none';
    pomo.running = true;
    pomo.paused = false;
    pomo.startedAt = Date.now();
    pomo.endTimestamp = Date.now() + pomo.remainingSec * 1000;
    updateFocusDisplay();

    clearInterval(pomo.intervalId);
    pomo.intervalId = setInterval(() => {
      const left = Math.max(0, Math.round((pomo.endTimestamp - Date.now()) / 1000));
      pomo.remainingSec = left;
      updateFocusDisplay();
      if (left <= 0) {
        completeFocusPhase(false);
      }
    }, 500);
  }

  function pauseFocusTimer() {
    if (!pomo.running) return;
    clearInterval(pomo.intervalId);
    const elapsedNow = Math.max(0, Math.round((Date.now() - pomo.startedAt) / 1000));
    pomo.accumulatedElapsedSec += elapsedNow;
    pomo.running = false;
    pomo.paused = true;
    updateFocusDisplay();
  }

  function resetFocusTimer(phase = 'work') {
    clearInterval(pomo.intervalId);
    pomo.running = false;
    pomo.paused = false;
    pomo.phase = phase;
    pomo.totalSec = (phase === 'work' ? pomo.workMin : pomo.breakMin) * 60;
    pomo.remainingSec = pomo.totalSec;
    pomo.accumulatedElapsedSec = 0;
    pomo.startedAt = null;
    pomo.endTimestamp = null;
    updateFocusDisplay();
  }

  function completeFocusPhase(endedEarly) {
    clearInterval(pomo.intervalId);
    const liveElapsed = pomo.running && pomo.startedAt ? Math.round((Date.now() - pomo.startedAt) / 1000) : 0;
    const totalElapsedSec = endedEarly ? (pomo.accumulatedElapsedSec + liveElapsed) : pomo.totalSec;
    pomo.running = false;
    pomo.paused = false;

    if (pomo.phase === 'work') {
      const recordedMin = Math.max(1, Math.round(totalElapsedSec / 60));
      if (!endedEarly || totalElapsedSec >= 30) {
        const selId = document.getElementById('focus-task-select').value;
        const custom = document.getElementById('focus-custom-label').value.trim();
        const task = state.tasks.find(t => t.id === selId);
        state.focusSessions.push({
          id: uid('fs'),
          date: todayStr(),
          minutes: recordedMin,
          taskId: task ? task.id : '',
          taskTitle: custom || (task ? task.title : 'Phiên tập trung'),
          categoryId: task ? task.categoryId : 'cat_uni',
          createdAt: Date.now()
        });
        saveState();
        playGentleChime();

        const promptEl = document.getElementById('focus-complete-prompt');
        promptEl.style.display = 'block';
        promptEl.innerHTML = `
          <div style="font-weight:700; margin-bottom:6px;">🎉 Tuyệt vời! Đã ghi nhận ${recordedMin} phút tập trung thực tế.</div>
          <p class="muted-text" style="margin-bottom:10px;">Hãy đứng dậy vươn vai hoặc uống nước một chút nhé!</p>
          <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
            ${task ? `<button class="btn btn-primary btn-sm" id="btn-focus-mark-done">✅ Đánh dấu "${escapeHtml(task.title)}" đã xong</button>` : ''}
            <button class="btn btn-soft btn-sm" id="btn-focus-start-break">☕ Bắt đầu ${pomo.breakMin} phút nghỉ</button>
          </div>`;

        const markBtn = document.getElementById('btn-focus-mark-done');
        if (markBtn && task) {
          markBtn.addEventListener('click', () => {
            toggleTaskCompletion(task.id, todayStr());
            promptEl.style.display = 'none';
          });
        }
        document.getElementById('btn-focus-start-break').addEventListener('click', () => {
          promptEl.style.display = 'none';
          resetFocusTimer('break');
          startFocusTimer();
        });
        renderFocusView();
      } else {
        showToast('Phiên ngắn hơn 30 giây nên chưa cần ghi nhận nhé.', 'info');
      }
      resetFocusTimer('work');
    } else {
      playGentleChime();
      showToast('Hết giờ nghỉ rồi — sẵn sàng cho phiên tập trung mới khi bạn muốn nhé ✨', 'success');
      resetFocusTimer('work');
    }
  }

  /* ==================== VIEW H: HABIT TRACKER ==================== */
  function renderHabits() {
    document.querySelectorAll('#habit-range-switcher .seg-btn').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.habitRange) === habitRangeDays);
    });

    const today = todayStr();
    const dates = [];
    for (let i = habitRangeDays - 1; i >= 0; i--) {
      dates.push(addDaysStr(habitEndDate, -i));
    }

    document.getElementById('habit-period-title').textContent =
      `${formatDateShortVN(dates[0])} – ${formatDateShortVN(dates[dates.length - 1])}`;

    // Gentle encouragement banner (never shames missed days)
    let totalChecksInPeriod = 0;
    state.habits.forEach(h => {
      dates.forEach(ds => {
        if (Array.isArray(h.completedDates) && h.completedDates.includes(ds)) totalChecksInPeriod++;
      });
    });
    const encEl = document.getElementById('habit-encouragement');
    encEl.className = 'gentle-banner mint';
    encEl.innerHTML = totalChecksInPeriod > 0
      ? `<span>🌱 Trong ${habitRangeDays} ngày này, bạn đã ghi nhận <strong>${totalChecksInPeriod} lần</strong> duy trì thói quen tốt — mỗi dấu tick nhỏ đều đáng trân trọng!</span>`
      : `<span>🌱 Chưa có dấu tick nào trong khoảng ngày này — không sao cả, chỉ cần chọn 1 thói quen dễ nhất cho hôm nay thôi nhé!</span>`;

    const wrap = document.getElementById('habit-tracker-table');
    if (!state.habits.length) {
      wrap.innerHTML = `<div class="empty-state-soft"><div class="empty-emoji">🌱</div><h3>Chưa có thói quen nào</h3><p>Thêm những thói quen nhỏ như Học tiếng Anh, Đọc sách, Ngủ đúng giờ để theo dõi nhẹ nhàng mỗi ngày.</p></div>`;
      return;
    }

    const headCells = dates.map(ds => {
      const d = parseDate(ds);
      return `<th class="${ds === today ? 'is-today' : ''}"><div>${WEEKDAY_SHORT[d.getDay()]}</div><div>${d.getDate()}/${d.getMonth() + 1}</div></th>`;
    }).join('');

    const rows = state.habits.map(h => {
      const completed = Array.isArray(h.completedDates) ? h.completedDates : [];
      const countInRange = dates.filter(ds => completed.includes(ds)).length;
      const cells = dates.map(ds => {
        const checked = completed.includes(ds);
        return `
          <td>
            <button class="habit-check-btn ${checked ? 'checked' : ''}" style="${checked ? 'background:' + (h.color || 'var(--mint)') + ';' : ''}" data-action="toggle-habit" data-id="${h.id}" data-date="${ds}" aria-label="${escapeHtml(h.name)} ${ds}">
              ${checked ? '✓' : ''}
            </button>
          </td>`;
      }).join('');

      return `
        <tr class="habit-row">
          <td>
            <div class="habit-name-cell">
              <span style="font-weight:600;">${escapeHtml(h.icon || '🌿')} ${escapeHtml(h.name)}</span>
              <button class="icon-btn" style="width:28px;height:28px;font-size:.8rem;" data-action="edit-habit" data-id="${h.id}" title="Sửa thói quen">✏️</button>
            </div>
          </td>
          ${cells}
          <td><span class="pill pill-mint">${countInRange}/${habitRangeDays} ngày</span></td>
        </tr>`;
    }).join('');

    wrap.innerHTML = `
      <table class="habit-table">
        <thead>
          <tr>
            <th>Thói quen</th>
            ${headCells}
            <th>Hoàn thành</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  /* ==================== VIEW I: WEEKLY & MONTHLY REVIEW ==================== */
  function renderReview() {
    document.querySelectorAll('#review-mode-switcher .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.reviewMode === reviewMode);
    });

    const dates = [];
    let periodLabel = '';
    if (reviewMode === 'week') {
      const mon = getMondayOfWeek(reviewCursorDate);
      for (let i = 0; i < 7; i++) dates.push(addDaysStr(mon, i));
      periodLabel = `Tuần ${formatDateShortVN(dates[0])} – ${formatDateShortVN(dates[6])}`;
    } else {
      const d = parseDate(reviewCursorDate);
      const y = d.getFullYear();
      const m = d.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        dates.push(formatDate(new Date(y, m, day)));
      }
      periodLabel = `Tháng ${m + 1}, ${y}`;
    }
    document.getElementById('review-period-label').textContent = periodLabel;

    let totalStudyMin = 0;
    let totalDoneTasks = 0;
    let totalPendingTasks = 0;
    const catMinutes = {};
    const dailyStats = [];
    const overloadedDays = [];

    dates.forEach(ds => {
      const sum = getDayScheduleSummary(ds);
      const studyMin = getStudyMinutesForDate(ds);
      // Include fixed classes in study minutes for that date if date <= today
      let classMin = 0;
      if (ds <= todayStr()) {
        sum.classes.forEach(c => {
          const s = timeToMin(c.startTime);
          const e = timeToMin(c.endTime);
          if (s !== null && e !== null && e > s) classMin += (e - s);
        });
      }
      totalStudyMin += studyMin + classMin;
      if (classMin > 0) {
        catMinutes['cat_uni'] = (catMinutes['cat_uni'] || 0) + classMin;
      }

      const loggedIds = new Set(state.focusSessions.filter(fs => fs.date === ds && fs.taskId).map(fs => fs.taskId));
      state.focusSessions.filter(fs => fs.date === ds).forEach(fs => {
        const cid = fs.categoryId || 'cat_uni';
        catMinutes[cid] = (catMinutes[cid] || 0) + (Number(fs.minutes) || 0);
      });

      sum.tasks.forEach(t => {
        if (t._isDone) {
          totalDoneTasks++;
          if (!loggedIds.has(t.id)) {
            catMinutes[t.categoryId] = (catMinutes[t.categoryId] || 0) + (Number(t.duration) || 30);
          }
        } else {
          totalPendingTasks++;
        }
      });

      const dayTotalHours = Number(((studyMin + classMin) / 60).toFixed(1));
      dailyStats.push({
        date: ds,
        label: reviewMode === 'week' ? WEEKDAY_SHORT[parseDate(ds).getDay()] : String(parseDate(ds).getDate()),
        hours: dayTotalHours,
        scheduledHours: Number((sum.scheduledWorkMin / 60).toFixed(1)),
        isOverloaded: sum.isOverloaded
      });

      if (sum.isOverloaded) {
        overloadedDays.push({ date: ds, scheduledMin: sum.scheduledWorkMin, freeMin: sum.freeMinutes });
      }
    });

    const achievedGoals = state.goals.filter(g => g.status === 'completed' || g.current >= g.target).length;
    const catEntries = Object.entries(catMinutes)
      .map(([cid, mins]) => ({ cat: getCategory(cid), mins }))
      .filter(x => x.mins > 0)
      .sort((a, b) => b.mins - a.mins);
    const topCat = catEntries[0] || null;

    // Top Summary Cards
    document.getElementById('review-stats-grid').innerHTML = `
      <div class="stat-card stat-lavender">
        <div class="stat-icon">📚</div>
        <div class="stat-info">
          <span class="stat-label">Tổng thời gian học</span>
          <strong class="stat-value">${formatDurationVN(totalStudyMin)}</strong>
          <span class="stat-hint">Học trên lớp, tự học & Pomodoro</span>
        </div>
      </div>
      <div class="stat-card stat-mint">
        <div class="stat-icon">✅</div>
        <div class="stat-info">
          <span class="stat-label">Nhiệm vụ hoàn thành</span>
          <strong class="stat-value">${totalDoneTasks}</strong>
          <span class="stat-hint">Còn ${totalPendingTasks} việc chưa xong</span>
        </div>
      </div>
      <div class="stat-card stat-pink">
        <div class="stat-icon">🎯</div>
        <div class="stat-info">
          <span class="stat-label">Mục tiêu đạt được</span>
          <strong class="stat-value">${achievedGoals} / ${state.goals.length}</strong>
          <span class="stat-hint">Trên tổng số mục tiêu</span>
        </div>
      </div>
      <div class="stat-card stat-blue">
        <div class="stat-icon">⭐</div>
        <div class="stat-info">
          <span class="stat-label">Nhóm nổi bật nhất</span>
          <strong class="stat-value" style="font-size:1.05rem;">${topCat ? escapeHtml(topCat.cat.name) : 'Chưa có'}</strong>
          <span class="stat-hint">${topCat ? formatDurationVN(topCat.mins) : 'Hoàn thành việc để xem'}</span>
        </div>
      </div>`;

    // Render SVG Bar Chart (Scheduled / Active hours per day)
    renderReviewBarChart(dailyStats);

    // Render SVG Donut Chart (Category distribution)
    document.getElementById('review-top-cat-badge').textContent = topCat ? `Nhiều nhất: ${topCat.cat.name}` : '';
    renderReviewDonutChart(catEntries);

    // Data-backed positive insights (STRICTLY grounded in actual computed data)
    const insights = [];
    if (totalStudyMin > 0) {
      insights.push(`📚 Bạn đã dành tổng cộng <strong>${formatDurationVN(totalStudyMin)}</strong> cho việc học trong ${reviewMode === 'week' ? 'tuần' : 'tháng'} này.`);
    }
    if (totalDoneTasks > 0) {
      insights.push(`✅ Bạn đã hoàn thành <strong>${totalDoneTasks} nhiệm vụ</strong>${totalPendingTasks > 0 ? ` (còn ${totalPendingTasks} việc có thể sắp xếp lại linh hoạt)` : ' — hoàn tất toàn bộ danh sách trong kỳ!'}.`);
    }
    if (topCat) {
      insights.push(`✨ Nhóm được bạn dành nhiều thời gian nhất là <strong>${escapeHtml(topCat.cat.icon)} ${escapeHtml(topCat.cat.name)}</strong> với <strong>${formatDurationVN(topCat.mins)}</strong>.`);
    }
    if (achievedGoals > 0) {
      insights.push(`🎯 Bạn đã đạt <strong>${achievedGoals}/${state.goals.length}</strong> mục tiêu hiện tại — từng bước tiến đều rất đáng ghi nhận!`);
    }
    if (overloadedDays.length === 0) {
      insights.push(`🍃 Trong ${reviewMode === 'week' ? 'tuần' : 'tháng'} này chưa có ngày nào vượt ngưỡng quá tải — lịch trình của bạn giữ được nhịp độ khá thoải mái.`);
    } else {
      insights.push(`⚖️ Có <strong>${overloadedDays.length} ngày</strong> lịch trình khá dày. Bạn có thể dùng <em>Gợi ý sắp xếp lịch</em> để chia đều sang những ngày còn nhiều giờ trống.`);
    }
    if (totalStudyMin === 0 && totalDoneTasks === 0) {
      insights.length = 0;
      insights.push(`🌱 Chưa có dữ liệu hoàn thành nào được ghi nhận trong khoảng thời gian này. Hãy bắt đầu từ một nhiệm vụ nhỏ hoặc một phiên Pomodoro 25 phút nhé!`);
    }
    document.getElementById('review-insights-list').innerHTML = insights.map(i => `<li>${i}</li>`).join('');

    // Overloaded days panel
    const ovEl = document.getElementById('review-overload-days');
    if (!overloadedDays.length) {
      ovEl.innerHTML = `<div class="gentle-banner mint" style="margin-top:12px;">✨ Không có ngày nào bị quá tải trong giai đoạn này!</div>`;
    } else {
      ovEl.innerHTML = `<div style="display:flex; flex-direction:column; gap:8px; margin-top:12px;">` +
        overloadedDays.map(od => `
          <div class="focus-session-row">
            <span>📅 ${formatDateVN(od.date, true)}</span>
            <span class="pill pill-rose">Xếp ${formatDurationVN(od.scheduledMin)} · Trống ${formatDurationVN(od.freeMin)}</span>
          </div>`).join('') + `</div>`;
    }
  }

  function renderReviewBarChart(dailyStats) {
    const container = document.getElementById('review-bar-chart');
    const maxVal = Math.max(4, ...dailyStats.map(d => Math.max(d.hours, d.scheduledHours)));
    const count = dailyStats.length;
    const svgW = Math.max(360, count * (reviewMode === 'week' ? 68 : 26));
    const svgH = 220;
    const padTop = 20, padBottom = 34, padLeft = 30, padRight = 12;
    const plotH = svgH - padTop - padBottom;
    const plotW = svgW - padLeft - padRight;
    const step = plotW / count;
    const barW = Math.max(10, Math.min(34, step * 0.56));

    let bars = '';
    for (let g = 0; g <= 4; g++) {
      const y = padTop + (plotH * g) / 4;
      const val = ((maxVal * (4 - g)) / 4).toFixed(1).replace('.0', '');
      bars += `<line x1="${padLeft}" y1="${y}" x2="${svgW - padRight}" y2="${y}" stroke="var(--border-color)" stroke-dasharray="3 3" />`;
      bars += `<text x="${padLeft - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="var(--text-muted)">${val}g</text>`;
    }

    dailyStats.forEach((d, idx) => {
      const xCenter = padLeft + step * idx + step / 2;
      const val = Math.max(d.hours, d.scheduledHours);
      const h = (val / maxVal) * plotH;
      const y = padTop + plotH - h;
      const fill = d.isOverloaded ? '#e598ad' : '#7ab4eb';

      bars += `<rect x="${xCenter - barW / 2}" y="${y}" width="${barW}" height="${Math.max(2, h)}" rx="6" fill="${fill}">
        <title>${formatDateVN(d.date)}: Lên lịch ${d.scheduledHours}g · Hoàn thành/Học ${d.hours}g</title>
      </rect>`;
      if (reviewMode === 'week' && val > 0) {
        bars += `<text x="${xCenter}" y="${y - 5}" text-anchor="middle" font-size="10" font-weight="600" fill="var(--text-secondary)">${val}g</text>`;
      }
      if (reviewMode === 'week' || idx % 2 === 0) {
        bars += `<text x="${xCenter}" y="${svgH - 12}" text-anchor="middle" font-size="10" fill="var(--text-muted)">${d.label}</text>`;
      }
    });

    container.innerHTML = `<svg class="bar-chart-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="Biểu đồ cột thời gian theo ngày">${bars}</svg>`;
  }

  function renderReviewDonutChart(catEntries) {
    const container = document.getElementById('review-donut-chart');
    const total = catEntries.reduce((s, e) => s + e.mins, 0);
    if (!total) {
      container.innerHTML = `<div class="empty-state-soft"><p>Chưa có thời gian phân bổ theo nhóm trong kỳ này.</p></div>`;
      return;
    }

    const r = 70;
    const cx = 92, cy = 92;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    const slices = catEntries.map(e => {
      const frac = e.mins / total;
      const dash = frac * circ;
      const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${e.cat.color}" stroke-width="24" stroke-dasharray="${dash.toFixed(2)} ${(circ - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${escapeHtml(e.cat.name)}: ${formatDurationVN(e.mins)}</title></circle>`;
      offset += dash;
      return el;
    }).join('');

    const legend = catEntries.map(e => {
      const pct = Math.round((e.mins / total) * 100);
      return `
        <div class="legend-item">
          <div class="legend-left">
            <span class="cat-dot" style="background:${e.cat.color}; width:11px; height:11px;"></span>
            <span>${escapeHtml(e.cat.icon)} ${escapeHtml(e.cat.name)}</span>
          </div>
          <strong>${formatDurationVN(e.mins)} (${pct}%)</strong>
        </div>`;
    }).join('');

    container.innerHTML = `
      <svg class="donut-svg" viewBox="0 0 184 184" role="img" aria-label="Biểu đồ tròn nhóm hoạt động">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--bg-subtle)" stroke-width="24" />
        ${slices}
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--text-main)">${formatDurationVN(total)}</text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10" fill="var(--text-muted)">Tổng ghi nhận</text>
      </svg>
      <div class="donut-legend">${legend}</div>`;
  }

  /* ==================== MODAL OPENERS & FORM HANDLERS ==================== */
  function openQuickAddModal(prefillDate = '', prefillTime = '') {
    populateCategorySelects();
    document.getElementById('form-quick-add').reset();
    document.getElementById('qa-duration').value = 45;
    document.getElementById('qa-date').value = prefillDate || '';
    document.getElementById('qa-time').value = prefillTime || '';
    openModal('modal-quick-add');
    setTimeout(() => document.getElementById('qa-title').focus(), 60);
  }

  function openTaskModal(taskId = null, prefill = {}) {
    populateCategorySelects();
    const form = document.getElementById('form-task');
    form.reset();
    document.getElementById('task-id').value = '';
    document.getElementById('task-custom-days-wrap').style.display = 'none';
    document.querySelectorAll('#task-custom-days input').forEach(cb => cb.checked = false);

    const delBtn = document.getElementById('btn-delete-task-modal');
    if (taskId) {
      const t = state.tasks.find(x => x.id === taskId);
      if (!t) return;
      document.getElementById('task-modal-title').textContent = '✏️ Chỉnh sửa công việc';
      document.getElementById('task-id').value = t.id;
      document.getElementById('task-title').value = t.title;
      document.getElementById('task-desc').value = t.description || '';
      document.getElementById('task-category').value = t.categoryId || state.categories[0]?.id;
      document.getElementById('task-priority').value = t.priority || 'medium';
      document.getElementById('task-date').value = t.date || '';
      document.getElementById('task-deadline').value = t.deadline || '';
      document.getElementById('task-time').value = t.startTime || '';
      document.getElementById('task-duration').value = t.duration || 60;
      document.getElementById('task-status').value = t.status || 'todo';
      document.getElementById('task-repeat').value = t.repeat || 'none';
      document.getElementById('task-reminder').value = String(t.reminder ?? 15);
      if (t.repeat === 'custom') {
        document.getElementById('task-custom-days-wrap').style.display = 'block';
        (t.customDays || []).forEach(day => {
          const cb = document.querySelector(`#task-custom-days input[value="${day}"]`);
          if (cb) cb.checked = true;
        });
      }
      delBtn.style.display = 'inline-flex';
    } else {
      document.getElementById('task-modal-title').textContent = '📝 Thêm công việc mới';
      document.getElementById('task-duration').value = prefill.duration || 60;
      document.getElementById('task-date').value = prefill.date || '';
      document.getElementById('task-time').value = prefill.startTime || '';
      if (prefill.title) document.getElementById('task-title').value = prefill.title;
      if (prefill.categoryId) document.getElementById('task-category').value = prefill.categoryId;
      delBtn.style.display = 'none';
    }
    openModal('modal-task');
  }

  function openClassModal(classId = null) {
    const form = document.getElementById('form-class');
    form.reset();
    document.getElementById('class-id').value = '';
    const delBtn = document.getElementById('btn-delete-class-modal');

    if (classId) {
      const c = state.timetable.find(x => x.id === classId);
      if (!c) return;
      document.getElementById('class-modal-title').textContent = '✏️ Chỉnh sửa môn học';
      document.getElementById('class-id').value = c.id;
      document.getElementById('class-name').value = c.name;
      document.getElementById('class-day').value = String(c.dayOfWeek);
      document.getElementById('class-room').value = c.room || '';
      document.getElementById('class-start').value = c.startTime;
      document.getElementById('class-end').value = c.endTime;
      document.getElementById('class-start-date').value = c.startDate || todayStr();
      document.getElementById('class-end-date').value = c.endDate || addDaysStr(todayStr(), 120);
      document.getElementById('class-color').value = c.color || '#CBE6FA';
      document.getElementById('class-weekly').checked = c.weekly !== false;
      delBtn.style.display = 'inline-flex';
    } else {
      document.getElementById('class-modal-title').textContent = '🎓 Thêm môn học vào thời khóa biểu';
      document.getElementById('class-start-date').value = todayStr();
      document.getElementById('class-end-date').value = addDaysStr(todayStr(), 120);
      document.getElementById('class-weekly').checked = true;
      delBtn.style.display = 'none';
    }
    openModal('modal-class');
  }

  function openFreeTimeModal(freeId = null, prefillDate = '') {
    const form = document.getElementById('form-free-time');
    form.reset();
    document.getElementById('free-id').value = '';
    const delBtn = document.getElementById('btn-delete-free-modal');

    if (freeId) {
      const fb = state.freeBlocks.find(x => x.id === freeId);
      if (!fb) return;
      document.getElementById('free-time-title').textContent = '✏️ Sửa Thời gian tự do';
      document.getElementById('free-id').value = fb.id;
      document.getElementById('free-label').value = fb.label;
      document.getElementById('free-start').value = fb.startTime;
      document.getElementById('free-end').value = fb.endTime;
      document.getElementById('free-repeat').value = fb.repeat || 'once';
      document.getElementById('free-date').value = fb.date || todayStr();
      delBtn.style.display = 'inline-flex';
    } else {
      document.getElementById('free-time-title').textContent = '🍃 Đánh dấu Thời gian tự do';
      document.getElementById('free-date').value = prefillDate || calCursorDate || todayStr();
      delBtn.style.display = 'none';
    }
    toggleFreeDateVisibility();
    openModal('modal-free-time');
  }

  function toggleFreeDateVisibility() {
    const rep = document.getElementById('free-repeat').value;
    document.getElementById('free-date-wrap').style.display = rep === 'daily' ? 'none' : 'block';
  }

  function openCategoryManager() {
    renderCategoryManagerList();
    resetCategoryForm();
    openModal('modal-categories');
  }

  function renderCategoryManagerList() {
    const el = document.getElementById('categories-manage-list');
    el.innerHTML = state.categories.map(c => `
      <div class="cat-manage-row">
        <div style="display:flex; align-items:center; gap:9px;">
          <span class="cat-dot" style="background:${c.color}; width:14px; height:14px;"></span>
          <strong>${escapeHtml(c.icon)} ${escapeHtml(c.name)}</strong>
          ${c.isStudy ? '<span class="pill pill-lavender">Học tập</span>' : ''}
        </div>
        <div class="item-actions">
          <button class="btn btn-soft btn-sm" data-action="edit-cat" data-id="${c.id}">Sửa</button>
          ${state.categories.length > 1 ? `<button class="btn btn-danger-soft btn-sm" data-action="delete-cat" data-id="${c.id}">Xóa</button>` : ''}
        </div>
      </div>`).join('');
  }

  function resetCategoryForm() {
    document.getElementById('cat-form-heading').textContent = 'Thêm nhóm mới';
    document.getElementById('cat-edit-id').value = '';
    document.getElementById('cat-icon').value = '🌷';
    document.getElementById('cat-name').value = '';
    document.getElementById('cat-color').value = '#F7C6D9';
    document.getElementById('cat-is-study').checked = false;
    document.getElementById('btn-cat-cancel-edit').style.display = 'none';
  }

  function openGoalModal(goalId = null) {
    populateCategorySelects();
    const form = document.getElementById('form-goal');
    form.reset();
    document.getElementById('goal-id').value = '';
    const delBtn = document.getElementById('btn-delete-goal-modal');

    if (goalId) {
      const g = state.goals.find(x => x.id === goalId);
      if (!g) return;
      document.getElementById('goal-modal-title').textContent = '✏️ Điều chỉnh mục tiêu';
      document.getElementById('goal-id').value = g.id;
      document.getElementById('goal-title').value = g.title;
      document.getElementById('goal-category').value = g.categoryId;
      document.getElementById('goal-period').value = g.period;
      document.getElementById('goal-target').value = g.target;
      document.getElementById('goal-unit').value = g.unit;
      document.getElementById('goal-current').value = g.current;
      document.getElementById('goal-deadline').value = g.deadline || '';
      document.getElementById('goal-status').value = g.status || 'active';
      delBtn.style.display = 'inline-flex';
    } else {
      document.getElementById('goal-modal-title').textContent = '🎯 Tạo mục tiêu mới';
      document.getElementById('goal-target').value = 5;
      document.getElementById('goal-current').value = 0;
      delBtn.style.display = 'none';
    }
    openModal('modal-goal');
  }

  function openHabitModal(habitId = null) {
    const form = document.getElementById('form-habit');
    form.reset();
    document.getElementById('habit-id').value = '';
    const delBtn = document.getElementById('btn-delete-habit-modal');

    if (habitId) {
      const h = state.habits.find(x => x.id === habitId);
      if (!h) return;
      document.getElementById('habit-modal-title').textContent = '✏️ Chỉnh sửa thói quen';
      document.getElementById('habit-id').value = h.id;
      document.getElementById('habit-icon').value = h.icon || '🌿';
      document.getElementById('habit-name').value = h.name;
      document.getElementById('habit-color').value = h.color || '#C8EFE0';
      delBtn.style.display = 'inline-flex';
    } else {
      document.getElementById('habit-modal-title').textContent = '🌱 Thêm thói quen mới';
      delBtn.style.display = 'none';
    }
    openModal('modal-habit');
  }

  function openRescheduleModal(taskId) {
    const t = state.tasks.find(x => x.id === taskId);
    if (!t) return;
    document.getElementById('resched-task-id').value = t.id;
    document.getElementById('resched-task-name').textContent = `Công việc: "${t.title}"`;
    document.getElementById('resched-date').value = t.date && t.date >= todayStr() ? t.date : addDaysStr(todayStr(), 1);
    document.getElementById('resched-time').value = t.startTime || '';
    openModal('modal-reschedule');
  }

  function openMissedTasksModal() {
    renderMissedTasksList();
    openModal('modal-missed');
  }

  function renderMissedTasksList() {
    const list = getMissedTasks();
    const el = document.getElementById('missed-tasks-list');
    if (!list.length) {
      el.innerHTML = `<div class="empty-state-soft"><div class="empty-emoji">🌸</div><h3>Không còn việc nào bị bỏ lỡ!</h3><p>Mọi thứ đều đã được sắp xếp nhẹ nhàng.</p></div>`;
      return;
    }
    el.innerHTML = list.map(t => {
      const cat = getCategory(t.categoryId);
      return `
        <div class="missed-card">
          <div style="font-weight:700;">${escapeHtml(t.title)}</div>
          <div class="small-hint">Ngày cũ: ${formatDateVN(t.date)} · ${escapeHtml(cat.icon)} ${escapeHtml(cat.name)} · ${t.duration || 45} phút</div>
          <div class="missed-actions">
            <button class="btn btn-primary btn-sm" data-action="missed-resched" data-id="${t.id}">📅 Chuyển ngày khác</button>
            <button class="btn btn-soft btn-sm" data-action="missed-unsched" data-id="${t.id}">📋 Để chưa lên lịch</button>
            <button class="btn btn-soft btn-sm" data-action="missed-skip" data-id="${t.id}">🌿 Bỏ qua lần này</button>
            <button class="btn btn-danger-soft btn-sm" data-action="missed-delete" data-id="${t.id}">🗑️ Xóa</button>
          </div>
        </div>`;
    }).join('');
  }

  /* ==================== DATA, SYNC & NOTIFICATIONS ==================== */
  function openDataModal() {
    document.getElementById('setting-user-name').value = state.settings.userName || '';
    document.getElementById('sync-code-textarea').value = '';
    updateNotifStatusUI();
    openModal('modal-data');
  }

  function updateNotifStatusUI() {
    const el = document.getElementById('notif-status-text');
    const btn = document.getElementById('btn-request-notif');
    if (!('Notification' in window)) {
      el.textContent = 'Trình duyệt này không hỗ trợ thông báo hệ thống — ứng dụng vẫn nhắc bằng thông báo nhẹ trong trang bình thường.';
      btn.disabled = true;
      return;
    }
    if (Notification.permission === 'granted') {
      el.textContent = 'Trạng thái thông báo: Đã bật ✅ (Sẽ nhắc trước giờ bắt đầu theo từng công việc).';
      btn.textContent = '✅ Đã bật thông báo';
    } else if (Notification.permission === 'denied') {
      el.textContent = 'Trạng thái thông báo: Đang bị chặn trong trình duyệt. Nhắc nhở trong trang vẫn hoạt động bình thường.';
      btn.textContent = '🔕 Đang bị chặn';
    } else {
      el.textContent = 'Trạng thái thông báo: Chưa cấp quyền. Bạn có thể bật hoặc bỏ qua tùy thích.';
      btn.textContent = '🔔 Bật thông báo trình duyệt';
    }
  }

  function exportBackupJSON() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-little-planner-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống file sao lưu JSON ✅', 'success');
  }

  async function shareBackupFile() {
    const jsonStr = JSON.stringify(state, null, 2);
    const filename = `my-little-planner-${todayStr()}.json`;
    try {
      const file = new File([jsonStr], filename, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Sao lưu My Little Planner',
          text: 'File đồng bộ lịch học & cuộc sống từ My Little Planner',
          files: [file]
        });
        showToast('Đã chia sẻ file sao lưu thành công!', 'success');
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    exportBackupJSON();
    showToast('Mẹo: Hãy gửi file .json vừa tải qua Zalo "Cloud của tôi" để mở trên thiết bị kia nhé!', 'info', 4800);
  }

  function encodeSyncCode(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach(b => binary += String.fromCharCode(b));
    return 'MLP1:' + btoa(binary);
  }

  function decodeSyncCode(code) {
    const trimmed = code.trim();
    if (!trimmed.startsWith('MLP1:')) throw new Error('Mã đồng bộ không đúng định dạng MLP1.');
    const binary = atob(trimmed.slice(5));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  function importStateFromObject(parsed) {
    if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.tasks) && !Array.isArray(parsed.timetable))) {
      showToast('Dữ liệu nhập vào không hợp lệ.', 'warning');
      return;
    }
    state = normalizeState(parsed);
    saveState();
    applyTheme(state.settings.theme || 'light');
    renderAll();
    closeModal('modal-data');
    showToast('Đã nhập và đồng bộ dữ liệu thành công ✨', 'success');
  }

  /* ==================== REMINDER ENGINE ==================== */
  function checkReminders() {
    const today = todayStr();
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const notify = (key, title, body) => {
      if (firedReminders[key]) return;
      firedReminders[key] = true;
      showToast(`🔔 ${title}: ${body}`, 'reminder', 6500);
      playGentleChime();
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(`My Little Planner · ${title}`, { body });
        } catch (_) { /* ignore */ }
      }
    };

    // Tasks with reminder
    getTasksForDate(today).forEach(t => {
      if (t._isDone || !t.startTime) return;
      const lead = Number(t.reminder) || 0;
      if (lead <= 0) return;
      const startM = timeToMin(t.startTime);
      if (startM === null) return;
      const diff = startM - nowMin;
      if (diff > 0 && diff <= lead) {
        notify(`task_${t.id}_${today}_${lead}`, `Sắp đến giờ (${t.startTime})`, `${t.title} bắt đầu sau khoảng ${diff} phút.`);
      }
    });

    // Timetable classes (default 15 min reminder)
    getClassesForDate(today).forEach(c => {
      const startM = timeToMin(c.startTime);
      if (startM === null) return;
      const diff = startM - nowMin;
      if (diff > 0 && diff <= 15) {
        notify(`class_${c.id}_${today}`, `Sắp vào lớp (${c.startTime})`, `${c.name}${c.room ? ' tại ' + c.room : ''} sau ${diff} phút.`);
      }
    });
  }

  /* ==================== GLOBAL EVENT BINDINGS ==================== */
  function bindEvents() {
    // Sidebar & Mobile navigation
    document.querySelectorAll('#sidebar-nav .nav-item, #mobile-bottom-nav .bottom-nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.getElementById('btn-open-sidebar').addEventListener('click', openSidebarDrawer);
    document.getElementById('btn-close-sidebar').addEventListener('click', closeSidebarDrawer);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeSidebarDrawer);

    // Theme toggles
    const toggleTheme = () => applyTheme(state.settings.theme === 'dark' ? 'light' : 'dark');
    document.getElementById('btn-toggle-theme').addEventListener('click', toggleTheme);
    document.getElementById('btn-mobile-theme').addEventListener('click', toggleTheme);

    // Quick add & guide & data modals
    document.getElementById('btn-sidebar-quick-add').addEventListener('click', () => openQuickAddModal(todayStr()));
    document.getElementById('btn-mobile-quick-add').addEventListener('click', () => openQuickAddModal(todayStr()));
    document.getElementById('btn-dash-add-task').addEventListener('click', () => openTaskModal(null, { date: todayStr() }));
    document.getElementById('btn-dash-free-time').addEventListener('click', () => openFreeTimeModal(null, todayStr()));
    document.getElementById('btn-open-data-modal').addEventListener('click', openDataModal);
    document.getElementById('btn-mobile-sync').addEventListener('click', openDataModal);
    document.getElementById('btn-open-guide').addEventListener('click', () => openModal('modal-guide'));

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', e => {
        if (e.target === overlay) closeModal(overlay.id);
      });
    });

    // Confirm modal
    document.getElementById('btn-confirm-cancel').addEventListener('click', () => {
      confirmCallback = null;
      closeModal('modal-confirm');
    });
    document.getElementById('btn-confirm-ok').addEventListener('click', () => {
      const fn = confirmCallback;
      confirmCallback = null;
      closeModal('modal-confirm');
      if (typeof fn === 'function') fn();
    });

    // Dashboard energy pills & inline quick add
    document.querySelectorAll('#dash-energy-pills .energy-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.energyByDate[todayStr()] = btn.dataset.energy;
        saveState();
        renderDashboard();
      });
    });

    document.getElementById('dash-quick-form').addEventListener('submit', e => {
      e.preventDefault();
      const titleInput = document.getElementById('dash-quick-title');
      const title = titleInput.value.trim();
      if (!title) return;
      state.tasks.push({
        id: uid('t'),
        title,
        description: '',
        categoryId: document.getElementById('dash-quick-category').value || state.categories[0].id,
        date: todayStr(),
        deadline: '',
        startTime: '',
        duration: 45,
        priority: 'medium',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      });
      titleInput.value = '';
      saveState();
      showToast('Đã thêm nhanh công việc cho hôm nay ✨', 'success');
      renderAll();
    });

    // Calendar toolbar controls
    document.getElementById('btn-cal-smart-shortcut').addEventListener('click', () => switchView('smart-planner'));
    document.getElementById('btn-cal-free-time').addEventListener('click', () => openFreeTimeModal(null, calCursorDate));
    document.getElementById('btn-cal-add-event').addEventListener('click', () => openTaskModal(null, { date: calMode === 'month' ? calSelectedMonthDate : calCursorDate }));

    document.querySelectorAll('#cal-view-switcher .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        calMode = btn.dataset.calMode;
        renderCalendar();
      });
    });

    document.getElementById('btn-cal-today').addEventListener('click', () => {
      calCursorDate = todayStr();
      calSelectedMonthDate = todayStr();
      renderCalendar();
    });
    document.getElementById('btn-cal-prev').addEventListener('click', () => {
      if (calMode === 'day') calCursorDate = addDaysStr(calCursorDate, -1);
      else if (calMode === 'week') calCursorDate = addDaysStr(calCursorDate, -7);
      else {
        const d = parseDate(calCursorDate);
        calCursorDate = formatDate(new Date(d.getFullYear(), d.getMonth() - 1, 1));
      }
      renderCalendar();
    });
    document.getElementById('btn-cal-next').addEventListener('click', () => {
      if (calMode === 'day') calCursorDate = addDaysStr(calCursorDate, 1);
      else if (calMode === 'week') calCursorDate = addDaysStr(calCursorDate, 7);
      else {
        const d = parseDate(calCursorDate);
        calCursorDate = formatDate(new Date(d.getFullYear(), d.getMonth() + 1, 1));
      }
      renderCalendar();
    });

    // Timetable add
    document.getElementById('btn-add-class').addEventListener('click', () => openClassModal(null));

    // Tasks controls & filters
    document.getElementById('btn-manage-categories').addEventListener('click', openCategoryManager);
    document.getElementById('btn-open-missed-modal').addEventListener('click', openMissedTasksModal);
    document.getElementById('btn-add-task-full').addEventListener('click', () => openTaskModal(null));

    ['filter-search', 'filter-category', 'filter-priority', 'filter-status', 'filter-date', 'filter-custom-date', 'filter-deadline'].forEach(id => {
      document.getElementById(id).addEventListener('input', () => {
        const df = document.getElementById('filter-date').value;
        document.getElementById('filter-custom-date-wrap').style.display = df === 'custom' ? 'block' : 'none';
        renderTasks();
      });
    });
    document.getElementById('btn-reset-filters').addEventListener('click', () => {
      document.getElementById('filter-search').value = '';
      document.getElementById('filter-category').value = 'all';
      document.getElementById('filter-priority').value = 'all';
      document.getElementById('filter-status').value = 'all';
      document.getElementById('filter-date').value = 'all';
      document.getElementById('filter-custom-date').value = '';
      document.getElementById('filter-custom-date-wrap').style.display = 'none';
      document.getElementById('filter-deadline').value = 'all';
      renderTasks();
    });

    // Smart Planner controls
    document.getElementById('sp-include-nodate-only').addEventListener('change', renderSmartPlannerView);
    document.getElementById('btn-sp-add-task').addEventListener('click', () => openTaskModal(null, { date: '' }));
    document.getElementById('btn-generate-smart-plan').addEventListener('click', generateSmartPlan);

    // Goals controls
    document.getElementById('btn-add-goal').addEventListener('click', () => openGoalModal(null));
    document.querySelectorAll('#goals-period-tabs .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        goalFilterPeriod = btn.dataset.goalPeriod;
        renderGoals();
      });
    });

    // Focus Mode controls
    document.getElementById('btn-focus-zen').addEventListener('click', () => {
      const shell = document.getElementById('app-shell');
      const active = shell.classList.toggle('zen-mode');
      document.getElementById('btn-focus-zen').textContent = active ? '↩ Thoát góc tối giản' : '🪷 Góc tập trung tối giản';
    });
    document.getElementById('btn-focus-sound').addEventListener('click', () => {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      saveState();
      renderFocusView();
    });
    document.querySelectorAll('#focus-preset-pills .preset-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#focus-preset-pills .preset-pill').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        const customBox = document.getElementById('focus-custom-inputs');
        if (btn.dataset.work === 'custom') {
          customBox.style.display = 'flex';
        } else {
          customBox.style.display = 'none';
          pomo.workMin = Number(btn.dataset.work);
          pomo.breakMin = Number(btn.dataset.break);
          resetFocusTimer('work');
        }
      });
    });
    document.getElementById('btn-apply-custom-focus').addEventListener('click', () => {
      const w = Math.max(1, Math.min(180, Number(document.getElementById('focus-custom-work').value) || 25));
      const b = Math.max(1, Math.min(60, Number(document.getElementById('focus-custom-break').value) || 5));
      pomo.workMin = w;
      pomo.breakMin = b;
      resetFocusTimer('work');
      showToast(`Đã đặt đồng hồ: ${w} phút học · ${b} phút nghỉ`, 'success');
    });
    document.getElementById('btn-focus-start').addEventListener('click', startFocusTimer);
    document.getElementById('btn-focus-resume').addEventListener('click', startFocusTimer);
    document.getElementById('btn-focus-pause').addEventListener('click', pauseFocusTimer);
    document.getElementById('btn-focus-reset').addEventListener('click', () => resetFocusTimer(pomo.phase));
    document.getElementById('btn-focus-finish').addEventListener('click', () => completeFocusPhase(true));
    document.getElementById('focus-task-select').addEventListener('change', updateFocusTaskLabel);
    document.getElementById('focus-custom-label').addEventListener('input', updateFocusTaskLabel);

    // Habit controls
    document.getElementById('btn-add-habit').addEventListener('click', () => openHabitModal(null));
    document.querySelectorAll('#habit-range-switcher .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        habitRangeDays = Number(btn.dataset.habitRange);
        renderHabits();
      });
    });
    document.getElementById('btn-habit-prev').addEventListener('click', () => {
      habitEndDate = addDaysStr(habitEndDate, -habitRangeDays);
      renderHabits();
    });
    document.getElementById('btn-habit-next').addEventListener('click', () => {
      habitEndDate = addDaysStr(habitEndDate, habitRangeDays);
      renderHabits();
    });
    document.getElementById('btn-habit-today').addEventListener('click', () => {
      habitEndDate = todayStr();
      renderHabits();
    });

    // Review controls
    document.querySelectorAll('#review-mode-switcher .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        reviewMode = btn.dataset.reviewMode;
        renderReview();
      });
    });
    document.getElementById('btn-review-current').addEventListener('click', () => {
      reviewCursorDate = todayStr();
      renderReview();
    });
    document.getElementById('btn-review-prev').addEventListener('click', () => {
      if (reviewMode === 'week') reviewCursorDate = addDaysStr(reviewCursorDate, -7);
      else {
        const d = parseDate(reviewCursorDate);
        reviewCursorDate = formatDate(new Date(d.getFullYear(), d.getMonth() - 1, 1));
      }
      renderReview();
    });
    document.getElementById('btn-review-next').addEventListener('click', () => {
      if (reviewMode === 'week') reviewCursorDate = addDaysStr(reviewCursorDate, 7);
      else {
        const d = parseDate(reviewCursorDate);
        reviewCursorDate = formatDate(new Date(d.getFullYear(), d.getMonth() + 1, 1));
      }
      renderReview();
    });

    // ==================== FORMS SUBMISSION ====================
    // Quick Add Form
    document.getElementById('form-quick-add').addEventListener('submit', e => {
      e.preventDefault();
      const title = document.getElementById('qa-title').value.trim();
      if (!title) return;
      state.tasks.push({
        id: uid('t'),
        title,
        description: '',
        categoryId: document.getElementById('qa-category').value || state.categories[0].id,
        date: document.getElementById('qa-date').value || '',
        deadline: '',
        startTime: document.getElementById('qa-time').value || '',
        duration: Number(document.getElementById('qa-duration').value) || 45,
        priority: 'medium',
        status: 'todo',
        repeat: 'none',
        customDays: [],
        reminder: 15,
        completedDates: {},
        skippedDates: {}
      });
      saveState();
      closeModal('modal-quick-add');
      showToast('Đã lưu công việc mới ✨', 'success');
      renderAll();
    });

    document.getElementById('btn-switch-full-task').addEventListener('click', () => {
      const pre = {
        title: document.getElementById('qa-title').value.trim(),
        categoryId: document.getElementById('qa-category').value,
        date: document.getElementById('qa-date').value,
        startTime: document.getElementById('qa-time').value,
        duration: Number(document.getElementById('qa-duration').value) || 45
      };
      closeModal('modal-quick-add');
      openTaskModal(null, pre);
    });

    // Task Repeat Custom Days toggle
    document.getElementById('task-repeat').addEventListener('change', e => {
      document.getElementById('task-custom-days-wrap').style.display = e.target.value === 'custom' ? 'block' : 'none';
    });

    // Full Task Form
    document.getElementById('form-task').addEventListener('submit', e => {
      e.preventDefault();
      const id = document.getElementById('task-id').value;
      const repeat = document.getElementById('task-repeat').value;
      const customDays = [...document.querySelectorAll('#task-custom-days input:checked')].map(cb => Number(cb.value));
      let dateVal = document.getElementById('task-date').value;
      if (repeat !== 'none' && !dateVal) dateVal = todayStr();

      const payload = {
        title: document.getElementById('task-title').value.trim(),
        description: document.getElementById('task-desc').value.trim(),
        categoryId: document.getElementById('task-category').value,
        priority: document.getElementById('task-priority').value,
        date: dateVal,
        deadline: document.getElementById('task-deadline').value,
        startTime: document.getElementById('task-time').value,
        duration: Math.max(5, Number(document.getElementById('task-duration').value) || 45),
        status: document.getElementById('task-status').value,
        repeat,
        customDays: repeat === 'custom' ? (customDays.length ? customDays : [1, 3, 5]) : [],
        reminder: Number(document.getElementById('task-reminder').value) || 0
      };

      if (id) {
        const idx = state.tasks.findIndex(t => t.id === id);
        if (idx >= 0) state.tasks[idx] = { ...state.tasks[idx], ...payload };
        showToast('Đã cập nhật công việc ✨', 'success');
      } else {
        state.tasks.push({ id: uid('t'), ...payload, completedDates: {}, skippedDates: {} });
        showToast('Đã thêm công việc mới ✨', 'success');
      }
      saveState();
      closeModal('modal-task');
      renderAll();
    });

    document.getElementById('btn-delete-task-modal').addEventListener('click', () => {
      const id = document.getElementById('task-id').value;
      if (!id) return;
      openConfirm('Xóa công việc', 'Bạn có chắc muốn xóa công việc này không?', () => {
        state.tasks = state.tasks.filter(t => t.id !== id);
        saveState();
        closeModal('modal-task');
        showToast('Đã xóa công việc.', 'info');
        renderAll();
      });
    });

    // Timetable Class Form
    document.getElementById('form-class').addEventListener('submit', e => {
      e.preventDefault();
      const start = document.getElementById('class-start').value;
      const end = document.getElementById('class-end').value;
      if (timeToMin(end) <= timeToMin(start)) {
        showToast('Giờ kết thúc cần muộn hơn giờ bắt đầu nhé!', 'warning');
        return;
      }
      const id = document.getElementById('class-id').value;
      const payload = {
        name: document.getElementById('class-name').value.trim(),
        dayOfWeek: Number(document.getElementById('class-day').value),
        room: document.getElementById('class-room').value.trim(),
        startTime: start,
        endTime: end,
        startDate: document.getElementById('class-start-date').value,
        endDate: document.getElementById('class-end-date').value,
        color: document.getElementById('class-color').value,
        weekly: document.getElementById('class-weekly').checked
      };
      if (id) {
        const idx = state.timetable.findIndex(c => c.id === id);
        if (idx >= 0) state.timetable[idx] = { ...state.timetable[idx], ...payload };
        showToast('Đã cập nhật môn học 🎓', 'success');
      } else {
        state.timetable.push({ id: uid('tt'), ...payload });
        showToast('Đã thêm môn học vào thời khóa biểu 🎓', 'success');
      }
      saveState();
      closeModal('modal-class');
      renderAll();
    });

    document.getElementById('btn-delete-class-modal').addEventListener('click', () => {
      const id = document.getElementById('class-id').value;
      if (!id) return;
      openConfirm('Xóa môn học', 'Xóa môn học này khỏi thời khóa biểu?', () => {
        state.timetable = state.timetable.filter(c => c.id !== id);
        saveState();
        closeModal('modal-class');
        showToast('Đã xóa môn học.', 'info');
        renderAll();
      });
    });

    // Free Time Form
    document.getElementById('free-repeat').addEventListener('change', toggleFreeDateVisibility);
    document.getElementById('form-free-time').addEventListener('submit', e => {
      e.preventDefault();
      const start = document.getElementById('free-start').value;
      const end = document.getElementById('free-end').value;
      if (timeToMin(end) <= timeToMin(start)) {
        showToast('Giờ kết thúc cần muộn hơn giờ bắt đầu nhé!', 'warning');
        return;
      }
      const id = document.getElementById('free-id').value;
      const payload = {
        label: document.getElementById('free-label').value.trim(),
        startTime: start,
        endTime: end,
        repeat: document.getElementById('free-repeat').value,
        date: document.getElementById('free-date').value || todayStr()
      };
      if (id) {
        const idx = state.freeBlocks.findIndex(f => f.id === id);
        if (idx >= 0) state.freeBlocks[idx] = { ...state.freeBlocks[idx], ...payload };
        showToast('Đã cập nhật thời gian tự do 🍃', 'success');
      } else {
        state.freeBlocks.push({ id: uid('fb'), ...payload });
        showToast('Đã đánh dấu thời gian tự do được bảo vệ 🍃', 'success');
      }
      saveState();
      closeModal('modal-free-time');
      renderAll();
    });

    document.getElementById('btn-delete-free-modal').addEventListener('click', () => {
      const id = document.getElementById('free-id').value;
      if (!id) return;
      openConfirm('Xóa khoảng thời gian tự do', 'Bạn muốn gỡ khoảng thời gian tự do này?', () => {
        state.freeBlocks = state.freeBlocks.filter(f => f.id !== id);
        saveState();
        closeModal('modal-free-time');
        showToast('Đã xóa khoảng thời gian tự do.', 'info');
        renderAll();
      });
    });

    // Category Manager Form
    document.getElementById('form-category').addEventListener('submit', e => {
      e.preventDefault();
      const editId = document.getElementById('cat-edit-id').value;
      const payload = {
        icon: document.getElementById('cat-icon').value.trim() || '✨',
        name: document.getElementById('cat-name').value.trim(),
        color: document.getElementById('cat-color').value,
        isStudy: document.getElementById('cat-is-study').checked
      };
      if (!payload.name) return;
      if (editId) {
        const idx = state.categories.findIndex(c => c.id === editId);
        if (idx >= 0) state.categories[idx] = { ...state.categories[idx], ...payload };
        showToast('Đã cập nhật nhóm hoạt động 🎨', 'success');
      } else {
        state.categories.push({ id: uid('cat'), ...payload });
        showToast('Đã thêm nhóm hoạt động mới 🎨', 'success');
      }
      saveState();
      resetCategoryForm();
      renderCategoryManagerList();
      renderAll();
    });
    document.getElementById('btn-cat-cancel-edit').addEventListener('click', resetCategoryForm);

    // Goal Form
    document.getElementById('form-goal').addEventListener('submit', e => {
      e.preventDefault();
      const id = document.getElementById('goal-id').value;
      const target = Math.max(1, Number(document.getElementById('goal-target').value) || 1);
      const current = Math.max(0, Number(document.getElementById('goal-current').value) || 0);
      let statusVal = document.getElementById('goal-status').value;
      if (current >= target && statusVal === 'active') statusVal = 'completed';

      const payload = {
        title: document.getElementById('goal-title').value.trim(),
        categoryId: document.getElementById('goal-category').value,
        period: document.getElementById('goal-period').value,
        target,
        unit: document.getElementById('goal-unit').value,
        current,
        deadline: document.getElementById('goal-deadline').value,
        status: statusVal
      };
      if (id) {
        const idx = state.goals.findIndex(g => g.id === id);
        if (idx >= 0) state.goals[idx] = { ...state.goals[idx], ...payload };
        showToast('Đã cập nhật mục tiêu 🎯', 'success');
      } else {
        state.goals.push({ id: uid('g'), ...payload });
        showToast('Đã tạo mục tiêu mới 🎯', 'success');
      }
      saveState();
      closeModal('modal-goal');
      renderAll();
    });

    document.getElementById('btn-delete-goal-modal').addEventListener('click', () => {
      const id = document.getElementById('goal-id').value;
      if (!id) return;
      openConfirm('Xóa mục tiêu', 'Bạn có chắc muốn xóa mục tiêu này?', () => {
        state.goals = state.goals.filter(g => g.id !== id);
        saveState();
        closeModal('modal-goal');
        showToast('Đã xóa mục tiêu.', 'info');
        renderAll();
      });
    });

    // Habit Form
    document.getElementById('form-habit').addEventListener('submit', e => {
      e.preventDefault();
      const id = document.getElementById('habit-id').value;
      const payload = {
        icon: document.getElementById('habit-icon').value.trim() || '🌿',
        name: document.getElementById('habit-name').value.trim(),
        color: document.getElementById('habit-color').value
      };
      if (!payload.name) return;
      if (id) {
        const idx = state.habits.findIndex(h => h.id === id);
        if (idx >= 0) state.habits[idx] = { ...state.habits[idx], ...payload };
        showToast('Đã cập nhật thói quen 🌱', 'success');
      } else {
        state.habits.push({ id: uid('h'), ...payload, completedDates: [] });
        showToast('Đã thêm thói quen mới 🌱', 'success');
      }
      saveState();
      closeModal('modal-habit');
      renderAll();
    });

    document.getElementById('btn-delete-habit-modal').addEventListener('click', () => {
      const id = document.getElementById('habit-id').value;
      if (!id) return;
      openConfirm('Xóa thói quen', 'Bạn có chắc muốn xóa thói quen này?', () => {
        state.habits = state.habits.filter(h => h.id !== id);
        saveState();
        closeModal('modal-habit');
        showToast('Đã xóa thói quen.', 'info');
        renderAll();
      });
    });

    // Reschedule Form
    document.querySelectorAll('[data-resched-offset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.reschedOffset;
        const today = todayStr();
        if (val === 'weekend') {
          const mon = getMondayOfWeek(today);
          const sat = addDaysStr(mon, 5);
          document.getElementById('resched-date').value = sat >= today ? sat : addDaysStr(mon, 6);
        } else {
          document.getElementById('resched-date').value = addDaysStr(today, Number(val));
        }
      });
    });
    document.getElementById('btn-resched-unschedule').addEventListener('click', () => {
      const id = document.getElementById('resched-task-id').value;
      const t = state.tasks.find(x => x.id === id);
      if (t) {
        t.date = '';
        t.startTime = '';
        saveState();
        closeModal('modal-reschedule');
        showToast('Đã chuyển việc về danh sách chưa lên lịch.', 'info');
        renderAll();
      }
    });
    document.getElementById('form-reschedule').addEventListener('submit', e => {
      e.preventDefault();
      const id = document.getElementById('resched-task-id').value;
      const t = state.tasks.find(x => x.id === id);
      if (t) {
        t.date = document.getElementById('resched-date').value;
        t.startTime = document.getElementById('resched-time').value;
        saveState();
        closeModal('modal-reschedule');
        showToast(`Đã chuyển lịch sang ${formatDateVN(t.date)} ✨`, 'success');
        renderAll();
        if (document.getElementById('modal-missed').classList.contains('open')) renderMissedTasksList();
      }
    });

    // Data, Sync & Settings handlers
    document.getElementById('setting-user-name').addEventListener('change', e => {
      state.settings.userName = e.target.value.trim() || 'Bạn';
      saveState();
      renderDashboard();
      showToast('Đã lưu tên gọi của bạn!', 'success');
    });

    document.getElementById('btn-request-notif').addEventListener('click', async () => {
      if (!('Notification' in window)) return;
      try {
        const res = await Notification.requestPermission();
        state.settings.notificationsEnabled = res === 'granted';
        saveState();
        updateNotifStatusUI();
        if (res === 'granted') showToast('Đã bật thông báo nhắc nhở trước giờ học/việc 🔔', 'success');
      } catch (_) {
        showToast('Không thể yêu cầu quyền thông báo trên trình duyệt này.', 'warning');
      }
    });

    document.getElementById('btn-export-json').addEventListener('click', exportBackupJSON);
    document.getElementById('btn-share-backup').addEventListener('click', shareBackupFile);

    document.getElementById('input-import-json').addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          openConfirm('Nhập dữ liệu từ file', 'Dữ liệu hiện tại trên thiết bị này sẽ được thay bằng bản sao lưu trong file. Tiếp tục nhé?', () => {
            importStateFromObject(parsed);
          });
        } catch (_) {
          showToast('File không phải định dạng JSON hợp lệ.', 'warning');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btn-copy-sync-code').addEventListener('click', async () => {
      const code = encodeSyncCode(state);
      const ta = document.getElementById('sync-code-textarea');
      ta.value = code;
      ta.select();
      try {
        await navigator.clipboard.writeText(code);
        showToast('Đã sao chép mã đồng bộ! Hãy dán sang thiết bị kia nhé 📋', 'success');
      } catch (_) {
        showToast('Đã tạo mã đồng bộ ở ô trên — bạn hãy chọn và sao chép nhé!', 'info');
      }
    });

    document.getElementById('btn-apply-sync-code').addEventListener('click', () => {
      const code = document.getElementById('sync-code-textarea').value.trim();
      if (!code) {
        showToast('Hãy dán mã đồng bộ vào ô trước nhé!', 'warning');
        return;
      }
      try {
        const parsed = decodeSyncCode(code);
        openConfirm('Khôi phục từ mã đồng bộ', 'Thay thế dữ liệu trên thiết bị này bằng dữ liệu trong mã đồng bộ?', () => {
          importStateFromObject(parsed);
        });
      } catch (_) {
        showToast('Mã đồng bộ chưa đầy đủ hoặc không hợp lệ.', 'warning');
      }
    });

    document.getElementById('btn-restore-sample').addEventListener('click', () => {
      openConfirm('Tải lại dữ liệu mẫu', 'Thao tác này sẽ khôi phục bộ dữ liệu minh họa ban đầu (dữ liệu hiện tại sẽ bị thay thế). Bạn chắc chứ?', () => {
        const themeKeep = state.settings.theme;
        state = createSampleState();
        state.settings.theme = themeKeep;
        state.settings.onboardingDone = true;
        saveState();
        closeModal('modal-data');
        showToast('Đã tải lại dữ liệu mẫu 🌸', 'success');
        renderAll();
      });
    });

    document.getElementById('btn-clear-all-data').addEventListener('click', () => {
      openConfirm('Xóa toàn bộ dữ liệu', 'Bạn có chắc chắn muốn xóa sạch toàn bộ lịch trình, công việc, mục tiêu và thói quen? Nên xuất file sao lưu trước nếu cần giữ lại!', () => {
        const themeKeep = state.settings.theme;
        state = createEmptyState();
        state.settings.theme = themeKeep;
        state.settings.onboardingDone = true;
        saveState();
        closeModal('modal-data');
        showToast('Đã làm mới sổ kế hoạch về trang trắng.', 'info');
        renderAll();
      });
    });

    // Onboarding Guide buttons
    document.getElementById('btn-guide-start').addEventListener('click', () => {
      state.settings.onboardingDone = true;
      saveState();
      closeModal('modal-guide');
    });
    document.getElementById('btn-guide-clear-sample').addEventListener('click', () => {
      openConfirm('Bắt đầu trang trắng', 'Xóa các dữ liệu mẫu minh họa để bạn tự nhập từ đầu nhé?', () => {
        const themeKeep = state.settings.theme;
        state = createEmptyState();
        state.settings.theme = themeKeep;
        state.settings.onboardingDone = true;
        saveState();
        closeModal('modal-guide');
        showToast('Đã tạo trang trắng sạch sẽ cho riêng bạn ✨', 'success');
        renderAll();
      });
    });

    // ==================== EVENT DELEGATION FOR DYNAMIC ITEMS ====================
    document.addEventListener('click', e => {
      const jumpBtn = e.target.closest('[data-jump-view]');
      if (jumpBtn) {
        switchView(jumpBtn.dataset.jumpView);
        return;
      }

      const quickCat = e.target.closest('[data-quick-cat]');
      if (quickCat) {
        document.getElementById('filter-category').value = quickCat.dataset.quickCat;
        renderTasks();
        return;
      }

      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;

      const action = actionEl.dataset.action;
      const id = actionEl.dataset.id;

      // Prevent bubbling to parent card click when pressing inner icon buttons
      if (['toggle-task', 'focus-task', 'reschedule-task', 'shift-task', 'delete-task', 'delete-class'].includes(action)) {
        e.stopPropagation();
      }

      switch (action) {
        case 'toggle-task':
          toggleTaskCompletion(id, actionEl.dataset.date);
          break;
        case 'edit-task':
          openTaskModal(id);
          break;
        case 'delete-task':
          openConfirm('Xóa công việc', 'Bạn có chắc muốn xóa công việc này?', () => {
            state.tasks = state.tasks.filter(t => t.id !== id);
            saveState();
            showToast('Đã xóa công việc.', 'info');
            renderAll();
          });
          break;
        case 'reschedule-task':
          openRescheduleModal(id);
          break;
        case 'shift-task': {
          const t = state.tasks.find(x => x.id === id);
          if (t && t.startTime) {
            const delta = Number(actionEl.dataset.delta) || 0;
            const nextM = Math.max(360, Math.min(23 * 60 + 30, (timeToMin(t.startTime) || 480) + delta));
            t.startTime = minToTime(nextM);
            saveState();
            showToast(`Đã dời "${t.title}" sang ${t.startTime}`, 'success');
            renderAll();
          }
          break;
        }
        case 'focus-task':
          switchView('focus');
          document.getElementById('focus-task-select').value = id;
          document.getElementById('focus-custom-label').value = '';
          updateFocusTaskLabel();
          showToast('Đã chọn nhiệm vụ vào Chế độ tập trung ⏳', 'info');
          break;
        case 'quick-add-at':
          openQuickAddModal(actionEl.dataset.date || '', actionEl.dataset.time || '');
          break;
        case 'edit-class':
          openClassModal(id);
          break;
        case 'delete-class':
          openConfirm('Xóa môn học', 'Bạn muốn xóa môn học này khỏi thời khóa biểu?', () => {
            state.timetable = state.timetable.filter(c => c.id !== id);
            saveState();
            showToast('Đã xóa môn học.', 'info');
            renderAll();
          });
          break;
        case 'edit-free':
          openFreeTimeModal(id);
          break;
        case 'open-day':
          calCursorDate = actionEl.dataset.date;
          calMode = 'day';
          renderCalendar();
          break;
        case 'select-month-day':
          calSelectedMonthDate = actionEl.dataset.date;
          renderCalendarMonth();
          break;
        case 'edit-cat': {
          const cat = state.categories.find(c => c.id === id);
          if (!cat) return;
          document.getElementById('cat-form-heading').textContent = `Chỉnh sửa nhóm "${cat.name}"`;
          document.getElementById('cat-edit-id').value = cat.id;
          document.getElementById('cat-icon').value = cat.icon;
          document.getElementById('cat-name').value = cat.name;
          document.getElementById('cat-color').value = cat.color;
          document.getElementById('cat-is-study').checked = Boolean(cat.isStudy);
          document.getElementById('btn-cat-cancel-edit').style.display = 'inline-flex';
          break;
        }
        case 'delete-cat': {
          if (state.categories.length <= 1) return;
          const fallback = state.categories.find(c => c.id !== id);
          openConfirm('Xóa nhóm hoạt động', `Các công việc thuộc nhóm này sẽ được chuyển sang "${fallback.name}". Tiếp tục nhé?`, () => {
            state.tasks.forEach(t => { if (t.categoryId === id) t.categoryId = fallback.id; });
            state.goals.forEach(g => { if (g.categoryId === id) g.categoryId = fallback.id; });
            state.categories = state.categories.filter(c => c.id !== id);
            saveState();
            renderCategoryManagerList();
            renderAll();
            showToast('Đã xóa nhóm hoạt động.', 'info');
          });
          break;
        }
        case 'goal-step': {
          const g = state.goals.find(x => x.id === id);
          if (!g) return;
          const delta = Number(actionEl.dataset.delta) || 1;
          g.current = Math.max(0, (Number(g.current) || 0) + delta);
          if (g.current >= g.target) {
            g.status = 'completed';
            showToast(`Chúc mừng bạn đã đạt mục tiêu "${g.title}" 🎉`, 'success');
          } else if (g.status === 'completed') {
            g.status = 'active';
          }
          saveState();
          renderAll();
          break;
        }
        case 'edit-goal':
          openGoalModal(id);
          break;
        case 'delete-goal':
          openConfirm('Xóa mục tiêu', 'Bạn có chắc muốn xóa mục tiêu này?', () => {
            state.goals = state.goals.filter(g => g.id !== id);
            saveState();
            renderAll();
            showToast('Đã xóa mục tiêu.', 'info');
          });
          break;
        case 'toggle-habit': {
          const h = state.habits.find(x => x.id === id);
          const ds = actionEl.dataset.date;
          if (!h || !ds) return;
          if (!Array.isArray(h.completedDates)) h.completedDates = [];
          const idx = h.completedDates.indexOf(ds);
          if (idx >= 0) h.completedDates.splice(idx, 1);
          else {
            h.completedDates.push(ds);
            showToast(`Tuyệt lắm! Đã đánh dấu "${h.name}" 🌱`, 'success');
          }
          saveState();
          renderHabits();
          break;
        }
        case 'edit-habit':
          openHabitModal(id);
          break;
        case 'missed-resched':
          openRescheduleModal(id);
          break;
        case 'missed-unsched': {
          const t = state.tasks.find(x => x.id === id);
          if (t) {
            t.date = '';
            t.startTime = '';
            saveState();
            showToast('Đã để lại trong danh sách chưa lên lịch.', 'info');
            renderMissedTasksList();
            renderAll();
          }
          break;
        }
        case 'missed-skip': {
          const t = state.tasks.find(x => x.id === id);
          if (t && t.date) {
            if (!t.skippedDates) t.skippedDates = {};
            t.skippedDates[t.date] = true;
            saveState();
            showToast('Đã bỏ qua lần này một cách nhẹ nhàng 🌿', 'info');
            renderMissedTasksList();
            renderAll();
          }
          break;
        }
        case 'missed-delete':
          openConfirm('Xóa công việc', 'Xóa hẳn công việc này khỏi danh sách?', () => {
            state.tasks = state.tasks.filter(t => t.id !== id);
            saveState();
            renderMissedTasksList();
            renderAll();
            showToast('Đã xóa công việc.', 'info');
          });
          break;
      }
    });

    // Keyboard shortcut: Ctrl+K / Cmd+K for Quick Add, Escape to close open modals
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openQuickAddModal(todayStr());
      } else if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.open').forEach(m => closeModal(m.id));
        closeSidebarDrawer();
      }
    });
  }

  /* ==================== PWA SERVICE WORKER REGISTRATION ==================== */
  function registerServiceWorkerSafely() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* optional offline cache */ });
    }
  }

  /* ==================== BOOTSTRAP ==================== */
  function init() {
    applyTheme(state.settings.theme || 'light');
    bindEvents();
    renderAll();
    registerServiceWorkerSafely();

    // First-time gentle onboarding guide
    if (!state.settings.onboardingDone) {
      setTimeout(() => openModal('modal-guide'), 350);
    }

    // Start gentle reminder loop (every 20 seconds)
    checkReminders();
    setInterval(checkReminders, 20000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();

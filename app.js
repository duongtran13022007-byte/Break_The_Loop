// ================= KẾT NỐI DỮ LIỆU HỆ THỐNG =================
const CFG = window.SUPABASE_CONFIG || {};
const hasRemoteBackend =
  Boolean(CFG.URL && CFG.ANON_KEY) &&
  !CFG.URL.includes('YOUR_SUPABASE_URL') &&
  !CFG.ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY') &&
  typeof window.supabase !== 'undefined';

const backend = hasRemoteBackend
  ? window.supabase.createClient(CFG.URL, CFG.ANON_KEY)
  : null;

const STORAGE_LOCAL_KEY = 'breaktheloop_local_db';
const STORAGE_LOCAL_USER = 'breaktheloop_local_current';
const STORAGE_CHECKIN_META = 'breaktheloop_checkin_meta_v1';

const SAMPLE_PEERS = [
  {
    id: 'peer-1',
    fullname: 'Lê Hoàng Lan',
    username: 'hoanglan',
    subjects: ['Giải tích 1', 'Tiếng Anh B1', 'Triết học', 'Tin học đại cương'],
    most_late_subject: 'Tiếng Anh B1',
    streak: 14,
    xp: 680,
    completion_rate: 92
  },
  {
    id: 'peer-2',
    fullname: 'Trần Bảo Nam',
    username: 'baonam',
    subjects: ['Giải tích 1', 'Cấu trúc dữ liệu', 'Xác suất thống kê', 'Vật lý đại cương'],
    most_late_subject: 'Giải tích 1',
    streak: 9,
    xp: 510,
    completion_rate: 84
  },
  {
    id: 'peer-3',
    fullname: 'Phạm Thu Hà',
    username: 'thuha',
    subjects: ['Cấu trúc dữ liệu', 'Cơ sở dữ liệu', 'Mạng máy tính'],
    most_late_subject: 'Cơ sở dữ liệu',
    streak: 6,
    xp: 390,
    completion_rate: 71
  }
];

const RATING_LABELS = {
  1: 'Chưa hài lòng — 1/5',
  2: 'Cần cải thiện thêm — 2/5',
  3: 'Bình thường — 3/5',
  4: 'Hài lòng — 4/5',
  5: 'Rất hài lòng — 5/5'
};

const FEATURE_LABELS = {
  proof: 'Xác thực ảnh bằng chứng',
  streak: 'Chuỗi kỷ luật 21 ngày',
  match: 'Ghép cặp học tập',
  leaderboard: 'Bảng xếp hạng thi đua'
};

let appState = {
  mode: hasRemoteBackend ? 'remote' : 'local',
  userId: null,
  profile: null,
  tasks: [],
  allProfiles: [],
  pendingProofTaskId: null
};

// ================= TIỆN ÍCH CHUNG =================
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg, variant = 'default') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast';
  if (variant === 'success') toast.classList.add('success');
  if (variant === 'error') toast.classList.add('error');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add('hidden'), 3600);
}
window.showToast = showToast;

function showInlineAlert(elId, message, type = 'error') {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!message) {
    el.textContent = '';
    el.className = 'form-alert hidden';
    return;
  }
  el.textContent = message;
  el.className = `form-alert ${type}`;
}

function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getOffsetDateStr(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return getLocalDateStr(d);
}

function formatShortDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return '';
  return `${parts[2]}/${parts[1]}`;
}

function getCountdownToMidnight() {
  const now = new Date();
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function getAllCheckinMeta() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_CHECKIN_META)) || {};
  } catch {
    return {};
  }
}

function saveAllCheckinMeta(meta) {
  localStorage.setItem(STORAGE_CHECKIN_META, JSON.stringify(meta));
}

function getUserCheckinMeta(userId) {
  const all = getAllCheckinMeta();
  const base = all[userId] || { lastCheckInDate: null, dayDates: {} };
  const profileDate = appState.profile && typeof appState.profile.last_checkin_date === 'string'
    ? appState.profile.last_checkin_date
    : null;
  let lastCheckInDate = base.lastCheckInDate || null;
  if (profileDate && (!lastCheckInDate || profileDate > lastCheckInDate)) {
    lastCheckInDate = profileDate;
  }
  return {
    lastCheckInDate,
    dayDates: { ...(base.dayDates || {}) }
  };
}

function saveUserCheckinMeta(userId, meta) {
  if (!userId) return;
  const all = getAllCheckinMeta();
  all[userId] = {
    lastCheckInDate: meta.lastCheckInDate || null,
    dayDates: meta.dayDates || {}
  };
  saveAllCheckinMeta(all);
}

function normalizeCompletedDays(days) {
  if (!Array.isArray(days)) return [];
  const valid = [...new Set(days.map(n => Number(n)).filter(n => Number.isInteger(n) && n >= 1 && n <= 21))];
  valid.sort((a, b) => a - b);
  return valid;
}

function getCheckinState(profile) {
  const completed = normalizeCompletedDays(profile?.completed_days_21);
  const completedSet = new Set(completed);
  let nextDay = null;
  for (let d = 1; d <= 21; d++) {
    if (!completedSet.has(d)) {
      nextDay = d;
      break;
    }
  }
  const meta = getUserCheckinMeta(appState.userId || profile?.id);
  const today = getLocalDateStr();
  const checkedInToday = meta.lastCheckInDate === today;
  const isFinished = nextDay === null;
  return {
    completed,
    completedSet,
    nextDay,
    today,
    checkedInToday,
    isFinished,
    meta
  };
}

function createSampleTasks() {
  const today = getLocalDateStr();
  return [
    {
      id: 101,
      subject: 'Giải tích 1',
      title: 'Hoàn thành 15 bài tập Tích phân suy rộng',
      deadline: today,
      xp: 40,
      status: 'pending',
      late_count: 1,
      proof_url: null,
      proof_note: ''
    },
    {
      id: 102,
      subject: 'Cấu trúc dữ liệu',
      title: 'Cài đặt cây nhị phân tìm kiếm',
      deadline: today,
      xp: 50,
      status: 'pending',
      late_count: 0,
      proof_url: null,
      proof_note: ''
    },
    {
      id: 103,
      subject: 'Tiếng Anh B1',
      title: 'Luyện nghe 2 đề phần 3 và phần 4',
      deadline: today,
      xp: 30,
      status: 'done',
      late_count: 0,
      proof_url: null,
      proof_note: 'Đã chấm điểm 28/30 câu'
    }
  ];
}

// ================= DỮ LIỆU CỤC BỘ CHO TÀI KHOẢN MẪU =================
function getLocalDB() {
  return JSON.parse(localStorage.getItem(STORAGE_LOCAL_KEY)) || {};
}

function saveLocalDB(db) {
  localStorage.setItem(STORAGE_LOCAL_KEY, JSON.stringify(db));
}

function persistLocalState() {
  const db = getLocalDB();
  if (!appState.userId || !db[appState.userId]) return;
  db[appState.userId].profile = appState.profile;
  db[appState.userId].tasks = appState.tasks;
  saveLocalDB(db);
}

// ================= CHỈ SỐ & ĐỒNG BỘ DỮ LIỆU =================
function computeMetrics(profile, tasks) {
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'done').length;
  const completionRate = total === 0 ? 0 : Math.round((done / total) * 100);
  const level = Math.max(1, Math.floor((profile.xp || 0) / 100) + 1);
  const uniqueSubjects = [...new Set(tasks.map(t => t.subject))];

  const lateMap = {};
  tasks.forEach(t => {
    const cnt = (t.late_count || 0) + (t.status === 'missed' ? 1 : 0);
    lateMap[t.subject] = (lateMap[t.subject] || 0) + cnt;
  });

  let mostLateSubject = 'Chưa có';
  let maxLate = 0;
  Object.entries(lateMap).forEach(([subj, cnt]) => {
    if (cnt > maxLate) {
      maxLate = cnt;
      mostLateSubject = subj;
    }
  });

  return { total, done, completionRate, level, uniqueSubjects, mostLateSubject, maxLate };
}

async function syncProfileStats() {
  const m = computeMetrics(appState.profile, appState.tasks);
  appState.profile.completion_rate = m.completionRate;
  appState.profile.subjects = m.uniqueSubjects;
  appState.profile.most_late_subject = m.mostLateSubject;

  if (appState.mode === 'remote') {
    const updatePayload = {
      streak: appState.profile.streak,
      xp: appState.profile.xp,
      completed_days_21: normalizeCompletedDays(appState.profile.completed_days_21),
      subjects: appState.profile.subjects,
      most_late_subject: appState.profile.most_late_subject,
      completion_rate: appState.profile.completion_rate,
      updated_at: new Date().toISOString()
    };
    if (Object.prototype.hasOwnProperty.call(appState.profile, 'last_checkin_date')) {
      updatePayload.last_checkin_date = appState.profile.last_checkin_date || null;
    }
    const { error } = await backend
      .from('profiles')
      .update(updatePayload)
      .eq('id', appState.userId);
    if (error) console.error('Sync profile error:', error);
    await fetchAllRemoteProfiles();
  } else {
    persistLocalState();
    appState.allProfiles = [...SAMPLE_PEERS, appState.profile];
  }
}

async function fetchAllRemoteProfiles() {
  const { data, error } = await backend
    .from('profiles')
    .select('*')
    .order('completion_rate', { ascending: false })
    .order('xp', { ascending: false });

  if (!error && data) {
    appState.allProfiles = data;
  }
}

async function loadRemoteUserData(user) {
  appState.userId = user.id;

  let { data: profile, error: pErr } = await backend
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile) {
    const fullname = user.user_metadata?.fullname || user.email.split('@')[0];
    const username = user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '');
    const newProfile = {
      id: user.id,
      fullname,
      username,
      streak: 0,
      xp: 50,
      completed_days_21: [],
      subjects: [],
      most_late_subject: 'Chưa có',
      completion_rate: 0
    };
    const { data: inserted, error: insErr } = await backend
      .from('profiles')
      .insert(newProfile)
      .select()
      .single();
    if (insErr) throw insErr;
    profile = inserted;
  } else if (pErr) {
    throw pErr;
  }

  const { data: tasks, error: tErr } = await backend
    .from('tasks')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (tErr) throw tErr;

  appState.profile = profile;
  appState.tasks = tasks || [];

  await fetchAllRemoteProfiles();
  enterApp();
}

// ================= HIỆN / ẨN MẬT KHẨU =================
document.querySelectorAll('.password-toggle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.dataset.toggleTarget;
    const input = document.getElementById(targetId);
    if (!input) return;
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    btn.querySelector('.icon-eye-open').classList.toggle('hidden', isPassword);
    btn.querySelector('.icon-eye-closed').classList.toggle('hidden', !isPassword);
    btn.setAttribute('aria-label', isPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    input.focus();
  });
});

function resetPasswordFields() {
  document.querySelectorAll('.password-toggle-btn').forEach(btn => {
    const input = document.getElementById(btn.dataset.toggleTarget);
    if (input) input.type = 'password';
    btn.querySelector('.icon-eye-open').classList.remove('hidden');
    btn.querySelector('.icon-eye-closed').classList.add('hidden');
    btn.setAttribute('aria-label', 'Hiện mật khẩu');
  });
}

// ================= ĐĂNG NHẬP & ĐĂNG KÝ =================
document.querySelectorAll('.auth-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const mode = tab.dataset.authTab;
    document.getElementById('loginForm').classList.toggle('hidden', mode !== 'login');
    document.getElementById('registerForm').classList.toggle('hidden', mode !== 'register');
    document.getElementById('authPanelTitle').textContent =
      mode === 'login' ? 'Đăng nhập tài khoản' : 'Tạo tài khoản mới';
    document.getElementById('authPanelSubtitle').textContent =
      mode === 'login'
        ? 'Tiếp tục hành trình học tập và giữ vững chuỗi của bạn.'
        : 'Bắt đầu thử thách 21 ngày kỷ luật và theo dõi tiến độ học tập.';
    showInlineAlert('loginFeedback', '');
    showInlineAlert('regFeedback', '');
    resetPasswordFields();
  });
});

document.getElementById('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;
  const btn = document.getElementById('loginSubmitBtn');
  showInlineAlert('loginFeedback', '');

  if (!email || !password) {
    showInlineAlert('loginFeedback', 'Vui lòng nhập đầy đủ email và mật khẩu.');
    return;
  }

  if (appState.mode === 'remote') {
    btn.disabled = true;
    btn.textContent = 'Đang xác thực...';
    const { data, error } = await backend.auth.signInWithPassword({ email, password });
    btn.disabled = false;
    btn.textContent = 'Đăng nhập';

    if (error) {
      const msgLower = (error.message || '').toLowerCase();
      if (msgLower.includes('email not confirmed')) {
        showInlineAlert('loginFeedback', 'Tài khoản chưa được xác nhận. Vui lòng kiểm tra hộp thư email của bạn.');
      } else {
        showInlineAlert('loginFeedback', 'Sai tên đăng nhập hoặc mật khẩu. Vui lòng kiểm tra lại.');
      }
      return;
    }

    try {
      await loadRemoteUserData(data.user);
      showToast('Đăng nhập thành công.', 'success');
    } catch (loadErr) {
      showInlineAlert('loginFeedback', 'Không thể tải dữ liệu tài khoản. Vui lòng thử lại.');
    }
  } else {
    const db = getLocalDB();
    if (!db[email] || db[email].password !== password) {
      showInlineAlert('loginFeedback', 'Sai tên đăng nhập hoặc mật khẩu. Vui lòng kiểm tra lại.');
      return;
    }
    localStorage.setItem(STORAGE_LOCAL_USER, email);
    appState.userId = email;
    appState.profile = db[email].profile;
    appState.tasks = db[email].tasks;
    appState.allProfiles = [...SAMPLE_PEERS, appState.profile];
    enterApp();
    showToast('Đăng nhập thành công.', 'success');
  }
});

document.getElementById('registerForm').addEventListener('submit', async e => {
  e.preventDefault();
  const fullname = document.getElementById('regFullname').value.trim();
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const password = document.getElementById('regPassword').value;
  const btn = document.getElementById('regSubmitBtn');
  showInlineAlert('regFeedback', '');

  if (!fullname || !email) {
    showInlineAlert('regFeedback', 'Vui lòng nhập đầy đủ họ tên và địa chỉ email.');
    return;
  }
  if (password.length < 6) {
    showInlineAlert('regFeedback', 'Mật khẩu cần có tối thiểu 6 ký tự.');
    return;
  }

  if (appState.mode === 'remote') {
    btn.disabled = true;
    btn.textContent = 'Đang tạo tài khoản...';
    const { data, error } = await backend.auth.signUp({
      email,
      password,
      options: { data: { fullname } }
    });
    btn.disabled = false;
    btn.textContent = 'Đăng ký tài khoản';

    if (error) {
      const msgLower = (error.message || '').toLowerCase();
      if (msgLower.includes('already registered')) {
        showInlineAlert('regFeedback', 'Email này đã được đăng ký. Hãy chuyển sang mục Đăng nhập.');
      } else {
        showInlineAlert('regFeedback', 'Không thể tạo tài khoản lúc này. Vui lòng kiểm tra thông tin và thử lại.');
      }
      return;
    }

    if (!data.session) {
      showInlineAlert('regFeedback', 'Đăng ký thành công! Vui lòng kiểm tra email để xác nhận tài khoản trước khi đăng nhập.', 'success');
      showToast('Đăng ký thành công!', 'success');
      return;
    }

    try {
      await loadRemoteUserData(data.user);
      showToast(`Đăng ký thành công! Chào mừng ${fullname} đến với Break The Loop.`, 'success');
    } catch (err) {
      showInlineAlert('regFeedback', 'Đăng ký thành công nhưng chưa thể tải hồ sơ. Vui lòng đăng nhập lại.', 'success');
    }
  } else {
    const db = getLocalDB();
    if (db[email]) {
      showInlineAlert('regFeedback', 'Email này đã được đăng ký. Hãy chuyển sang mục Đăng nhập.');
      return;
    }
    const newUser = {
      password,
      profile: {
        id: email,
        fullname,
        username: email.split('@')[0],
          streak: 0,
        xp: 50,
        completed_days_21: [],
        last_checkin_date: null,
        subjects: ['Giải tích 1', 'Cấu trúc dữ liệu', 'Tiếng Anh B1'],
        most_late_subject: 'Giải tích 1',
        completion_rate: 33
      },
      tasks: createSampleTasks()
    };
    db[email] = newUser;
    saveLocalDB(db);
    localStorage.setItem(STORAGE_LOCAL_USER, email);
    appState.userId = email;
    appState.profile = newUser.profile;
    appState.tasks = newUser.tasks;
    appState.allProfiles = [...SAMPLE_PEERS, appState.profile];
    enterApp();
    showToast(`Đăng ký thành công! Chào mừng ${fullname}.`, 'success');
  }
});

document.getElementById('demoLoginBtn').addEventListener('click', () => {
  appState.mode = 'local';
  const demoEmail = 'demo@breaktheloop.vn';
  const db = getLocalDB();
  if (!db[demoEmail]) {
    const yesterday = getOffsetDateStr(-1);
    db[demoEmail] = {
      password: 'demo',
      profile: {
        id: demoEmail,
        fullname: 'Nguyễn Minh Anh',
        username: 'minhanh2026',
          streak: 5,
        xp: 420,
        completed_days_21: [1, 2, 3, 4, 5],
        last_checkin_date: yesterday,
        subjects: ['Giải tích 1', 'Cấu trúc dữ liệu', 'Tiếng Anh B1'],
        most_late_subject: 'Giải tích 1',
        completion_rate: 33
      },
      tasks: createSampleTasks()
    };
    saveLocalDB(db);
    saveUserCheckinMeta(demoEmail, {
      lastCheckInDate: yesterday,
      dayDates: {
        1: getOffsetDateStr(-5),
        2: getOffsetDateStr(-4),
        3: getOffsetDateStr(-3),
        4: getOffsetDateStr(-2),
        5: yesterday
      }
    });
  }
  localStorage.setItem(STORAGE_LOCAL_USER, demoEmail);
  appState.userId = demoEmail;
  appState.profile = db[demoEmail].profile;
  appState.tasks = db[demoEmail].tasks;
  appState.allProfiles = [...SAMPLE_PEERS, appState.profile];
  enterApp();
  showToast('Đã vào không gian trải nghiệm Break The Loop.', 'success');
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  if (appState.mode === 'remote' && backend) {
    await backend.auth.signOut();
  }
  localStorage.removeItem(STORAGE_LOCAL_USER);
  if (window.__chatChannel && backend) {
    try { backend.removeChannel(window.__chatChannel); } catch {}
    window.__chatChannel = null;
  }
  if (typeof timerInterval !== 'undefined' && timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  activeChatPeer = null;
  chatMessages = [];
  schedulesList = [];
  appState.userId = null;
  appState.profile = null;
  appState.tasks = [];
  if (hasRemoteBackend) appState.mode = 'remote';
  closeMobileSidebar();
  document.getElementById('appShell').classList.add('hidden');
  document.getElementById('authPortal').classList.remove('hidden');
  showInlineAlert('loginFeedback', '');
  showInlineAlert('regFeedback', '');
  resetPasswordFields();
});

// ================= ĐIỀU HƯỚNG & MOBILE SIDEBAR =================
function closeMobileSidebar() {
  document.getElementById('appSidebar').classList.remove('open');
  document.getElementById('sidebarBackdrop').classList.add('hidden');
}

document.getElementById('mobileMenuBtn').addEventListener('click', () => {
  document.getElementById('appSidebar').classList.add('open');
  document.getElementById('sidebarBackdrop').classList.remove('hidden');
});

document.getElementById('sidebarBackdrop').addEventListener('click', closeMobileSidebar);

function switchView(viewName) {
  document.querySelectorAll('.nav-item[data-view]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('hidden'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.remove('hidden');
  closeMobileSidebar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('.nav-item[data-view]').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});
document.querySelectorAll('[data-jump]').forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.jump));
});

// ================= RENDER TOÀN BỘ GIAO DIỆN =================
function renderAll() {
  if (!appState.profile) return;
  const profile = appState.profile;
  const tasks = appState.tasks;
  const m = computeMetrics(profile, tasks);
  const daysDoneCount = (profile.completed_days_21 || []).length;
  const challengePct = Math.min(100, Math.round((daysDoneCount / 21) * 100));
  const tierName = profile.streak >= 14 ? 'Bạch Kim 21N' : profile.streak >= 5 ? 'Bền bỉ' : 'Khởi động';

  document.getElementById('userDisplayName').textContent = profile.fullname;
  document.getElementById('rightUserName').textContent = profile.fullname;
  document.getElementById('rightUserHandle').textContent = `@${profile.username}`;
  document.getElementById('rightAvatarLetter').textContent = profile.fullname.charAt(0).toUpperCase();

  document.getElementById('heroChallengePct').textContent = `${challengePct}%`;
  document.getElementById('heroChallengeBar').style.width = `${challengePct}%`;
  document.getElementById('heroDoneDays').textContent = daysDoneCount;
  document.getElementById('heroBadgeLabel').textContent = tierName;

  document.getElementById('statStreak').textContent = profile.streak;
  document.getElementById('statLevel').textContent = m.level;
  document.getElementById('statXP').textContent = profile.xp;
  document.getElementById('stat21Days').textContent = daysDoneCount;

  document.getElementById('rightTotalXP').textContent = `${profile.xp} XP`;
  document.getElementById('rightLevel').textContent = m.level;
  document.getElementById('rightCompletion').textContent = `${m.completionRate}%`;
  document.getElementById('badgeName').textContent = tierName;

  document.getElementById('completionPercentText').textContent = `${m.completionRate}%`;
  const sweepDeg = Math.round((m.completionRate / 100) * 180);
  document.getElementById('completionGaugeFill').style.background =
    `conic-gradient(from -90deg at 50% 50%, #4F46E5 0deg ${sweepDeg}deg, #E2E8F0 ${sweepDeg}deg 180deg, transparent 180deg)`;

  document.getElementById('todayTaskCount').textContent = `${m.done}/${m.total}`;
  document.getElementById('todayRingGauge').style.background =
    `conic-gradient(#059669 0% ${m.completionRate}%, #E2E8F0 ${m.completionRate}% 100%)`;

  const lateEl = document.getElementById('mostLateSubject');
  lateEl.textContent = m.mostLateSubject;
  document.getElementById('lateCountText').textContent =
    m.maxLate > 0 ? `Trễ ${m.maxLate} lần` : 'Đúng hạn 100%';
  lateEl.parentElement.classList.toggle('has-late', m.maxLate > 0);

  renderTasks(tasks);
  renderSubjectManager();
  render21Days(profile);
  renderWeeklyStreakTracker(profile);
  renderLeaderboard(profile);
  renderStudyMatches(profile, m);
  renderWeeklySummary(tasks);
  renderCalendarAndSchedules();
  renderChatFriendList();
  renderRecentFeedbacks();
}

function renderTasks(tasks) {
  renderQuickTickBoard();
  const dashToday = document.getElementById('dashboardTodayTasks');
  const dashDeadlines = document.getElementById('dashboardDeadlines');
  const fullList = document.getElementById('fullTaskList');
  const qualityBox = document.getElementById('weeklyQualitySummary');

  dashToday.innerHTML = '';
  dashDeadlines.innerHTML = '';
  fullList.innerHTML = '';

  if (tasks.length === 0) {
    const empty = '<div class="empty-state">Chưa có nhiệm vụ nào. Bấm 1 mục gợi ý phía trên để bắt đầu.</div>';
    dashToday.innerHTML = empty;
    dashDeadlines.innerHTML = empty;
    fullList.innerHTML = empty;
    if (qualityBox) qualityBox.innerHTML = '';
    return;
  }

  const checkSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  const openTasks = tasks.filter(t => t.status !== 'done');
  const easiestOpen = openTasks.slice().sort((a, b) => {
    const da = a.deadline || '9999-12-31';
    const db = b.deadline || '9999-12-31';
    if (da !== db) return da.localeCompare(db);
    return (Number(a.xp) || 0) - (Number(b.xp) || 0);
  })[0];

  const isCalmFocus = calmMode === 'one' && Boolean(easiestOpen);
  const visibleTasks = isCalmFocus ? [easiestOpen] : tasks;

  if (isCalmFocus && openTasks.length > 1) {
    const noteHtml = `<div class="calm-hint-banner">Đang thu gọn — chỉ hiện 1 việc nhẹ nhất (còn ${openTasks.length - 1} việc khác đang chờ).</div>`;
    dashToday.insertAdjacentHTML('beforeend', noteHtml);
    fullList.insertAdjacentHTML('beforeend', noteHtml);
  }

  visibleTasks.forEach((task, idx) => {
    const safeSubj = escapeHtml(task.subject);
    const safeTitle = escapeHtml(task.title);
    const safeDate = escapeHtml(task.deadline);
    const q = parseQualityFromNote(task);
    const isDone = task.status === 'done';
    const isLegacyMissed = task.status === 'missed';

    const qualityBadge = isDone && q.label
      ? `<span class="quality-pill ${q.badgeClass}">${escapeHtml(q.label)}</span>`
      : isLegacyMissed
      ? '<span class="quality-pill review">Chờ làm lại</span>'
      : '';
    const viewBtn = task.proof_url
      ? `<button type="button" class="btn-chip view-proof" onclick="openImageViewer(${task.id})">Xem ảnh</button>`
      : '';
    const tickAction = isDone
      ? `onclick="undoTickTask(${task.id})" title="Bấm để bỏ tick" aria-label="Bỏ đánh dấu hoàn thành"`
      : `onclick="openProofModal(${task.id})" title="Đánh dấu hoàn thành" aria-label="Đánh dấu hoàn thành"`;

    const buildTickCard = showFullActions => {
      const card = document.createElement('div');
      card.className = `task-card tick-card accent-${idx % 4}${isDone ? ' is-done' : ''}`;
      card.innerHTML = `
        <button type="button" class="tick-btn${isDone ? ' checked' : ''}" ${tickAction}>
          ${isDone ? checkSvg : ''}
        </button>
        <div class="task-meta" style="flex:1;">
          <div class="task-subject-row">
            <span class="subject-tag">${safeSubj}</span>
            <span class="xp-tag">${showFullActions ? `Hạn: ${safeDate} • ` : ''}+${task.xp} XP</span>
            ${qualityBadge}
          </div>
          <h4>${safeTitle}</h4>
          ${q.cleanNote ? `<p>Kết quả: ${escapeHtml(q.cleanNote)}</p>` : ''}
        </div>
        <div class="task-actions">
          ${!isDone ? `<button type="button" class="btn-chip" onclick="deferTaskToTomorrow(${task.id})">Dời sang mai</button>` : viewBtn}
          ${showFullActions ? `<button type="button" class="btn-chip" onclick="openEditTaskModal(${task.id})" title="Sửa nhiệm vụ">Sửa</button>
          <button type="button" class="btn-chip delete" title="Xóa nhiệm vụ" onclick="deleteTask(${task.id})" aria-label="Xóa nhiệm vụ">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>` : ''}
        </div>
      `;
      return card;
    };

    if (idx < 5) {
      dashToday.appendChild(buildTickCard(false));
      const dCard = document.createElement('div');
      dCard.className = `task-card accent-${(idx + 1) % 4}`;
      dCard.innerHTML = `
        <div class="task-meta">
          <div class="task-subject-row">
            <span class="subject-tag">${safeSubj}</span>
            ${qualityBadge}
          </div>
          <h4>${safeTitle}</h4>
          <p>Hạn dự kiến: ${safeDate}</p>
        </div>
      `;
      dashDeadlines.appendChild(dCard);
    }

    fullList.appendChild(buildTickCard(true));
  });

  if (qualityBox) {
    const doneTasks = tasks.filter(t => t.status === 'done');
    const verifiedCount = doneTasks.filter(t => Boolean(t.proof_url)).length;
    const goodDeepCount = doneTasks.filter(t => !t.proof_url && ['good', 'deep'].includes(parseQualityFromNote(t).key)).length;
    const partialReviewCount = doneTasks.filter(t => !t.proof_url && ['partial', 'review'].includes(parseQualityFromNote(t).key)).length;
    qualityBox.innerHTML = `
      <div class="quality-stat-box"><strong>${verifiedCount}</strong><span>Có ảnh xác minh</span></div>
      <div class="quality-stat-box"><strong>${goodDeepCount}</strong><span>Hoàn thành tốt / Làm sâu</span></div>
      <div class="quality-stat-box"><strong>${partialReviewCount}</strong><span>Một phần / Cần xem lại</span></div>
    `;
  }
}

// ================= NỘP & XEM ẢNH BẰNG CHỨNG =================
window.openProofModal = function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task) return;
  appState.pendingProofTaskId = taskId;
  document.getElementById('proofTaskTitle').textContent = `${task.subject} — ${task.title}`;
  document.getElementById('proofUploadForm').reset();
  document.getElementById('proofQualityInput').value = 'good';
  document.querySelectorAll('#proofQualityGroup .quality-opt').forEach(b => {
    b.classList.toggle('active', b.dataset.quality === 'good');
  });
  const honestBox = document.getElementById('proofHonestCheck');
  if (honestBox) honestBox.checked = true;
  document.getElementById('proofPhotoDetails')?.removeAttribute('open');
  document.getElementById('proofPreviewImg').classList.add('hidden');
  document.getElementById('uploadPlaceholder').classList.remove('hidden');
  showInlineAlert('proofError', '');
  document.getElementById('proofModal').classList.remove('hidden');
};

function closeProofModal() {
  appState.pendingProofTaskId = null;
  document.getElementById('proofModal').classList.add('hidden');
}

document.getElementById('closeProofModal').addEventListener('click', closeProofModal);
document.getElementById('cancelProofBtn').addEventListener('click', closeProofModal);

document.getElementById('proofFileInput').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    e.target.value = '';
    showInlineAlert('proofError', 'Dung lượng ảnh vượt quá 5MB. Vui lòng chọn ảnh nhẹ hơn.');
    return;
  }
  showInlineAlert('proofError', '');
  const reader = new FileReader();
  reader.onload = ev => {
    const img = document.getElementById('proofPreviewImg');
    img.src = ev.target.result;
    img.classList.remove('hidden');
    document.getElementById('uploadPlaceholder').classList.add('hidden');
  };
  reader.readAsDataURL(file);
});

function compressImageToDataURL(file, maxWidth = 720) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

document.getElementById('proofUploadForm').addEventListener('submit', async e => {
  e.preventDefault();
  const taskId = appState.pendingProofTaskId;
  const task = appState.tasks.find(t => t.id === taskId);
  const file = document.getElementById('proofFileInput').files[0];
  const rawNote = document.getElementById('proofNoteInput').value.trim();
  const quality = document.getElementById('proofQualityInput').value || 'good';
  const honest = document.getElementById('proofHonestCheck')?.checked ?? true;
  const submitBtn = document.getElementById('submitProofBtn');

  if (!task || !rawNote) {
    showInlineAlert('proofError', 'Hãy ghi ngắn 1 câu kết quả cụ thể bạn vừa làm được nhé.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang lưu...';
  showInlineAlert('proofError', '');

  try {
    let qualityTag = '[Hoàn thành tốt]';
    let earnedXp = Number(task.xp) || 0;

    if (!honest) {
      qualityTag = '[Cần xem lại]';
      earnedXp = Math.round(earnedXp * 0.6);
    } else if (quality === 'partial') {
      qualityTag = '[Đạt một phần]';
      earnedXp = Math.round(earnedXp * 0.6);
    } else if (quality === 'deep') {
      qualityTag = '[Làm sâu]';
      earnedXp += 10;
    }

    const fullNote = `${qualityTag} ${rawNote}`;
    let proofUrl = null;

    if (file) {
      earnedXp += 15;
      if (appState.mode === 'remote') {
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
        const filePath = `${appState.userId}/task_${taskId}_${Date.now()}.${ext}`;
        const bucket = CFG.STORAGE_BUCKET || 'task-proofs';
        const { error: uploadErr } = await backend.storage
          .from(bucket)
          .upload(filePath, file, { upsert: true });
        if (uploadErr) throw uploadErr;
        const { data: pub } = backend.storage.from(bucket).getPublicUrl(filePath);
        proofUrl = pub.publicUrl;
      } else {
        proofUrl = await compressImageToDataURL(file);
      }
    }

    if (appState.mode === 'remote') {
      const { error: updErr } = await backend
        .from('tasks')
        .update({ status: 'done', proof_url: proofUrl, proof_note: fullNote })
        .eq('id', taskId)
        .eq('user_id', appState.userId);
      if (updErr) throw updErr;
    }

    task.status = 'done';
    task.proof_url = proofUrl;
    task.proof_note = fullNote;
    appState.profile.xp = (appState.profile.xp || 0) + earnedXp;

    await syncProfileStats();
    closeProofModal();
    await runAutoEndOfDayCheck();
    renderAll();
    showToast(`Đã tick hoàn thành (+${earnedXp} XP)${file ? ' kèm xác minh ảnh!' : '.'}`, 'success');
  } catch (err) {
    showInlineAlert('proofError', 'Chưa thể lưu lúc này. Vui lòng thử lại.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Lưu & Hoàn thành';
  }
});

window.openImageViewer = function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task || !task.proof_url) return;
  const q = parseQualityFromNote(task);
  document.getElementById('viewerTitle').textContent = `Bằng chứng — ${task.subject}`;
  document.getElementById('viewerImg').src = task.proof_url;
  document.getElementById('viewerNote').textContent = q.cleanNote ? `${q.label}: ${q.cleanNote}` : task.title;
  document.getElementById('imageViewerModal').classList.remove('hidden');
};

document.getElementById('closeViewerModal').addEventListener('click', () => {
  document.getElementById('imageViewerModal').classList.add('hidden');
});


// ================= BỎ LỠ & XÓA NHIỆM VỤ =================
window.missTask = async function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task || task.status !== 'pending') return;

  task.status = 'missed';
  task.late_count = (task.late_count || 0) + 1;
  appState.profile.xp = Math.max(0, appState.profile.xp - 30);
  appState.profile.streak = Math.max(0, appState.profile.streak - 1);

  if (appState.mode === 'remote') {
    await backend
      .from('tasks')
      .update({ status: 'missed', late_count: task.late_count })
      .eq('id', taskId)
      .eq('user_id', appState.userId);
  }

  document.getElementById('penaltyAlertBadge').classList.remove('hidden');
  const xpBox = document.getElementById('xpCardBox');
  xpBox.classList.add('xp-flash');
  setTimeout(() => xpBox.classList.remove('xp-flash'), 1600);

  await syncProfileStats();
  renderAll();
  showToast('Đã ghi nhận trễ hạn: trừ 30 XP và giảm 1 ngày chuỗi.', 'error');
};

window.deleteTask = async function (taskId) {
  if (appState.mode === 'remote') {
    const { error } = await backend
      .from('tasks')
      .delete()
      .eq('id', taskId)
      .eq('user_id', appState.userId);
    if (error) {
      showToast('Không thể xóa nhiệm vụ này.', 'error');
      return;
    }
  }
  appState.tasks = appState.tasks.filter(t => t.id !== taskId);
  await syncProfileStats();
  renderAll();
  showToast('Đã xóa nhiệm vụ khỏi danh sách.');
};

// ================= THÊM MÔN HỌC & NHIỆM VỤ =================
document.getElementById('addTaskForm').addEventListener('submit', async e => {
  e.preventDefault();
  const subject = document.getElementById('subjectInput').value.trim();
  const title = document.getElementById('taskTitleInput').value.trim();
  const deadline = document.getElementById('deadlineInput').value;
  const xp = parseInt(document.getElementById('xpRewardInput').value, 10);

  if (appState.mode === 'remote') {
    const { data, error } = await backend
      .from('tasks')
      .insert({
        user_id: appState.userId,
        subject,
        title,
        deadline,
        xp,
        status: 'pending',
        late_count: 0
      })
      .select()
      .single();

    if (error) {
      showToast('Không thể thêm nhiệm vụ. Vui lòng thử lại.', 'error');
      return;
    }
    appState.tasks.unshift(data);
  } else {
    appState.tasks.unshift({
      id: Date.now(),
      subject,
      title,
      deadline,
      xp,
      status: 'pending',
      late_count: 0,
      proof_url: null,
      proof_note: ''
    });
  }

  e.target.reset();
  document.getElementById('deadlineInput').value = getLocalDateStr();
  await syncProfileStats();
  renderAll();
  showToast(`Đã thêm nhiệm vụ mới cho môn ${subject}.`, 'success');
});

// ================= TỔNG KẾT CUỐI NGÀY & THỬ THÁCH 21 NGÀY =================
let isCheckinBusy = false;
let lastRenderedDateStr = getLocalDateStr();

async function performDailyCheckIn(bonusXp = 15, sourceLabel = 'grid') {
  if (isCheckinBusy || !appState.profile) return { ok: false, reason: 'busy' };
  const state = getCheckinState(appState.profile);

  if (state.isFinished) {
    showToast('Chúc mừng! Bạn đã hoàn thành trọn vẹn hành trình 21 ngày phá vỡ trì hoãn.', 'success');
    return { ok: false, reason: 'finished' };
  }

  if (state.checkedInToday) {
    const remaining = getCountdownToMidnight();
    showToast(
      `Hôm nay bạn đã điểm danh rồi. Ngày ${state.nextDay} sẽ mở khóa sau ${remaining} (00:00 ngày mai).`,
      'error'
    );
    return { ok: false, reason: 'already_today' };
  }

  isCheckinBusy = true;
  try {
    const targetDay = state.nextDay;
    const updatedDays = normalizeCompletedDays([...state.completed, targetDay]);
    appState.profile.completed_days_21 = updatedDays;
    appState.profile.streak = (appState.profile.streak || 0) + 1;
    appState.profile.xp = (appState.profile.xp || 0) + bonusXp;
    if (Object.prototype.hasOwnProperty.call(appState.profile, 'last_checkin_date') || appState.mode === 'local') {
      appState.profile.last_checkin_date = state.today;
    }

    const updatedMeta = {
      lastCheckInDate: state.today,
      dayDates: {
        ...state.meta.dayDates,
        [targetDay]: state.today
      }
    };
    saveUserCheckinMeta(appState.userId || appState.profile.id, updatedMeta);

    await syncProfileStats();
    renderAll();

    if (targetDay === 21) {
      showToast(`Xuất sắc! Bạn đã hoàn thành Ngày 21 và phá vỡ vòng lặp trì hoãn (+${bonusXp} XP)!`, 'success');
    } else if (sourceLabel === 'endday') {
      showToast(
        `Đã chốt hoàn thành Ngày ${targetDay}! Chuỗi: ${appState.profile.streak} ngày (+${bonusXp} XP). Ngày ${targetDay + 1} mở vào 00:00 ngày mai.`,
        'success'
      );
    } else {
      showToast(
        `Đã điểm danh thành công Ngày ${targetDay} (+${bonusXp} XP). Ngày ${targetDay + 1} sẽ mở vào 00:00 ngày mai.`,
        'success'
      );
    }
    return { ok: true, day: targetDay };
  } finally {
    isCheckinBusy = false;
  }
}

// Đã chuyển sang kiểm tra cuối ngày tự động (runAutoEndOfDayCheck)

function updateCheckinStatusBanner(state) {
  const titleEl = document.getElementById('checkinStatusTitle');
  const descEl = document.getElementById('checkinStatusDesc');
  const countdownBox = document.getElementById('checkinCountdownBox');
  const countdownEl = document.getElementById('nextDayCountdown');
  if (!titleEl || !descEl || !countdownBox || !countdownEl) return;

  if (state.isFinished) {
    titleEl.textContent = 'Bạn đã hoàn thành trọn vẹn 21 ngày Break The Loop!';
    descEl.textContent = 'Vòng lặp trì hoãn đã bị phá vỡ. Hãy tiếp tục duy trì kỷ luật học tập mỗi ngày.';
    countdownBox.classList.add('hidden');
    return;
  }

  if (state.checkedInToday) {
    const doneTodayDay = state.nextDay - 1;
    titleEl.textContent = `Hôm nay bạn đã điểm danh Ngày ${doneTodayDay}`;
    descEl.textContent = `Mỗi ngày chỉ điểm danh tối đa 1 lần. Ngày ${state.nextDay} sẽ tự động mở khóa vào 00:00 ngày mai.`;
    countdownEl.textContent = getCountdownToMidnight();
    countdownBox.classList.remove('hidden');
  } else {
    titleEl.textContent = `Hôm nay mở khóa: Ngày ${state.nextDay}`;
    descEl.textContent = `Nhấn vào ô Ngày ${state.nextDay} để điểm danh hôm nay (+15 XP). Các ngày sau sẽ mở lần lượt theo từng ngày.`;
    countdownBox.classList.add('hidden');
  }
}

function render21Days(profile) {
  const grid = document.getElementById('grid21Days');
  grid.innerHTML = '';

  const state = getCheckinState(profile);
  const { completed, completedSet, nextDay, checkedInToday, meta } = state;

  document.getElementById('challengeSummaryTag').textContent = `${completed.length} / 21 ngày hoàn thành`;
  document.getElementById('ms7').classList.toggle('reached', completed.length >= 7);
  document.getElementById('ms14').classList.toggle('reached', completed.length >= 14);
  document.getElementById('ms21').classList.toggle('reached', completed.length >= 21);

  updateCheckinStatusBanner(state);

  const iconCheck = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
  const iconToday = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
  const iconClock = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
  const iconLock = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;

  for (let d = 1; d <= 21; d++) {
    const isDone = completedSet.has(d);
    const isNext = d === nextDay;
    const isAvailableToday = isNext && !checkedInToday;
    const isWaitingTomorrow = isNext && checkedInToday;
    const isLocked = !isDone && !isNext;

    const cell = document.createElement('button');
    cell.type = 'button';

    let cellClass = 'day-cell';
    let iconSvg = iconLock;
    let statusText = 'Đang khóa';
    let subDate = '';

    if (isDone) {
      cellClass += ' completed';
      iconSvg = iconCheck;
      statusText = 'Đã điểm danh';
      const formatted = formatShortDate(meta.dayDates[d]);
      if (formatted) subDate = `<span class="day-date">${formatted}</span>`;
      cell.setAttribute('aria-label', `Ngày ${d} — Đã điểm danh`);
    } else if (isAvailableToday) {
      cellClass += ' available';
      iconSvg = iconToday;
      statusText = 'Điểm danh ngay';
      cell.setAttribute('aria-label', `Ngày ${d} — Sẵn sàng điểm danh hôm nay`);
    } else if (isWaitingTomorrow) {
      cellClass += ' waiting-tomorrow';
      iconSvg = iconClock;
      statusText = 'Chờ ngày mai';
      cell.setAttribute('aria-disabled', 'true');
      cell.setAttribute('aria-label', `Ngày ${d} — Mở khóa vào 00:00 ngày mai`);
    } else {
      cellClass += ' locked';
      iconSvg = iconLock;
      statusText = 'Đang khóa';
      cell.setAttribute('aria-disabled', 'true');
      cell.setAttribute('aria-label', `Ngày ${d} — Đang khóa, cần hoàn thành lần lượt các ngày trước`);
    }

    cell.className = cellClass;
    cell.innerHTML = `
      <span class="day-icon" aria-hidden="true">${iconSvg}</span>
      <span class="day-num">Ngày ${d}</span>
      <span class="day-status">${statusText}</span>
      ${subDate}
    `;

    cell.addEventListener('click', async () => {
      if (isDone) {
        showToast(`Ngày ${d} đã được điểm danh hoàn thành.`);
        return;
      }
      if (isAvailableToday) {
        await performDailyCheckIn(15, 'grid');
        return;
      }
      if (isWaitingTomorrow) {
        const remaining = getCountdownToMidnight();
        showToast(
          `Hôm nay bạn đã điểm danh xong. Hãy quay lại sau ${remaining} (00:00 ngày mai) để điểm danh Ngày ${d}.`,
          'error'
        );
        return;
      }
      if (isLocked) {
        if (checkedInToday && nextDay) {
          showToast(
            `Không thể điểm danh nhảy cóc Ngày ${d}. Ngày ${nextDay} sẽ mở khóa vào ngày mai.`,
            'error'
          );
        } else if (nextDay) {
          showToast(
            `Bạn cần điểm danh lần lượt từng ngày. Hãy hoàn thành Ngày ${nextDay} trước khi mở Ngày ${d}.`,
            'error'
          );
        }
      }
    });

    grid.appendChild(cell);
  }
}

function startMidnightWatcher() {
  if (window.__midnightWatcherId) return;
  window.__midnightWatcherId = setInterval(async () => {
    const nowStr = getLocalDateStr();
    const remainStr = getCountdownToMidnight();
    const schedCdEl = document.getElementById('scheduleMidnightCountdown');
    if (schedCdEl) schedCdEl.textContent = remainStr;

    if (nowStr !== lastRenderedDateStr) {
      lastRenderedDateStr = nowStr;
      selectedCalDate = nowStr;
      if (appState.profile) {
        const today = new Date();
        document.getElementById('deadlineInput').value = nowStr;
        document.getElementById('currentDateLabel').textContent = today.toLocaleDateString('vi-VN');
        document.getElementById('heroDateLine').textContent =
          `Kế hoạch học tập • ${today.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}`;
        await runAutoEndOfDayCheck();
        renderAll();
      }
      return;
    }
    const countdownEl = document.getElementById('nextDayCountdown');
    const countdownBox = document.getElementById('checkinCountdownBox');
    if (countdownEl && countdownBox && !countdownBox.classList.contains('hidden')) {
      countdownEl.textContent = remainStr;
    }
  }, 1000);
}

function renderWeeklyStreakTracker(profile) {
  const stripEl = document.getElementById('weeklyStreakStrip');
  const countEl = document.getElementById('rightStreakCount');
  const pillEl = document.getElementById('rightStreakPill');
  const captionEl = document.getElementById('streakTrackerCaption');
  if (!stripEl || !countEl || !captionEl) return;

  const streak = Math.max(0, Number(profile?.streak) || 0);
  const state = getCheckinState(profile);
  const { checkedInToday, meta } = state;

  countEl.textContent = `${streak} ngày`;
  if (pillEl) pillEl.classList.toggle('active', streak > 0);

  // Tập hợp các ngày thực tế thuộc chuỗi hiện tại + lịch sử điểm danh
  const activeDates = new Set(
    Object.values(meta?.dayDates || {}).filter(v => typeof v === 'string' && v.length === 10)
  );
  if (streak > 0) {
    const anchorOffset = checkedInToday ? 0 : -1;
    for (let k = 0; k < streak; k++) {
      activeDates.add(getOffsetDateStr(anchorOffset - k));
    }
  }

  const now = new Date();
  const todayIdx = (now.getDay() + 6) % 7; // 0 = T2 ... 6 = CN
  const dayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const checkSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

  stripEl.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const offset = i - todayIdx;
    const dateStr = getOffsetDateStr(offset);
    const isToday = i === todayIdx;
    const isFuture = i > todayIdx;
    const isDone = activeDates.has(dateStr);

    let dotClass = 'streak-day-dot';
    let innerHtml = '';
    let titleText = `${dayLabels[i]} (${formatShortDate(dateStr)})`;

    if (isDone) {
      dotClass += isToday ? ' done is-today' : ' done';
      innerHtml = checkSvg;
      titleText += ' — Đã duy trì chuỗi';
    } else if (isToday) {
      dotClass += ' today-pending';
      innerHtml = '•';
      titleText += ' — Hôm nay (chưa điểm danh)';
    } else if (isFuture) {
      dotClass += ' upcoming';
      titleText += ' — Sắp tới';
    } else {
      titleText += ' — Chưa hoàn thành';
    }

    const col = document.createElement('div');
    col.className = `streak-day-col${isToday ? ' is-today' : ''}`;
    col.title = titleText;
    col.innerHTML = `
      <span class="${dotClass}">${innerHtml}</span>
      <span class="streak-day-label">${dayLabels[i]}</span>
    `;
    stripEl.appendChild(col);
  }

  if (streak === 0) {
    captionEl.textContent = 'Chưa có chuỗi ngày liên tiếp. Hoàn thành hôm nay để khởi động chuỗi!';
  } else if (checkedInToday) {
    captionEl.textContent = `Đã giữ vững chuỗi ${streak} ngày liên tiếp. Tiếp tục phát huy vào ngày mai!`;
  } else {
    captionEl.textContent = `Đang có chuỗi ${streak} ngày — điểm danh hôm nay để nâng lên ${streak + 1} ngày.`;
  }
}

// ================= ĐUA TOP & GHÉP CẶP =================
function renderLeaderboard(currentProfile) {
  const list = [...appState.allProfiles].sort(
    (a, b) => (b.completion_rate || 0) - (a.completion_rate || 0) || (b.xp || 0) - (a.xp || 0)
  );
  const tbody = document.getElementById('leaderboardBody');
  tbody.innerHTML = '';

  list.forEach((row, idx) => {
    const rank = idx + 1;
    const isMe = row.id === currentProfile.id;
    if (isMe) {
      document.getElementById('rightRankNumber').textContent = rank;
      document.getElementById('mobileRankNumber').textContent = rank;
    }
    const rankClass = rank <= 3 ? `top-${rank}` : '';
    const rate = row.completion_rate || 0;
    const tr = document.createElement('tr');
    if (isMe) tr.className = 'is-me';
    tr.innerHTML = `
      <td><span class="rank-num ${rankClass}">#${rank}</span></td>
      <td>${escapeHtml(row.fullname)}${isMe ? ' — Bạn' : ''}</td>
      <td>${(row.subjects || []).length} môn</td>
      <td>${row.streak || 0} ngày</td>
      <td>${row.xp || 0} XP</td>
      <td>
        <div class="rate-bar-cell">
          <div class="rate-bar-track"><div class="rate-bar-fill" style="width:${rate}%"></div></div>
          <strong>${rate}%</strong>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

document.getElementById('refreshLeaderboardBtn').addEventListener('click', async () => {
  if (appState.mode === 'remote') {
    await fetchAllRemoteProfiles();
  }
  renderAll();
  showToast('Đã cập nhật bảng xếp hạng mới nhất.');
});

function renderStudyMatches(currentProfile, m) {
  const filter = document.getElementById('matchFilter').value;
  const searchQuery = (document.getElementById('buddySearchInput')?.value || '').trim().toLowerCase();
  const mySubjects = m.uniqueSubjects;
  const peers = appState.allProfiles.filter(p => p.id !== currentProfile.id);
  const container = document.getElementById('studyMatchGrid');
  container.innerHTML = '';

  const filtered = peers.filter(peer => {
    const pSubj = peer.subjects || [];
    const shared = pSubj.filter(s => mySubjects.includes(s));
    if (filter === 'shared-subject' && shared.length === 0) return false;
    if (filter === 'same-count' && pSubj.length !== mySubjects.length) return false;
    if (filter === 'same-late' && !(peer.most_late_subject === m.mostLateSubject && m.mostLateSubject !== 'Chưa có')) return false;
    if (searchQuery) {
      const hay = `${peer.fullname || ''} ${peer.username || ''} ${pSubj.join(' ')}`.toLowerCase();
      if (!hay.includes(searchQuery)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = '<div class="empty-state full-span">Chưa có học viên nào phù hợp với bộ lọc hoặc từ khóa tìm kiếm.</div>';
    return;
  }

  filtered.forEach((peer, index) => {
    const pSubj = peer.subjects || [];
    const shared = pSubj.filter(s => mySubjects.includes(s));
    if (index === 0) {
      document.getElementById('smartTipText').innerHTML = `Bạn và <strong>${escapeHtml(peer.fullname)}</strong> ${
        shared.length > 0 ? `đều đang học <strong>${escapeHtml(shared[0])}</strong>` : 'có nhịp độ học tập tương đồng'
      }. Kết nối để đồng hành giữ nhịp học tập.`;
    }
    const card = document.createElement('div');
    card.className = 'match-card';
    card.innerHTML = `
      <div>
        <div class="match-card-top">
          <div>
            <h4>${escapeHtml(peer.fullname)}</h4>
            <p>@${escapeHtml(peer.username || 'hocvien')} • ${pSubj.length} môn • Cần chú ý: ${escapeHtml(peer.most_late_subject || 'Chưa có')}</p>
          </div>
          <span class="match-rate-badge">${peer.completion_rate || 0}%</span>
        </div>
        <div class="match-tags" style="margin-top: 12px;">
          ${
            shared.length > 0
              ? `<span class="tag-chip primary">Chung môn: ${escapeHtml(shared.join(', '))}</span>`
              : `<span class="tag-chip">Nhịp độ ${pSubj.length} môn</span>`
          }
          ${
            peer.most_late_subject === m.mostLateSubject && m.mostLateSubject !== 'Chưa có'
              ? `<span class="tag-chip">Cùng hay trễ: ${escapeHtml(peer.most_late_subject)}</span>`
              : ''
          }
        </div>
      </div>
      <div class="match-actions-row">
        <button type="button" class="btn btn-outline btn-sm btn-invite">Gửi lời mời</button>
        <button type="button" class="btn btn-primary btn-sm btn-chat-peer">Nhắn tin</button>
      </div>
    `;
    card.querySelector('.btn-invite').addEventListener('click', ev => {
      window.connectBuddy(ev.currentTarget, peer.fullname);
    });
    card.querySelector('.btn-chat-peer').addEventListener('click', () => {
      switchView('messages');
      openChatWithPeer(peer);
    });
    container.appendChild(card);
  });
}

window.connectBuddy = function (btn, name) {
  btn.disabled = true;
  btn.textContent = 'Đã gửi lời mời';
  showToast(`Đã gửi lời mời đồng hành học tập tới ${name}.`, 'success');
};

document.getElementById('matchFilter').addEventListener('change', renderAll);

// ================= BÁO CÁO TUẦN =================
function renderWeeklySummary(tasks) {
  const bySubject = {};
  tasks.forEach(t => {
    if (!bySubject[t.subject]) {
      bySubject[t.subject] = { total: 0, done: 0, missed: 0, xpDelta: 0 };
    }
    bySubject[t.subject].total += 1;
    if (t.status === 'done') {
      bySubject[t.subject].done += 1;
      bySubject[t.subject].xpDelta += getEarnedXpForTask(t);
    } else if (t.status === 'missed') {
      bySubject[t.subject].missed += 1;
      bySubject[t.subject].xpDelta -= 30;
    }
  });

  const tbody = document.getElementById('weeklySummaryBody');
  tbody.innerHTML = '';

  const entries = Object.entries(bySubject);
  if (entries.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748B; padding:24px;">Chưa có dữ liệu môn học trong tuần này.</td></tr>';
    return;
  }

  entries.forEach(([subj, stat]) => {
    const rate = Math.round((stat.done / stat.total) * 100);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escapeHtml(subj)}</strong></td>
      <td>${stat.total}</td>
      <td>${stat.done}</td>
      <td>${stat.missed}</td>
      <td>
        <div class="rate-bar-cell">
          <div class="rate-bar-track"><div class="rate-bar-fill" style="width:${rate}%"></div></div>
          <strong>${rate}%</strong>
        </div>
      </td>
      <td style="color:${stat.xpDelta >= 0 ? '#059669' : '#DC2626'}; font-weight:700;">
        ${stat.xpDelta >= 0 ? `+${stat.xpDelta}` : stat.xpDelta} XP
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// ================= ĐÁNH GIÁ & GÓP Ý (5 SAO + CHỌN TÍNH NĂNG) =================
const starBtns = document.querySelectorAll('#starRatingGroup .star-btn');
const ratingInput = document.getElementById('fbRating');
const ratingLabel = document.getElementById('starRatingLabel');

function setStarRating(value) {
  ratingInput.value = String(value);
  ratingLabel.textContent = RATING_LABELS[value] || `${value}/5`;
  starBtns.forEach(btn => {
    const starVal = parseInt(btn.dataset.star, 10);
    btn.classList.toggle('active', starVal <= value);
  });
}

starBtns.forEach(btn => {
  btn.addEventListener('click', () => setStarRating(parseInt(btn.dataset.star, 10)));
});

document.querySelectorAll('#featureChipGroup .feature-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('#featureChipGroup .feature-chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    document.getElementById('fbFeature').value = chip.dataset.feature;
  });
});

document.getElementById('quickFeedbackForm').addEventListener('submit', async e => {
  e.preventDefault();
  const rating = parseInt(document.getElementById('fbRating').value, 10);
  const favorite_feature = document.getElementById('fbFeature').value;
  const comment = document.getElementById('fbComment').value.trim();
  const submitBtn = document.getElementById('feedbackSubmitBtn');
  const author_name = appState.profile?.fullname || 'Học viên';
  const author_username = appState.profile?.username || 'hocvien';

  if (!comment) return;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang gửi...';

  try {
    const newEntry = {
      id: Date.now(),
      user_id: appState.userId,
      rating,
      favorite_feature,
      comment,
      author_name,
      author_username,
      created_at: new Date().toISOString()
    };

    if (appState.mode === 'remote') {
      let { data, error } = await backend
        .from('feedbacks')
        .insert({
          user_id: appState.userId,
          rating,
          favorite_feature,
          comment,
          author_name,
          author_username
        })
        .select()
        .maybeSingle();

      // Dự phòng nếu chưa chạy lệnh alter table thêm author_name/author_username
      if (error && (error.message || '').toLowerCase().includes('column')) {
        const retry = await backend
          .from('feedbacks')
          .insert({ user_id: appState.userId, rating, favorite_feature, comment })
          .select()
          .maybeSingle();
        if (retry.error) throw retry.error;
        data = retry.data ? { ...retry.data, author_name, author_username } : null;
      } else if (error) {
        throw error;
      }

      recentFeedbacks.unshift(data || newEntry);
    } else {
      recentFeedbacks.unshift(newEntry);
      localStorage.setItem(STORAGE_FEEDBACKS, JSON.stringify(recentFeedbacks.slice(0, 30)));
    }

    // Gửi thêm về email qua Formspree nếu có cấu hình trong config.js
    if (CFG.FORMSPREE_ENDPOINT && CFG.FORMSPREE_ENDPOINT.startsWith('https://')) {
      try {
        await fetch(CFG.FORMSPREE_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            name: `${author_name} (@${author_username})`,
            rating: `${rating}/5`,
            feature: FEATURE_LABELS[favorite_feature] || favorite_feature,
            comment
          })
        });
      } catch (mailErr) {
        console.warn('Formspree warning:', mailErr);
      }
    }

    renderRecentFeedbacks();
    document.getElementById('feedbackSuccessMsg').classList.remove('hidden');
    document.getElementById('fbComment').value = '';
    showToast('Cảm ơn bạn! Đánh giá đã được ghi nhận và hiển thị.', 'success');
  } catch (err) {
    showToast('Chưa thể gửi đánh giá lúc này. Vui lòng thử lại.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Gửi đánh giá';
  }
});

// ================= KHỞI CHẠY =================
async function enterApp() {
  document.getElementById('authPortal').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');
  const today = new Date();
  lastRenderedDateStr = getLocalDateStr(today);
  selectedCalDate = lastRenderedDateStr;
  document.getElementById('deadlineInput').value = lastRenderedDateStr;
  document.getElementById('currentDateLabel').textContent = today.toLocaleDateString('vi-VN');
  document.getElementById('heroDateLine').textContent =
    `Kế hoạch học tập • ${today.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}`;
  const schedCdEl = document.getElementById('scheduleMidnightCountdown');
  if (schedCdEl) schedCdEl.textContent = getCountdownToMidnight();
  if (CFG.GOOGLE_FORM_URL) {
    document.getElementById('googleFormLink').href = CFG.GOOGLE_FORM_URL;
  }
  startMidnightWatcher();
  await Promise.all([loadSchedules(), loadFeedbacks()]);
  await runAutoEndOfDayCheck();
  setupMessagesRealtime();
  renderAll();
}

async function bootstrap() {
  if (CFG.GOOGLE_FORM_URL) {
    document.getElementById('googleFormLink').href = CFG.GOOGLE_FORM_URL;
  }

  if (appState.mode === 'remote') {
    const { data } = await backend.auth.getSession();
    if (data?.session?.user) {
      try {
        await loadRemoteUserData(data.session.user);
      } catch (err) {
        console.error(err);
      }
    }
  } else {
    const savedEmail = localStorage.getItem(STORAGE_LOCAL_USER);
    const db = getLocalDB();
    if (savedEmail && db[savedEmail]) {
      appState.userId = savedEmail;
      appState.profile = db[savedEmail].profile;
      appState.tasks = db[savedEmail].tasks;
      appState.allProfiles = [...SAMPLE_PEERS, appState.profile];
      enterApp();
    }
  }
}


// ================= V6: TỰ ĐỘNG KIỂM TRA CUỐI NGÀY =================
async function runAutoEndOfDayCheck() {
  if (!appState.profile) return;
  const today = getLocalDateStr();
  const deferredNeeded = appState.tasks.some(t => t.status === 'pending' && t.deadline && t.deadline < today);
  document.getElementById('penaltyAlertBadge')?.classList.toggle('hidden', !deferredNeeded);

  const todayTasks = appState.tasks.filter(t => t.deadline === today);
  const allTodayDone = todayTasks.length > 0 && todayTasks.every(t => t.status === 'done');
  const checkinState = getCheckinState(appState.profile);

  if (allTodayDone && !checkinState.checkedInToday && !checkinState.isFinished) {
    await performDailyCheckIn(25, 'endday');
  }

  const updatedState = getCheckinState(appState.profile);
  const statusEl = document.getElementById('autoDayStatusText');
  if (statusEl) {
    if (updatedState.isFinished) {
      statusEl.textContent = 'Chúc mừng bạn đã hoàn thành trọn vẹn thử thách 21 ngày!';
    } else if (updatedState.checkedInToday) {
      statusEl.textContent = 'Hôm nay đã hoàn tất điểm danh. Ngày mới sẽ tự mở lúc 00:00.';
    } else {
      statusEl.textContent = 'Việc chưa xong hôm nay có thể bấm "Dời sang mai", không bị trừ điểm.';
    }
  }
}

// ================= V6: QUẢN LÝ MÔN HỌC & SỬA NHIỆM VỤ =================
let editingSubjectOld = null;
let editingTaskId = null;

function renderSubjectManager() {
  const wrap = document.getElementById('subjectManagerList');
  if (!wrap) return;
  const counts = {};
  appState.tasks.forEach(t => {
    counts[t.subject] = (counts[t.subject] || 0) + 1;
  });
  const entries = Object.entries(counts);
  if (entries.length === 0) {
    wrap.innerHTML = '<div class="empty-state full-span">Chưa có môn học nào đang theo dõi. Thêm nhiệm vụ đầu tiên ở biểu mẫu trên.</div>';
    return;
  }
  wrap.innerHTML = '';
  entries.forEach(([subj, count]) => {
    const card = document.createElement('div');
    card.className = 'subject-manage-card';
    card.innerHTML = `
      <div>
        <strong>${escapeHtml(subj)}</strong>
        <span class="subject-manage-count">(${count} bài)</span>
      </div>
      <button type="button" class="btn-chip btn-rename-subj">Đổi tên</button>
      <button type="button" class="btn-chip miss btn-delete-subj">Hủy môn</button>
    `;
    card.querySelector('.btn-rename-subj').addEventListener('click', () => openEditSubjectModal(subj));
    card.querySelector('.btn-delete-subj').addEventListener('click', () => deleteSubject(subj));
    wrap.appendChild(card);
  });
}

function openEditSubjectModal(oldName) {
  editingSubjectOld = oldName;
  document.getElementById('editSubjectOldLabel').textContent = `Tên hiện tại: ${oldName}`;
  document.getElementById('editSubjectNewInput').value = oldName;
  document.getElementById('editSubjectModal').classList.remove('hidden');
}

document.getElementById('closeEditSubjectModal').addEventListener('click', () => {
  document.getElementById('editSubjectModal').classList.add('hidden');
});
document.getElementById('cancelEditSubjectBtn').addEventListener('click', () => {
  document.getElementById('editSubjectModal').classList.add('hidden');
});

document.getElementById('editSubjectForm').addEventListener('submit', async e => {
  e.preventDefault();
  const newName = document.getElementById('editSubjectNewInput').value.trim();
  if (!newName || !editingSubjectOld || newName === editingSubjectOld) {
    document.getElementById('editSubjectModal').classList.add('hidden');
    return;
  }
  if (appState.mode === 'remote') {
    const { error } = await backend
      .from('tasks')
      .update({ subject: newName })
      .eq('user_id', appState.userId)
      .eq('subject', editingSubjectOld);
    if (error) {
      showToast('Không thể đổi tên môn học lúc này.', 'error');
      return;
    }
  }
  appState.tasks.forEach(t => {
    if (t.subject === editingSubjectOld) t.subject = newName;
  });
  document.getElementById('editSubjectModal').classList.add('hidden');
  await syncProfileStats();
  renderAll();
  showToast(`Đã đổi tên môn học thành "${newName}".`, 'success');
});

async function deleteSubject(subjectName) {
  const ok = window.confirm(`Hủy môn "${subjectName}" sẽ xóa toàn bộ nhiệm vụ thuộc môn này. Bạn chắc chắn muốn tiếp tục?`);
  if (!ok) return;
  if (appState.mode === 'remote') {
    const { error } = await backend
      .from('tasks')
      .delete()
      .eq('user_id', appState.userId)
      .eq('subject', subjectName);
    if (error) {
      showToast('Không thể hủy môn học lúc này.', 'error');
      return;
    }
  }
  appState.tasks = appState.tasks.filter(t => t.subject !== subjectName);
  await syncProfileStats();
  renderAll();
  showToast(`Đã hủy môn học "${subjectName}".`);
}

window.openEditTaskModal = function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task) return;
  editingTaskId = taskId;
  document.getElementById('editTaskSubjectInput').value = task.subject;
  document.getElementById('editTaskTitleInput').value = task.title;
  document.getElementById('editTaskDeadlineInput').value = task.deadline;
  document.getElementById('editTaskXpInput').value = String(task.xp || 40);
  document.getElementById('editTaskModal').classList.remove('hidden');
};

document.getElementById('closeEditTaskModal').addEventListener('click', () => {
  document.getElementById('editTaskModal').classList.add('hidden');
});
document.getElementById('cancelEditTaskBtn').addEventListener('click', () => {
  document.getElementById('editTaskModal').classList.add('hidden');
});

document.getElementById('editTaskForm').addEventListener('submit', async e => {
  e.preventDefault();
  const task = appState.tasks.find(t => t.id === editingTaskId);
  if (!task) return;
  const subject = document.getElementById('editTaskSubjectInput').value.trim();
  const title = document.getElementById('editTaskTitleInput').value.trim();
  const deadline = document.getElementById('editTaskDeadlineInput').value;
  const xp = Math.min(200, Math.max(5, parseInt(document.getElementById('editTaskXpInput').value, 10) || 40));

  if (appState.mode === 'remote') {
    const { error } = await backend
      .from('tasks')
      .update({ subject, title, deadline, xp })
      .eq('id', task.id)
      .eq('user_id', appState.userId);
    if (error) {
      showToast('Không thể cập nhật nhiệm vụ.', 'error');
      return;
    }
  }
  task.subject = subject;
  task.title = title;
  task.deadline = deadline;
  task.xp = xp;
  document.getElementById('editTaskModal').classList.add('hidden');
  await syncProfileStats();
  renderAll();
  showToast('Đã cập nhật nhiệm vụ.', 'success');
});

// ================= V6: TÌM KIẾM BẠN HỌC =================
document.getElementById('buddySearchInput').addEventListener('input', () => {
  if (!appState.profile) return;
  renderStudyMatches(appState.profile, computeMetrics(appState.profile, appState.tasks));
});

// ================= V6: ĐỒNG HỒ ĐẾM NGƯỢC & LỊCH HỌC =================
const STORAGE_SCHEDULES = 'breaktheloop_schedules_v1';
let timerTotalSec = 25 * 60;
let timerRemainSec = 25 * 60;
let timerMode = 'focus';
let timerInterval = null;
let calViewDate = new Date();
let selectedCalDate = getLocalDateStr();
let schedulesList = [];

function formatMMSS(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function updateTimerUI() {
  const disp = document.getElementById('focusTimerDisplay');
  const bar = document.getElementById('focusTimerProgress');
  if (disp) disp.textContent = formatMMSS(Math.max(0, timerRemainSec));
  if (bar) {
    const pct = timerTotalSec > 0 ? Math.max(0, Math.min(100, (timerRemainSec / timerTotalSec) * 100)) : 0;
    bar.style.width = `${pct}%`;
  }
}

function playFinishBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 660;
    osc.connect(ctx.destination);
    osc.start();
    setTimeout(() => { osc.stop(); ctx.close(); }, 340);
  } catch {}
}

function setTimerMinutes(mins, mode = 'focus') {
  clearInterval(timerInterval);
  timerInterval = null;
  timerMode = mode;
  timerTotalSec = Math.max(1, mins) * 60;
  timerRemainSec = timerTotalSec;
  updateTimerUI();
  document.getElementById('timerStartPauseBtn').textContent = 'Bắt đầu';
  document.getElementById('focusTimerStatus').textContent =
    mode === 'break'
      ? `Đã đặt giờ nghỉ ${mins} phút`
      : `Đã đặt phiên tập trung ${mins} phút (+10 XP khi hoàn thành)`;
}

document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const mins = parseInt(btn.dataset.minutes, 10);
    const mode = btn.dataset.mode || 'focus';
    document.getElementById('customMinutesInput').value = String(mins);
    setTimerMinutes(mins, mode);
  });
});

document.getElementById('applyCustomTimerBtn').addEventListener('click', () => {
  const mins = Math.min(180, Math.max(1, parseInt(document.getElementById('customMinutesInput').value, 10) || 25));
  document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
  setTimerMinutes(mins, 'focus');
});

document.getElementById('timerStartPauseBtn').addEventListener('click', () => {
  const btn = document.getElementById('timerStartPauseBtn');
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    btn.textContent = 'Tiếp tục';
    document.getElementById('focusTimerStatus').textContent = 'Đang tạm dừng';
    return;
  }
  btn.textContent = 'Tạm dừng';
  document.getElementById('focusTimerStatus').textContent =
    timerMode === 'break' ? 'Đang nghỉ giải lao...' : 'Đang tập trung...';
  timerInterval = setInterval(async () => {
    timerRemainSec -= 1;
    updateTimerUI();
    if (timerRemainSec <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      btn.textContent = 'Bắt đầu';
      playFinishBeep();
      if (timerMode === 'focus' && appState.profile) {
        document.getElementById('focusTimerStatus').textContent = 'Hoàn thành phiên tập trung (+10 XP)!';
        appState.profile.xp = (appState.profile.xp || 0) + 10;
        await syncProfileStats();
        renderAll();
        showToast('Xuất sắc! Hoàn thành phiên tập trung (+10 XP).', 'success');
      } else {
        document.getElementById('focusTimerStatus').textContent = 'Hết giờ nghỉ — sẵn sàng quay lại học!';
        showToast('Hết giờ nghỉ, quay lại phiên học tiếp theo nhé.');
      }
      timerRemainSec = timerTotalSec;
      updateTimerUI();
    }
  }, 1000);
});

document.getElementById('timerResetBtn').addEventListener('click', () => {
  setTimerMinutes(Math.round(timerTotalSec / 60), timerMode);
});

async function loadSchedules() {
  if (!appState.userId) return;
  if (appState.mode === 'remote') {
    const { data, error } = await backend
      .from('study_schedules')
      .select('*')
      .eq('user_id', appState.userId)
      .order('schedule_date', { ascending: true })
      .order('start_time', { ascending: true });
    if (!error && data) {
      schedulesList = data;
    } else if (error) {
      schedulesList = [];
      console.warn('Schedules load note:', error.message);
    }
  } else {
    try {
      const map = JSON.parse(localStorage.getItem(STORAGE_SCHEDULES)) || {};
      schedulesList = map[appState.userId] || [];
    } catch {
      schedulesList = [];
    }
  }
}

function saveLocalSchedules() {
  try {
    const map = JSON.parse(localStorage.getItem(STORAGE_SCHEDULES)) || {};
    map[appState.userId] = schedulesList;
    localStorage.setItem(STORAGE_SCHEDULES, JSON.stringify(map));
  } catch {}
}

function renderCalendarAndSchedules() {
  const grid = document.getElementById('calendarDaysGrid');
  const monthLabel = document.getElementById('calendarMonthLabel');
  if (!grid || !monthLabel) return;

  const year = calViewDate.getFullYear();
  const month = calViewDate.getMonth();
  monthLabel.textContent = `Tháng ${month + 1}/${year}`;
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = getLocalDateStr();

  grid.innerHTML = '';
  for (let i = 0; i < startOffset; i++) {
    const blank = document.createElement('div');
    blank.className = 'cal-day-cell empty';
    grid.appendChild(blank);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const hasTask = appState.tasks.some(t => t.deadline === ds);
    const hasSched = schedulesList.some(s => s.schedule_date === ds);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = `cal-day-cell${ds === todayStr ? ' today' : ''}${ds === selectedCalDate ? ' selected' : ''}`;
    cell.innerHTML = `<span>${d}</span><span class="cal-dot-row">${hasTask ? '<i class="cal-dot"></i>' : ''}${hasSched ? '<i class="cal-dot sched"></i>' : ''}</span>`;
    cell.addEventListener('click', () => {
      selectedCalDate = ds;
      renderCalendarAndSchedules();
    });
    grid.appendChild(cell);
  }

  document.getElementById('selectedDateTitle').textContent = `Khung giờ ngày ${formatShortDate(selectedCalDate)}`;

  const dlEl = document.getElementById('scheduleDayDeadlines');
  const dayTasks = appState.tasks.filter(t => t.deadline === selectedCalDate);
  if (dayTasks.length > 0) {
    const titles = dayTasks.map(t => escapeHtml(`${t.subject}: ${t.title}`)).join(' • ');
    dlEl.innerHTML = `<div class="schedule-deadlines-box"><strong>Hạn nhiệm vụ trong ngày (${dayTasks.length}):</strong> ${titles}</div>`;
  } else {
    dlEl.innerHTML = '';
  }

  const listEl = document.getElementById('scheduleDayItems');
  const dayScheds = schedulesList
    .filter(s => s.schedule_date === selectedCalDate)
    .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));

  if (dayScheds.length === 0) {
    listEl.innerHTML = '<div class="empty-state">Chưa có ca học nào được đặt trong ngày này.</div>';
    return;
  }
  listEl.innerHTML = '';
  dayScheds.forEach(item => {
    const card = document.createElement('div');
    card.className = 'task-card';
    card.innerHTML = `
      <div class="task-meta">
        <div class="task-subject-row">
          <span class="subject-tag">${escapeHtml(item.start_time)} – ${escapeHtml(item.end_time)}</span>
          <span class="xp-tag">${escapeHtml(item.subject)}</span>
        </div>
        <h4>${escapeHtml(item.note || item.subject)}</h4>
      </div>
      <div class="task-actions">
        <button type="button" class="btn-chip ${item.is_done ? 'view-proof' : 'verify'} btn-toggle-sched">${item.is_done ? 'Đã xong' : 'Đánh dấu xong'}</button>
        <button type="button" class="btn-chip miss btn-del-sched">Xóa</button>
      </div>
    `;
    card.querySelector('.btn-toggle-sched').addEventListener('click', async () => {
      item.is_done = !item.is_done;
      if (appState.mode === 'remote') {
        await backend.from('study_schedules').update({ is_done: item.is_done }).eq('id', item.id).eq('user_id', appState.userId);
      } else {
        saveLocalSchedules();
      }
      renderCalendarAndSchedules();
    });
    card.querySelector('.btn-del-sched').addEventListener('click', async () => {
      if (appState.mode === 'remote') {
        await backend.from('study_schedules').delete().eq('id', item.id).eq('user_id', appState.userId);
      }
      schedulesList = schedulesList.filter(s => s.id !== item.id);
      if (appState.mode !== 'remote') saveLocalSchedules();
      renderCalendarAndSchedules();
    });
    listEl.appendChild(card);
  });
}

document.getElementById('calPrevMonthBtn').addEventListener('click', () => {
  calViewDate.setMonth(calViewDate.getMonth() - 1);
  renderCalendarAndSchedules();
});
document.getElementById('calNextMonthBtn').addEventListener('click', () => {
  calViewDate.setMonth(calViewDate.getMonth() + 1);
  renderCalendarAndSchedules();
});

document.getElementById('addScheduleForm').addEventListener('submit', async e => {
  e.preventDefault();
  const start_time = document.getElementById('schedStartInput').value;
  const end_time = document.getElementById('schedEndInput').value;
  if (end_time <= start_time) {
    showToast('Giờ kết thúc phải sau giờ bắt đầu.', 'error');
    return;
  }
  const payload = {
    schedule_date: selectedCalDate,
    start_time,
    end_time,
    subject: document.getElementById('schedSubjectInput').value.trim(),
    note: document.getElementById('schedNoteInput').value.trim(),
    is_done: false
  };
  if (appState.mode === 'remote') {
    const { data, error } = await backend
      .from('study_schedules')
      .insert({ ...payload, user_id: appState.userId })
      .select()
      .single();
    if (error) {
      showToast('Chưa thể lưu khung giờ. Hãy đảm bảo đã chạy supabase-setup.sql mới nhất.', 'error');
      return;
    }
    schedulesList.push(data);
  } else {
    schedulesList.push({ ...payload, id: Date.now() });
    saveLocalSchedules();
  }
  e.target.reset();
  document.getElementById('schedStartInput').value = '19:30';
  document.getElementById('schedEndInput').value = '20:30';
  renderCalendarAndSchedules();
  showToast('Đã thêm ca học vào lịch.', 'success');
});

// ================= V6: NHẮN TIN CÙNG BẠN BÈ =================
const STORAGE_MESSAGES = 'breaktheloop_messages_v1';
let activeChatPeer = null;
let chatMessages = [];

function setupMessagesRealtime() {
  if (appState.mode !== 'remote' || !backend || !appState.userId || window.__chatChannel) return;
  try {
    window.__chatChannel = backend
      .channel(`messages-user-${appState.userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${appState.userId}` },
        payload => {
          const msg = payload.new;
          if (activeChatPeer && msg && msg.sender_id === activeChatPeer.id) {
            chatMessages.push(msg);
            renderChatMessages();
          } else if (msg) {
            showToast('Bạn có tin nhắn mới từ bạn học!');
          }
        }
      )
      .subscribe();
  } catch (err) {
    console.warn('Realtime chat unavailable:', err);
  }
}

function getLocalChatKey(peerId) {
  return `${appState.userId || 'local'}::${peerId}`;
}

function renderChatFriendList() {
  const listEl = document.getElementById('chatFriendList');
  if (!listEl || !appState.profile) return;
  const q = (document.getElementById('chatFriendSearchInput')?.value || '').trim().toLowerCase();
  const peers = appState.allProfiles.filter(p => p.id !== appState.profile.id && (
    !q || (p.fullname || '').toLowerCase().includes(q) || (p.username || '').toLowerCase().includes(q)
  ));
  listEl.innerHTML = '';
  if (peers.length === 0) {
    listEl.innerHTML = '<div style="padding:14px;font-size:12.5px;color:#64748B;">Không tìm thấy bạn học phù hợp.</div>';
    return;
  }
  peers.forEach(peer => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chat-friend-item${activeChatPeer?.id === peer.id ? ' active' : ''}`;
    btn.innerHTML = `<strong>${escapeHtml(peer.fullname)}</strong><span>@${escapeHtml(peer.username || 'hocvien')} • ${peer.streak || 0} ngày chuỗi</span>`;
    btn.addEventListener('click', () => openChatWithPeer(peer));
    listEl.appendChild(btn);
  });
}

document.getElementById('chatFriendSearchInput').addEventListener('input', renderChatFriendList);
document.getElementById('chatRefreshBtn').addEventListener('click', () => {
  if (activeChatPeer) openChatWithPeer(activeChatPeer);
});

async function openChatWithPeer(peer) {
  activeChatPeer = peer;
  document.getElementById('chatActiveName').textContent = peer.fullname;
  document.getElementById('chatActiveMeta').textContent = `@${peer.username || 'hocvien'} • ${(peer.subjects || []).length} môn học`;
  document.getElementById('chatMessageInput').disabled = false;
  document.getElementById('chatSendBtn').disabled = false;
  document.getElementById('chatRefreshBtn').classList.toggle('hidden', appState.mode !== 'remote');
  renderChatFriendList();

  if (appState.mode === 'remote') {
    const { data, error } = await backend
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${appState.userId},receiver_id.eq.${peer.id}),and(sender_id.eq.${peer.id},receiver_id.eq.${appState.userId})`)
      .order('created_at', { ascending: true });
    chatMessages = (!error && data) ? data : [];
    if (error) showToast('Không thể tải tin nhắn. Hãy kiểm tra bảng messages trên Supabase.', 'error');
  } else {
    try {
      const store = JSON.parse(localStorage.getItem(STORAGE_MESSAGES)) || {};
      chatMessages = store[getLocalChatKey(peer.id)] || [];
    } catch {
      chatMessages = [];
    }
  }
  renderChatMessages();
}

function renderChatMessages() {
  const box = document.getElementById('chatMessagesBox');
  if (!box) return;
  box.innerHTML = '';
  if (chatMessages.length === 0) {
    box.innerHTML = '<div class="empty-state">Hãy gửi lời chào đầu tiên để bắt đầu học cùng nhau.</div>';
    return;
  }
  chatMessages.forEach(msg => {
    const isMine = msg.sender_id === appState.userId;
    const div = document.createElement('div');
    div.className = `chat-bubble ${isMine ? 'mine' : 'theirs'}`;
    const timeStr = msg.created_at
      ? new Date(msg.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      : '';
    div.innerHTML = `${escapeHtml(msg.content)}<small>${timeStr}</small>`;
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
}

document.getElementById('chatSendForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!activeChatPeer) return;
  const input = document.getElementById('chatMessageInput');
  const content = input.value.trim();
  if (!content) return;
  input.value = '';

  const newMsg = {
    sender_id: appState.userId,
    receiver_id: activeChatPeer.id,
    content,
    created_at: new Date().toISOString()
  };

  if (appState.mode === 'remote') {
    const { data, error } = await backend.from('messages').insert(newMsg).select().single();
    if (error) {
      showToast('Chưa thể gửi tin nhắn. Hãy chạy supabase-setup.sql mới nhất trên Supabase.', 'error');
      return;
    }
    chatMessages.push(data);
    renderChatMessages();
  } else {
    const targetPeer = activeChatPeer;
    const key = getLocalChatKey(targetPeer.id);
    chatMessages.push({ ...newMsg, id: Date.now() });
    const store = JSON.parse(localStorage.getItem(STORAGE_MESSAGES)) || {};
    store[key] = chatMessages;
    localStorage.setItem(STORAGE_MESSAGES, JSON.stringify(store));
    renderChatMessages();

    // Trả lời mô phỏng nhẹ nhàng ở chế độ tài khoản mẫu
    if (String(targetPeer.id).startsWith('peer-') && chatMessages.filter(m => m.sender_id === appState.userId).length === 1) {
      setTimeout(() => {
        const reply = {
          id: Date.now() + 1,
          sender_id: targetPeer.id,
          receiver_id: appState.userId,
          content: `Chào ${appState.profile?.fullname || 'bạn'}! Cùng nhau giữ chuỗi học tập hôm nay nhé.`,
          created_at: new Date().toISOString()
        };
        const latest = JSON.parse(localStorage.getItem(STORAGE_MESSAGES)) || {};
        latest[key] = [...(latest[key] || []), reply];
        localStorage.setItem(STORAGE_MESSAGES, JSON.stringify(latest));
        if (activeChatPeer?.id === targetPeer.id) {
          chatMessages = latest[key];
          renderChatMessages();
        }
      }, 900);
    }
  }
});

// ================= V6: ĐÁNH GIÁ & GÓP Ý THỰC TẾ =================
const STORAGE_FEEDBACKS = 'breaktheloop_feedbacks_v1';
let recentFeedbacks = [];

async function loadFeedbacks() {
  if (appState.mode === 'remote') {
    const { data, error } = await backend
      .from('feedbacks')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    recentFeedbacks = (!error && data) ? data : [];
  } else {
    try {
      recentFeedbacks = JSON.parse(localStorage.getItem(STORAGE_FEEDBACKS)) || [];
    } catch {
      recentFeedbacks = [];
    }
  }
}

function renderRecentFeedbacks() {
  const listEl = document.getElementById('recentFeedbackList');
  const badgeEl = document.getElementById('avgRatingBadge');
  if (!listEl || !badgeEl) return;
  if (recentFeedbacks.length === 0) {
    badgeEl.textContent = 'Chưa có đánh giá';
    listEl.innerHTML = '<div class="empty-state">Chưa có góp ý nào được ghi nhận. Hãy là người đầu tiên chia sẻ!</div>';
    return;
  }
  const avg = (recentFeedbacks.reduce((s, f) => s + (Number(f.rating) || 0), 0) / recentFeedbacks.length).toFixed(1);
  badgeEl.textContent = `Trung bình ${avg}/5 (${recentFeedbacks.length} lượt)`;
  listEl.innerHTML = '';
  recentFeedbacks.forEach(fb => {
    const ratingVal = Math.min(5, Math.max(1, Number(fb.rating) || 5));
    const dateStr = fb.created_at ? new Date(fb.created_at).toLocaleDateString('vi-VN') : '';
    const featName = FEATURE_LABELS[fb.favorite_feature] || fb.favorite_feature || '';
    const card = document.createElement('div');
    card.className = 'feedback-entry-card';
    card.innerHTML = `
      <div class="feedback-entry-head">
        <strong>${escapeHtml(fb.author_name || 'Học viên')}</strong>
        <span style="color:#D97706;font-weight:700;letter-spacing:1px;">${'★'.repeat(ratingVal)}${'☆'.repeat(5 - ratingVal)}</span>
      </div>
      <p style="font-size:13px;color:#475569;">${escapeHtml(fb.comment)}</p>
      <div class="feedback-entry-meta">${featName ? escapeHtml(featName) : ''}${featName && dateStr ? ' • ' : ''}${dateStr}</div>
    `;
    listEl.appendChild(card);
  });
}

// ================= V7: TICK NHANH, CHẤT LƯỢNG & GỠ NGỢP =================
const DEFAULT_SUBJECT_CHIPS = ['Giải tích 1', 'Tiếng Anh', 'Lập trình', 'Tự học'];
const PRESET_TASKS = [
  { subject: 'Giải tích 1', title: 'Làm xong 5 bài tập ngắn', xp: 30 },
  { subject: 'Tiếng Anh', title: 'Ôn 15 từ vựng mới', xp: 20 },
  { subject: 'Lập trình', title: 'Hoàn thành 1 hàm / 1 bài code', xp: 40 },
  { subject: 'Tự học', title: 'Đọc & tóm tắt 5 trang giáo trình', xp: 25 },
  { subject: 'Tự học', title: 'Xem lại phần bài còn vướng', xp: 25 }
];

const BLOCK_REASON_TIPS = {
  big: 'Cắt đôi mục tiêu ngay lúc này: chỉ chọn làm 1 ý đầu hoặc 2 câu đầu, xong rồi tick mức "Đạt một phần".',
  unclear: 'Viết ra đúng 1 hành động cụ thể nhìn thấy được (mở trang nào, giải câu số mấy) vào ô thêm nhanh.',
  perfect: 'Cho phép bản nháp đầu tiên được sai. Làm xong bản chưa đẹp vẫn tốt hơn để trống cả ngày.',
  tired: 'Bật chế độ "Hơi ngợp (chỉ 1 việc)", làm nhẹ 1 mục rồi nghỉ. Các mục còn lại bấm "Dời sang mai".'
};

let calmMode = 'all';

function parseQualityFromNote(task) {
  const note = (task.proof_note || '').trim();
  let key = 'good';
  let label = 'Hoàn thành tốt';
  let cleanNote = note;

  if (note.startsWith('[Cần xem lại]')) {
    key = 'review';
    label = 'Cần xem lại';
    cleanNote = note.slice('[Cần xem lại]'.length).trim();
  } else if (note.startsWith('[Làm sâu]')) {
    key = 'deep';
    label = 'Làm sâu';
    cleanNote = note.slice('[Làm sâu]'.length).trim();
  } else if (note.startsWith('[Đạt một phần]')) {
    key = 'partial';
    label = 'Đạt một phần';
    cleanNote = note.slice('[Đạt một phần]'.length).trim();
  } else if (note.startsWith('[Hoàn thành tốt]')) {
    key = 'good';
    label = 'Hoàn thành tốt';
    cleanNote = note.slice('[Hoàn thành tốt]'.length).trim();
  }

  if (task.status !== 'done') {
    return { key: 'none', label: '', badgeClass: '', cleanNote };
  }
  return {
    key,
    label: task.proof_url ? `${label} • Có ảnh` : label,
    badgeClass: task.proof_url ? 'verified' : key,
    cleanNote
  };
}

function getEarnedXpForTask(task) {
  if (task.status !== 'done') return 0;
  const note = (task.proof_note || '').trim();
  let base = Number(task.xp) || 0;
  if (note.startsWith('[Đạt một phần]') || note.startsWith('[Cần xem lại]')) {
    base = Math.round(base * 0.6);
  } else if (note.startsWith('[Làm sâu]')) {
    base += 10;
  }
  if (task.proof_url) base += 15;
  return base;
}

function renderQuickTickBoard() {
  const subjWrap = document.getElementById('quickSubjectChips');
  const presetWrap = document.getElementById('quickPresetGrid');
  const hiddenSubj = document.getElementById('quickSelectedSubject');
  if (!subjWrap || !presetWrap || !hiddenSubj) return;

  const userSubjects = [...new Set(appState.tasks.map(t => t.subject).filter(Boolean))];
  const chips = [...new Set([...userSubjects, ...DEFAULT_SUBJECT_CHIPS])];
  if (!chips.includes(hiddenSubj.value)) hiddenSubj.value = chips[0];

  subjWrap.innerHTML = '';
  chips.forEach(subj => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `pick-chip${hiddenSubj.value === subj ? ' active' : ''}`;
    btn.textContent = subj;
    btn.addEventListener('click', () => {
      hiddenSubj.value = subj;
      subjWrap.querySelectorAll('.pick-chip').forEach(b => b.classList.toggle('active', b === btn));
    });
    subjWrap.appendChild(btn);
  });

  presetWrap.innerHTML = '';
  PRESET_TASKS.forEach(item => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-task-chip';
    btn.textContent = `+ ${item.subject}: ${item.title}`;
    btn.addEventListener('click', () => quickAddTask(item.subject, item.title, item.xp));
    presetWrap.appendChild(btn);
  });
}

async function quickAddTask(subject, title, xp = 30) {
  const deadline = getLocalDateStr();
  if (appState.mode === 'remote') {
    const { data, error } = await backend
      .from('tasks')
      .insert({ user_id: appState.userId, subject, title, deadline, xp, status: 'pending', late_count: 0 })
      .select()
      .single();
    if (error) {
      showToast('Chưa thể thêm nhiệm vụ lúc này.', 'error');
      return;
    }
    appState.tasks.unshift(data);
  } else {
    appState.tasks.unshift({
      id: Date.now(), subject, title, deadline, xp,
      status: 'pending', late_count: 0, proof_url: null, proof_note: ''
    });
  }
  await syncProfileStats();
  renderAll();
  showToast(`Đã thêm "${title}" — xong thì bấm ô vuông để tick.`, 'success');
}

document.getElementById('quickAddForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const titleEl = document.getElementById('quickTaskTitleInput');
  const subject = document.getElementById('quickSelectedSubject').value || 'Chung';
  const title = titleEl.value.trim();
  if (!title) return;
  titleEl.value = '';
  await quickAddTask(subject, title, 30);
});

document.querySelectorAll('[data-calm-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    calmMode = btn.dataset.calmMode;
    document.querySelectorAll('[data-calm-mode]').forEach(b => {
      b.classList.toggle('active', b.dataset.calmMode === calmMode);
    });
    document.getElementById('blockedHelperBox')?.classList.toggle('hidden', calmMode !== 'blocked');
    renderTasks(appState.tasks);
  });
});

document.querySelectorAll('.reason-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.reason-chip').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const el = document.getElementById('blockedSuggestionText');
    if (el) el.textContent = BLOCK_REASON_TIPS[btn.dataset.reason] || '';
  });
});

window.deferTaskToTomorrow = async function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task || task.status === 'done') return;
  const tomorrow = getOffsetDateStr(1);
  if (appState.mode === 'remote') {
    const { error } = await backend
      .from('tasks')
      .update({ status: 'pending', deadline: tomorrow })
      .eq('id', task.id)
      .eq('user_id', appState.userId);
    if (error) {
      showToast('Chưa thể dời lịch lúc này.', 'error');
      return;
    }
  }
  task.status = 'pending';
  task.deadline = tomorrow;
  await syncProfileStats();
  renderAll();
  showToast('Đã dời sang ngày mai — không trừ điểm.');
};

window.undoTickTask = async function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task || task.status !== 'done') return;
  if (!confirm('Chuyển nhiệm vụ này về chưa xong và hoàn lại điểm XP vừa cộng?')) return;

  const refund = getEarnedXpForTask(task);
  if (appState.mode === 'remote') {
    const { error } = await backend
      .from('tasks')
      .update({ status: 'pending', proof_url: null, proof_note: '' })
      .eq('id', task.id)
      .eq('user_id', appState.userId);
    if (error) {
      showToast('Chưa thể hoàn tác lúc này.', 'error');
      return;
    }
  }

  task.status = 'pending';
  task.proof_url = null;
  task.proof_note = '';
  appState.profile.xp = Math.max(0, (appState.profile.xp || 0) - refund);
  await syncProfileStats();
  renderAll();
  showToast(`Đã bỏ tick nhiệm vụ (-${refund} XP).`);
};

document.querySelectorAll('#proofQualityGroup .quality-opt').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#proofQualityGroup .quality-opt').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('proofQualityInput').value = btn.dataset.quality;
  });
});

bootstrap();

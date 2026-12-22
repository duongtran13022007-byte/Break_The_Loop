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

const DEFAULT_AVATAR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#EEF2FF"/>
      <stop offset="100%" stop-color="#DCE4FF"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" fill="url(#bgGrad)"/>
  <circle cx="64" cy="48" r="22" fill="#4F46E5"/>
  <path d="M24 114c4-22 20-34 40-34s36 12 40 34" fill="#4F46E5"/>
</svg>`;

const DEFAULT_AVATAR_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DEFAULT_AVATAR_SVG)}`;
window.DEFAULT_AVATAR_URL = DEFAULT_AVATAR_URL;

function getAvatarUrl(profileOrUrl) {
  const raw = typeof profileOrUrl === 'string'
    ? profileOrUrl
    : (profileOrUrl && typeof profileOrUrl.avatar_url === 'string' ? profileOrUrl.avatar_url : '');
  const trimmed = raw.trim();
  return trimmed ? trimmed : DEFAULT_AVATAR_URL;
}

let appState = {
  mode: hasRemoteBackend ? 'remote' : 'local',
  userId: null,
  profile: null,
  tasks: [],
  allProfiles: [],
  pendingProofTaskId: null,
  pendingAvatar: null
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
    if (Object.prototype.hasOwnProperty.call(appState.profile, 'avatar_url')) {
      updatePayload.avatar_url = appState.profile.avatar_url || null;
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
      avatar_url: null,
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
        avatar_url: null,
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
        avatar_url: null,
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

  const avatarSrc = getAvatarUrl(profile);
  document.getElementById('userDisplayName').textContent = profile.fullname;
  document.getElementById('rightUserName').textContent = profile.fullname;
  document.getElementById('rightUserHandle').textContent = `@${profile.username}`;

  const rightAvatarImg = document.getElementById('rightAvatarImg');
  if (rightAvatarImg) {
    rightAvatarImg.onerror = () => { rightAvatarImg.onerror = null; rightAvatarImg.src = DEFAULT_AVATAR_URL; };
    rightAvatarImg.src = avatarSrc;
  }
  const mobileAvatarImg = document.getElementById('mobileAvatarImg');
  if (mobileAvatarImg) {
    mobileAvatarImg.onerror = () => { mobileAvatarImg.onerror = null; mobileAvatarImg.src = DEFAULT_AVATAR_URL; };
    mobileAvatarImg.src = avatarSrc;
  }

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
  render21Days(profile);
  renderLeaderboard(profile);
  renderStudyMatches(profile, m);
  renderWeeklySummary(tasks);
}

function renderTasks(tasks) {
  const dashToday = document.getElementById('dashboardTodayTasks');
  const dashDeadlines = document.getElementById('dashboardDeadlines');
  const fullList = document.getElementById('fullTaskList');

  dashToday.innerHTML = '';
  dashDeadlines.innerHTML = '';
  fullList.innerHTML = '';

  if (tasks.length === 0) {
    const empty = '<div class="empty-state">Chưa có nhiệm vụ nào. Hãy thêm môn học đầu tiên để bắt đầu theo dõi tiến độ.</div>';
    dashToday.innerHTML = empty;
    dashDeadlines.innerHTML = empty;
    fullList.innerHTML = empty;
    return;
  }

  tasks.forEach((task, idx) => {
    const accent = `accent-${idx % 4}`;
    const safeSubj = escapeHtml(task.subject);
    const safeTitle = escapeHtml(task.title);
    const safeDate = escapeHtml(task.deadline);

    const pillClass = task.status === 'done' ? 'done' : task.status === 'missed' ? 'missed' : 'pending';
    const pillText =
      task.status === 'done'
        ? 'Hoàn thành'
        : task.status === 'missed'
        ? 'Trễ hạn'
        : `+${task.xp} XP`;

    const viewBtn = task.proof_url
      ? `<button type="button" class="btn-chip view-proof" onclick="openImageViewer(${task.id})">Xem ảnh</button>`
      : '';

    // Dashboard Today (tối đa 5 mục gần nhất)
    if (idx < 5) {
      const c1 = document.createElement('div');
      c1.className = `task-card ${accent}`;
      c1.innerHTML = `
        <div class="task-meta">
          <div class="task-subject-row">
            <span class="subject-tag">${safeSubj}</span>
            <span class="xp-tag">+${task.xp} XP</span>
          </div>
          <h4>${safeTitle}</h4>
        </div>
        <div class="task-actions">
          ${
            task.status === 'pending'
              ? `<button type="button" class="btn-chip verify" onclick="openProofModal(${task.id})">Nộp bằng chứng</button>
                 <button type="button" class="btn-chip miss" onclick="missTask(${task.id})">Trễ</button>`
              : `${viewBtn}<span class="state-pill ${pillClass}">${pillText}</span>`
          }
        </div>
      `;
      dashToday.appendChild(c1);

      const c2 = document.createElement('div');
      c2.className = `task-card accent-${(idx + 1) % 4}`;
      c2.innerHTML = `
        <div class="task-meta">
          <div class="task-subject-row">
            <span class="subject-tag">${safeSubj}</span>
          </div>
          <h4>${safeTitle}</h4>
          <p>Hạn chót: ${safeDate}</p>
        </div>
        <div class="task-actions">
          ${viewBtn}
          <span class="state-pill ${pillClass}">${pillText}</span>
        </div>
      `;
      dashDeadlines.appendChild(c2);
    }

    // Full Task List
    const cFull = document.createElement('div');
    cFull.className = `task-card ${accent}`;
    cFull.innerHTML = `
      <div class="task-meta">
        <div class="task-subject-row">
          <span class="subject-tag">${safeSubj}</span>
          <span class="xp-tag">Hạn: ${safeDate} • +${task.xp} XP</span>
        </div>
        <h4>${safeTitle}</h4>
        ${task.proof_note ? `<p>Ghi chú: ${escapeHtml(task.proof_note)}</p>` : ''}
      </div>
      <div class="task-actions">
        ${
          task.status === 'pending'
            ? `<button type="button" class="btn-chip verify" onclick="openProofModal(${task.id})">Nộp bằng chứng</button>
               <button type="button" class="btn-chip miss" onclick="missTask(${task.id})">Bỏ lỡ</button>`
            : `${viewBtn}<span class="state-pill ${pillClass}">${pillText}</span>`
        }
        <button type="button" class="btn-chip delete" title="Xóa nhiệm vụ" onclick="deleteTask(${task.id})" aria-label="Xóa nhiệm vụ">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `;
    fullList.appendChild(cFull);
  });
}

// ================= NỘP & XEM ẢNH BẰNG CHỨNG =================
window.openProofModal = function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task) return;
  appState.pendingProofTaskId = taskId;
  document.getElementById('proofTaskTitle').textContent = `${task.subject} — ${task.title}`;
  document.getElementById('proofUploadForm').reset();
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
  const note = document.getElementById('proofNoteInput').value.trim();
  const submitBtn = document.getElementById('submitProofBtn');

  if (!task || !file) {
    showInlineAlert('proofError', 'Vui lòng chọn ảnh bằng chứng trước khi xác nhận.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang tải lên...';
  showInlineAlert('proofError', '');

  try {
    let proofUrl = '';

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

      const { error: updErr } = await backend
        .from('tasks')
        .update({ status: 'done', proof_url: proofUrl, proof_note: note })
        .eq('id', taskId)
        .eq('user_id', appState.userId);
      if (updErr) throw updErr;
    } else {
      proofUrl = await compressImageToDataURL(file);
    }

    task.status = 'done';
    task.proof_url = proofUrl;
    task.proof_note = note;
    appState.profile.xp += task.xp;

    await syncProfileStats();
    closeProofModal();
    renderAll();
    showToast(`Đã lưu bằng chứng hoàn thành và cộng +${task.xp} XP.`, 'success');
  } catch (err) {
    showInlineAlert('proofError', 'Không thể tải ảnh lên lúc này. Vui lòng thử lại.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Xác nhận & Nhận XP';
  }
});

window.openImageViewer = function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task || !task.proof_url) return;
  document.getElementById('viewerTitle').textContent = `Bằng chứng — ${task.subject}`;
  document.getElementById('viewerImg').src = task.proof_url;
  document.getElementById('viewerNote').textContent = task.proof_note || task.title;
  document.getElementById('imageViewerModal').classList.remove('hidden');
};

document.getElementById('closeViewerModal').addEventListener('click', () => {
  document.getElementById('imageViewerModal').classList.add('hidden');
});

// ================= ẢNH ĐẠI DIỆN (AVATAR) & ẢNH MẶC ĐỊNH =================
function cropAvatarToSquare(file, size = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - side) / 2);
        const sy = Math.floor((img.height - side) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        canvas.toBlob(
          blob => {
            if (!blob) {
              reject(new Error('Không thể xử lý ảnh đại diện.'));
              return;
            }
            resolve({ dataUrl, blob });
          },
          'image/jpeg',
          0.86
        );
      };
      img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

function openAvatarModal() {
  if (!appState.profile) return;
  appState.pendingAvatar = null;
  document.getElementById('avatarUploadForm').reset();
  showInlineAlert('avatarError', '');

  const hasCustom = Boolean(appState.profile.avatar_url && appState.profile.avatar_url.trim());
  const previewImg = document.getElementById('avatarPreviewImg');
  previewImg.onerror = () => { previewImg.onerror = null; previewImg.src = DEFAULT_AVATAR_URL; };
  previewImg.src = getAvatarUrl(appState.profile);

  const statusBadge = document.getElementById('avatarStatusBadge');
  statusBadge.textContent = hasCustom ? 'Đang dùng ảnh cá nhân' : 'Đang dùng ảnh mặc định';
  statusBadge.classList.toggle('custom', hasCustom);

  document.getElementById('saveAvatarBtn').disabled = true;
  document.getElementById('resetAvatarBtn').disabled = !hasCustom;
  document.getElementById('avatarModal').classList.remove('hidden');
}

function closeAvatarModal() {
  appState.pendingAvatar = null;
  document.getElementById('avatarModal').classList.add('hidden');
}

document.getElementById('rightAvatarBtn').addEventListener('click', openAvatarModal);
document.getElementById('mobileAvatarBtn').addEventListener('click', openAvatarModal);
document.getElementById('closeAvatarModal').addEventListener('click', closeAvatarModal);
document.getElementById('cancelAvatarBtn').addEventListener('click', closeAvatarModal);

document.getElementById('avatarFileInput').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showInlineAlert('avatarError', 'Dung lượng ảnh vượt quá 5MB. Vui lòng chọn ảnh nhẹ hơn.');
    return;
  }
  showInlineAlert('avatarError', '');
  try {
    const cropped = await cropAvatarToSquare(file, 256);
    appState.pendingAvatar = cropped;
    document.getElementById('avatarPreviewImg').src = cropped.dataUrl;
    const statusBadge = document.getElementById('avatarStatusBadge');
    statusBadge.textContent = 'Ảnh mới (chưa lưu)';
    statusBadge.classList.add('custom');
    document.getElementById('saveAvatarBtn').disabled = false;
  } catch (err) {
    showInlineAlert('avatarError', err.message || 'Không thể xử lý ảnh. Vui lòng chọn ảnh khác.');
  }
});

document.getElementById('avatarUploadForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!appState.profile || !appState.pendingAvatar) return;

  const saveBtn = document.getElementById('saveAvatarBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Đang lưu...';
  showInlineAlert('avatarError', '');

  try {
    let finalAvatarUrl = appState.pendingAvatar.dataUrl;

    if (appState.mode === 'remote') {
      const bucket = CFG.STORAGE_BUCKET || 'task-proofs';
      const filePath = `${appState.userId}/avatar_${Date.now()}.jpg`;
      const { error: uploadErr } = await backend.storage
        .from(bucket)
        .upload(filePath, appState.pendingAvatar.blob, {
          contentType: 'image/jpeg',
          upsert: true
        });
      if (uploadErr) throw uploadErr;

      const { data: pub } = backend.storage.from(bucket).getPublicUrl(filePath);
      finalAvatarUrl = pub.publicUrl;

      const { error: updErr } = await backend
        .from('profiles')
        .update({ avatar_url: finalAvatarUrl, updated_at: new Date().toISOString() })
        .eq('id', appState.userId);
      if (updErr) throw updErr;
    }

    appState.profile.avatar_url = finalAvatarUrl;
    await syncProfileStats();
    closeAvatarModal();
    renderAll();
    showToast('Đã cập nhật ảnh đại diện thành công.', 'success');
  } catch (err) {
    showInlineAlert('avatarError', 'Không thể lưu ảnh đại diện. Hãy đảm bảo đã chạy file supabase-setup.sql mới nhất.');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Lưu ảnh đại diện';
  }
});

document.getElementById('resetAvatarBtn').addEventListener('click', async () => {
  if (!appState.profile) return;
  const resetBtn = document.getElementById('resetAvatarBtn');
  resetBtn.disabled = true;
  showInlineAlert('avatarError', '');

  try {
    if (appState.mode === 'remote') {
      const { error } = await backend
        .from('profiles')
        .update({ avatar_url: null, updated_at: new Date().toISOString() })
        .eq('id', appState.userId);
      if (error) throw error;
    }

    appState.profile.avatar_url = null;
    await syncProfileStats();
    closeAvatarModal();
    renderAll();
    showToast('Đã khôi phục về ảnh đại diện mặc định.');
  } catch (err) {
    resetBtn.disabled = false;
    showInlineAlert('avatarError', 'Không thể khôi phục ảnh mặc định lúc này. Vui lòng thử lại.');
  }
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

document.getElementById('simulateDayBtn').addEventListener('click', async () => {
  const hasPending = appState.tasks.some(t => t.status === 'pending');
  if (hasPending) {
    appState.profile.xp = Math.max(0, appState.profile.xp - 30);
    appState.profile.streak = 0;
    await syncProfileStats();
    renderAll();
    showToast('Còn nhiệm vụ chưa nộp bằng chứng: trừ 30 XP và đặt lại chuỗi.', 'error');
    return;
  }
  await performDailyCheckIn(25, 'endday');
});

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
  window.__midnightWatcherId = setInterval(() => {
    const nowStr = getLocalDateStr();
    if (nowStr !== lastRenderedDateStr) {
      lastRenderedDateStr = nowStr;
      if (appState.profile) {
        const today = new Date();
        document.getElementById('deadlineInput').value = nowStr;
        document.getElementById('currentDateLabel').textContent = today.toLocaleDateString('vi-VN');
        document.getElementById('heroDateLine').textContent =
          `Kế hoạch học tập • ${today.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}`;
        renderAll();
      }
      return;
    }
    const countdownEl = document.getElementById('nextDayCountdown');
    const countdownBox = document.getElementById('checkinCountdownBox');
    if (countdownEl && countdownBox && !countdownBox.classList.contains('hidden')) {
      countdownEl.textContent = getCountdownToMidnight();
    }
  }, 1000);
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
    const rowAvatar = escapeHtml(getAvatarUrl(row));
    tr.innerHTML = `
      <td><span class="rank-num ${rankClass}">#${rank}</span></td>
      <td>
        <div class="table-user-cell">
          <img class="table-avatar" src="${rowAvatar}" onerror="this.onerror=null;this.src=DEFAULT_AVATAR_URL" alt="" />
          <span>${escapeHtml(row.fullname)}${isMe ? ' — Bạn' : ''}</span>
        </div>
      </td>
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
  const mySubjects = m.uniqueSubjects;
  const peers = appState.allProfiles.filter(p => p.id !== currentProfile.id);
  const container = document.getElementById('studyMatchGrid');
  container.innerHTML = '';

  const filtered = peers.filter(peer => {
    const pSubj = peer.subjects || [];
    const shared = pSubj.filter(s => mySubjects.includes(s));
    if (filter === 'shared-subject') return shared.length > 0;
    if (filter === 'same-count') return pSubj.length === mySubjects.length;
    if (filter === 'same-late') return peer.most_late_subject === m.mostLateSubject && m.mostLateSubject !== 'Chưa có';
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = '<div class="empty-state full-span">Chưa có học viên nào phù hợp với bộ lọc hiện tại.</div>';
    return;
  }

  filtered.forEach((peer, index) => {
    const pSubj = peer.subjects || [];
    const shared = pSubj.filter(s => mySubjects.includes(s));
    if (index === 0) {
      document.getElementById('smartTipText').innerHTML = `Bạn và <strong>${escapeHtml(peer.fullname)}</strong> ${
        shared.length > 0 ? `đều đang học <strong>${escapeHtml(shared[0])}</strong>` : 'có nhịp độ học tập tương đồng'
      }. Kết nối để cùng nhắc bài và duy trì chuỗi.`;
    }
    const peerAvatar = escapeHtml(getAvatarUrl(peer));
    const card = document.createElement('div');
    card.className = 'match-card';
    card.innerHTML = `
      <div>
        <div class="match-card-top">
          <div class="match-peer-info">
            <img class="match-avatar" src="${peerAvatar}" onerror="this.onerror=null;this.src=DEFAULT_AVATAR_URL" alt="" />
            <div>
              <h4>${escapeHtml(peer.fullname)}</h4>
              <p>${pSubj.length} môn học • Môn cần chú ý: ${escapeHtml(peer.most_late_subject || 'Chưa có')}</p>
            </div>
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
      <button type="button" class="btn btn-outline btn-sm full-width" onclick="connectBuddy(this, '${escapeHtml(peer.fullname)}')">Gửi lời mời học cùng</button>
    `;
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
      bySubject[t.subject].xpDelta += t.xp;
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

  if (!comment) return;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang gửi...';

  try {
    if (appState.mode === 'remote') {
      await backend.from('feedbacks').insert({
        user_id: appState.userId,
        rating,
        favorite_feature,
        comment
      });
    }
    document.getElementById('feedbackSuccessMsg').classList.remove('hidden');
    document.getElementById('fbComment').value = '';
    showToast('Cảm ơn bạn đã gửi đánh giá.', 'success');
  } catch (err) {
    showToast('Chưa thể gửi đánh giá lúc này. Vui lòng thử lại.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Gửi đánh giá';
  }
});

// ================= KHỞI CHẠY =================
function enterApp() {
  document.getElementById('authPortal').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');
  const today = new Date();
  lastRenderedDateStr = getLocalDateStr(today);
  document.getElementById('deadlineInput').value = lastRenderedDateStr;
  document.getElementById('currentDateLabel').textContent = today.toLocaleDateString('vi-VN');
  document.getElementById('heroDateLine').textContent =
    `Kế hoạch học tập • ${today.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}`;
  if (CFG.GOOGLE_FORM_URL) {
    document.getElementById('googleFormLink').href = CFG.GOOGLE_FORM_URL;
  }
  startMidnightWatcher();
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

bootstrap();

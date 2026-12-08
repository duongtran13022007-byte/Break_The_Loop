// ================= KHỞI TẠO SUPABASE HOẶC CHẾ ĐỘ DEMO CỤC BỘ =================
const CFG = window.SUPABASE_CONFIG || {};
const isSupabaseConfigured =
  Boolean(CFG.URL && CFG.ANON_KEY) &&
  !CFG.URL.includes('YOUR_SUPABASE_URL') &&
  !CFG.ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY') &&
  typeof window.supabase !== 'undefined';

const sb = isSupabaseConfigured
  ? window.supabase.createClient(CFG.URL, CFG.ANON_KEY)
  : null;

const STORAGE_LOCAL_KEY = 'studystreak_v2_local_db';
const STORAGE_LOCAL_USER = 'studystreak_v2_local_current';

const DEMO_PEERS = [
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

let appState = {
  mode: isSupabaseConfigured ? 'cloud' : 'local',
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

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add('hidden'), 3500);
}
window.showToast = showToast;

function updateModeBadges() {
  const authBadge = document.getElementById('authModeBadge');
  const syncBox = document.getElementById('sidebarSyncStatus');
  const syncText = document.getElementById('syncStatusText');

  if (appState.mode === 'cloud') {
    authBadge.textContent = '☁️ Đã kết nối Supabase Cloud (Đồng bộ đa thiết bị & Lưu ảnh)';
    authBadge.classList.add('cloud');
    syncBox.classList.add('cloud');
    syncText.textContent = 'Supabase Cloud đã bật';
  } else {
    authBadge.textContent = '💻 Chế độ Demo cục bộ (Dán khóa vào config.js để bật Cloud)';
    authBadge.classList.remove('cloud');
    syncBox.classList.remove('cloud');
    syncText.textContent = 'Chế độ Demo cục bộ';
  }

  if (CFG.GOOGLE_FORM_URL) {
    document.getElementById('googleFormLink').href = CFG.GOOGLE_FORM_URL;
  }
}

function createSampleTasks() {
  const today = new Date().toISOString().split('T')[0];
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
      title: 'Cài đặt cây nhị phân tìm kiếm (BST)',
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
      title: 'Luyện nghe 2 đề Part 3 & Part 4',
      deadline: today,
      xp: 30,
      status: 'done',
      late_count: 0,
      proof_url: null,
      proof_note: 'Đã chấm điểm 28/30 câu'
    }
  ];
}

// ================= KHO DỮ LIỆU LOCAL (DỰ PHÒNG DEMO) =================
function getLocalDB() {
  return JSON.parse(localStorage.getItem(STORAGE_LOCAL_KEY)) || {};
}

function saveLocalDB(db) {
  localStorage.setItem(STORAGE_LOCAL_KEY, JSON.stringify(db));
}

function persistLocalCurrentState() {
  const db = getLocalDB();
  if (!appState.userId || !db[appState.userId]) return;
  db[appState.userId].profile = appState.profile;
  db[appState.userId].tasks = appState.tasks;
  saveLocalDB(db);
}

// ================= TÍNH TOÁN CHỈ SỐ & ĐỒNG BỘ PROFILE =================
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

  if (appState.mode === 'cloud') {
    const { error } = await sb
      .from('profiles')
      .update({
        streak: appState.profile.streak,
        xp: appState.profile.xp,
        completed_days_21: appState.profile.completed_days_21,
        subjects: appState.profile.subjects,
        most_late_subject: appState.profile.most_late_subject,
        completion_rate: appState.profile.completion_rate,
        updated_at: new Date().toISOString()
      })
      .eq('id', appState.userId);
    if (error) console.error('Lỗi đồng bộ profile:', error);
    await fetchAllProfilesCloud();
  } else {
    persistLocalCurrentState();
    appState.allProfiles = [...DEMO_PEERS, appState.profile];
  }
}

async function fetchAllProfilesCloud() {
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .order('completion_rate', { ascending: false })
    .order('xp', { ascending: false });

  if (!error && data) {
    appState.allProfiles = data;
  }
}

async function loadCloudUserData(user) {
  appState.userId = user.id;

  // 1. Tải hoặc tạo mới profile
  let { data: profile, error: pErr } = await sb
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
      streak: 1,
      xp: 50,
      completed_days_21: [1],
      subjects: [],
      most_late_subject: 'Chưa có',
      completion_rate: 0
    };
    const { data: inserted, error: insErr } = await sb
      .from('profiles')
      .insert(newProfile)
      .select()
      .single();
    if (insErr) throw insErr;
    profile = inserted;
  } else if (pErr) {
    throw pErr;
  }

  // 2. Tải danh sách tasks
  const { data: tasks, error: tErr } = await sb
    .from('tasks')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (tErr) throw tErr;

  appState.profile = profile;
  appState.tasks = tasks || [];

  await fetchAllProfilesCloud();
  enterApp();
}

// ================= XỬ LÝ CỔNG ĐĂNG NHẬP / ĐĂNG KÝ =================
document.querySelectorAll('.auth-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const mode = tab.dataset.authTab;
    document.getElementById('loginForm').classList.toggle('hidden', mode !== 'login');
    document.getElementById('registerForm').classList.toggle('hidden', mode !== 'register');
  });
});

document.getElementById('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value.trim();
  const errEl = document.getElementById('loginError');
  const btn = document.getElementById('loginSubmitBtn');
  errEl.textContent = '';

  if (appState.mode === 'cloud') {
    btn.disabled = true;
    btn.textContent = 'Đang đăng nhập...';
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    btn.disabled = false;
    btn.textContent = 'Vào bàn học ngay';
    if (error) {
      errEl.textContent = 'Đăng nhập thất bại: ' + error.message;
      return;
    }
    try {
      await loadCloudUserData(data.user);
      showToast('☁️ Đã đồng bộ dữ liệu tài khoản từ Supabase!');
    } catch (loadErr) {
      errEl.textContent = 'Lỗi tải dữ liệu: ' + loadErr.message;
    }
  } else {
    const db = getLocalDB();
    if (!db[email] || db[email].password !== password) {
      errEl.textContent = 'Sai email hoặc mật khẩu (hoặc bấm nút Demo bên dưới).';
      return;
    }
    localStorage.setItem(STORAGE_LOCAL_USER, email);
    appState.userId = email;
    appState.profile = db[email].profile;
    appState.tasks = db[email].tasks;
    appState.allProfiles = [...DEMO_PEERS, appState.profile];
    enterApp();
  }
});

document.getElementById('registerForm').addEventListener('submit', async e => {
  e.preventDefault();
  const fullname = document.getElementById('regFullname').value.trim();
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const password = document.getElementById('regPassword').value.trim();
  const errEl = document.getElementById('regError');
  const btn = document.getElementById('regSubmitBtn');
  errEl.textContent = '';

  if (appState.mode === 'cloud') {
    btn.disabled = true;
    btn.textContent = 'Đang tạo tài khoản...';
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { fullname } }
    });
    btn.disabled = false;
    btn.textContent = 'Đăng ký & Bắt đầu 21 ngày';

    if (error) {
      errEl.textContent = 'Không thể đăng ký: ' + error.message;
      return;
    }
    if (!data.session) {
      errEl.style.color = '#10B981';
      errEl.textContent = 'Đăng ký thành công! Vui lòng kiểm tra email để xác nhận (hoặc tắt Confirm Email trong Supabase).';
      return;
    }
    await loadCloudUserData(data.user);
    showToast(`🎉 Chào mừng ${fullname} gia nhập StudyStreak Cloud!`);
  } else {
    const db = getLocalDB();
    if (db[email]) {
      errEl.textContent = 'Email này đã được đăng ký!';
      return;
    }
    const newUser = {
      password,
      profile: {
        id: email,
        fullname,
        username: email.split('@')[0],
        streak: 1,
        xp: 50,
        completed_days_21: [1],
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
    appState.allProfiles = [...DEMO_PEERS, appState.profile];
    enterApp();
    showToast(`Chào mừng ${fullname} bắt đầu thử thách 21 ngày!`);
  }
});

document.getElementById('demoLoginBtn').addEventListener('click', () => {
  appState.mode = 'local';
  updateModeBadges();
  const demoEmail = 'demo@studystreak.vn';
  const db = getLocalDB();
  if (!db[demoEmail]) {
    db[demoEmail] = {
      password: 'demo',
      profile: {
        id: demoEmail,
        fullname: 'Nguyễn Minh Anh',
        username: 'minhanh2026',
        streak: 5,
        xp: 420,
        completed_days_21: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        subjects: ['Giải tích 1', 'Cấu trúc dữ liệu', 'Tiếng Anh B1'],
        most_late_subject: 'Giải tích 1',
        completion_rate: 33
      },
      tasks: createSampleTasks()
    };
    saveLocalDB(db);
  }
  localStorage.setItem(STORAGE_LOCAL_USER, demoEmail);
  appState.userId = demoEmail;
  appState.profile = db[demoEmail].profile;
  appState.tasks = db[demoEmail].tasks;
  appState.allProfiles = [...DEMO_PEERS, appState.profile];
  enterApp();
  showToast('Đã vào nhanh bằng tài khoản Demo!');
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  if (appState.mode === 'cloud' && sb) {
    await sb.auth.signOut();
  }
  localStorage.removeItem(STORAGE_LOCAL_USER);
  appState.userId = null;
  appState.profile = null;
  appState.tasks = [];
  if (isSupabaseConfigured) appState.mode = 'cloud';
  updateModeBadges();
  document.getElementById('appShell').classList.add('hidden');
  document.getElementById('authPortal').classList.remove('hidden');
});

// ================= ĐIỀU HƯỚNG SIDEBAR =================
function switchView(viewName) {
  document.querySelectorAll('.nav-item[data-view]').forEach(btn => {
    const isMatch = btn.dataset.view === viewName;
    btn.classList.toggle('active', isMatch);
    const existingDot = btn.querySelector('.active-dot');
    if (isMatch && !existingDot) {
      const dot = document.createElement('span');
      dot.className = 'active-dot';
      btn.appendChild(dot);
    } else if (!isMatch && existingDot) {
      existingDot.remove();
    }
  });
  document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('hidden'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.remove('hidden');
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

  document.getElementById('userDisplayName').textContent = profile.fullname;
  document.getElementById('rightUserName').textContent = profile.fullname;
  document.getElementById('rightUserHandle').textContent = `@${profile.username}`;
  document.getElementById('rightAvatarLetter').textContent = profile.fullname.charAt(0).toUpperCase();

  document.getElementById('statStreak').textContent = profile.streak;
  document.getElementById('statLevel').textContent = m.level;
  document.getElementById('statXP').textContent = profile.xp;
  document.getElementById('stat21Days').textContent = (profile.completed_days_21 || []).length;

  document.getElementById('rightTotalXP').textContent = profile.xp;
  document.getElementById('rightLevel').textContent = m.level;
  document.getElementById('rightCompletion').textContent = `${m.completionRate}%`;
  document.getElementById('badgeName').textContent =
    profile.streak >= 14 ? 'Bạch Kim 21N' : profile.streak >= 5 ? 'Chiến binh 21N' : 'Khởi động';

  document.getElementById('completionPercentText').textContent = `${m.completionRate}%`;
  const sweepDeg = Math.round((m.completionRate / 100) * 180);
  document.getElementById('completionGaugeFill').style.background =
    `conic-gradient(from -90deg at 50% 50%, #6C5CE7 0deg ${sweepDeg}deg, #ECEBF5 ${sweepDeg}deg 180deg, transparent 180deg)`;

  document.getElementById('todayTaskCount').textContent = `${m.done}/${m.total}`;
  document.getElementById('todayRingGauge').style.background =
    `conic-gradient(#FACC15 0% ${m.completionRate}%, #ECEBF5 ${m.completionRate}% 100%)`;

  document.getElementById('mostLateSubject').textContent = m.mostLateSubject;
  document.getElementById('lateCountText').textContent =
    m.maxLate > 0 ? `Trễ ${m.maxLate} lần` : 'Đúng hạn 100%';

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
    const emptyMsg = '<div class="card-panel" style="font-size:13px; color:#7B7A96;">Chưa có nhiệm vụ nào. Hãy thêm môn học & deadline đầu tiên của bạn!</div>';
    dashToday.innerHTML = emptyMsg;
    dashDeadlines.innerHTML = emptyMsg;
    fullList.innerHTML = emptyMsg;
    return;
  }

  tasks.forEach((task, idx) => {
    const pastelClass = `pastel-${idx % 4}`;
    const safeSubj = escapeHtml(task.subject);
    const safeTitle = escapeHtml(task.title);
    const safeDate = escapeHtml(task.deadline);
    const statusLabel =
      task.status === 'done'
        ? '✅ Đã xong'
        : task.status === 'missed'
        ? '❌ Trễ (-30 XP)'
        : `⏳ +${task.xp} XP`;

    const proofBtn = task.proof_url
      ? `<button class="btn-xs btn-proof-view" onclick="openImageViewer(${task.id})">📷 Xem ảnh</button>`
      : '';

    // Dashboard Today
    const c1 = document.createElement('div');
    c1.className = `task-item-card ${pastelClass}`;
    c1.innerHTML = `
      <div class="task-info">
        <h4>${safeSubj}</h4>
        <p>${safeTitle}</p>
      </div>
      <div class="task-actions">
        ${
          task.status === 'pending'
            ? `<button class="btn-xs btn-done" onclick="openProofModal(${task.id})">📷 Nộp bài</button>
               <button class="btn-xs btn-miss" onclick="missTask(${task.id})">Trễ</button>`
            : `${proofBtn}<span class="status-pill">${statusLabel}</span>`
        }
      </div>
    `;
    dashToday.appendChild(c1);

    // Dashboard Deadlines
    const c2 = document.createElement('div');
    c2.className = `task-item-card pastel-${(idx + 2) % 4}`;
    c2.innerHTML = `
      <div class="task-info">
        <h4>${safeSubj}</h4>
        <p>Hạn: ${safeDate}</p>
      </div>
      <div class="task-actions">
        ${proofBtn}
        <span class="status-pill">${statusLabel}</span>
      </div>
    `;
    dashDeadlines.appendChild(c2);

    // Full Task List
    const cFull = document.createElement('div');
    cFull.className = `task-item-card ${pastelClass}`;
    cFull.innerHTML = `
      <div class="task-info">
        <h4>${safeSubj} — ${safeTitle}</h4>
        <p>Deadline: ${safeDate} • Giá trị: +${task.xp} XP ${task.proof_note ? `• Ghi chú: ${escapeHtml(task.proof_note)}` : ''}</p>
      </div>
      <div class="task-actions">
        ${
          task.status === 'pending'
            ? `<button class="btn-xs btn-done" onclick="openProofModal(${task.id})">📷 Nộp ảnh bằng chứng (+${task.xp} XP)</button>
               <button class="btn-xs btn-miss" onclick="missTask(${task.id})">Bỏ lỡ (-30 XP)</button>`
            : `${proofBtn}<span class="status-pill">${statusLabel}</span>`
        }
      </div>
    `;
    fullList.appendChild(cFull);
  });
}

// ================= TẢI ẢNH BẰNG CHỨNG HOÀN THÀNH =================
window.openProofModal = function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task) return;
  appState.pendingProofTaskId = taskId;
  document.getElementById('proofTaskTitle').textContent = `${task.subject} — ${task.title}`;
  document.getElementById('proofUploadForm').reset();
  document.getElementById('proofPreviewImg').classList.add('hidden');
  document.getElementById('uploadPlaceholder').classList.remove('hidden');
  document.getElementById('proofError').textContent = '';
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
    document.getElementById('proofError').textContent = 'Ảnh quá lớn! Vui lòng chọn ảnh dưới 5MB.';
    return;
  }
  document.getElementById('proofError').textContent = '';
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
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.75));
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
  const errEl = document.getElementById('proofError');
  const submitBtn = document.getElementById('submitProofBtn');

  if (!task || !file) {
    errEl.textContent = 'Vui lòng chọn 1 ảnh bằng chứng trước khi nộp.';
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang tải ảnh lên...';
  errEl.textContent = '';

  try {
    let proofUrl = '';

    if (appState.mode === 'cloud') {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const filePath = `${appState.userId}/task_${taskId}_${Date.now()}.${ext}`;
      const bucket = CFG.STORAGE_BUCKET || 'task-proofs';

      const { error: uploadErr } = await sb.storage
        .from(bucket)
        .upload(filePath, file, { upsert: true });
      if (uploadErr) throw uploadErr;

      const { data: pub } = sb.storage.from(bucket).getPublicUrl(filePath);
      proofUrl = pub.publicUrl;

      const { error: updErr } = await sb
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
    showToast(`🎉 Đã lưu ảnh bằng chứng! Bạn nhận được +${task.xp} XP!`);
  } catch (err) {
    errEl.textContent = 'Lỗi tải ảnh: ' + err.message;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Tải ảnh & Nhận XP';
  }
});

// Xem lại ảnh bằng chứng
window.openImageViewer = function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task || !task.proof_url) return;
  document.getElementById('viewerTitle').textContent = `Bằng chứng: ${task.subject}`;
  document.getElementById('viewerImg').src = task.proof_url;
  document.getElementById('viewerNote').textContent = task.proof_note
    ? `Ghi chú: ${task.proof_note}`
    : task.title;
  document.getElementById('imageViewerModal').classList.remove('hidden');
};

document.getElementById('closeViewerModal').addEventListener('click', () => {
  document.getElementById('imageViewerModal').classList.add('hidden');
});

// ================= BỎ LỠ NHIỆM VỤ (TRỪ ĐIỂM KỶ LUẬT) =================
window.missTask = async function (taskId) {
  const task = appState.tasks.find(t => t.id === taskId);
  if (!task || task.status !== 'pending') return;

  task.status = 'missed';
  task.late_count = (task.late_count || 0) + 1;
  appState.profile.xp = Math.max(0, appState.profile.xp - 30);
  appState.profile.streak = Math.max(0, appState.profile.streak - 1);

  if (appState.mode === 'cloud') {
    await sb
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
  showToast('⚠️ Bạn đã trễ deadline! Bị trừ -30 XP và giảm 1 ngày Streak.');
};

// ================= THÊM MÔN HỌC & NHIỆM VỤ MỚI =================
document.getElementById('addTaskForm').addEventListener('submit', async e => {
  e.preventDefault();
  const subject = document.getElementById('subjectInput').value.trim();
  const title = document.getElementById('taskTitleInput').value.trim();
  const deadline = document.getElementById('deadlineInput').value;
  const xp = parseInt(document.getElementById('xpRewardInput').value, 10);

  if (appState.mode === 'cloud') {
    const { data, error } = await sb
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
      showToast('❌ Lỗi thêm nhiệm vụ: ' + error.message);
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
  document.getElementById('deadlineInput').value = new Date().toISOString().split('T')[0];
  await syncProfileStats();
  renderAll();
  showToast(`📚 Đã thêm môn "${subject}" thành công!`);
});

// ================= KIỂM TRA CUỐI NGÀY & THỬ THÁCH 21 NGÀY =================
document.getElementById('simulateDayBtn').addEventListener('click', async () => {
  const hasPending = appState.tasks.some(t => t.status === 'pending');
  if (hasPending) {
    appState.profile.xp = Math.max(0, appState.profile.xp - 30);
    appState.profile.streak = 0;
    showToast('⚠️ Còn nhiệm vụ chưa nộp bằng chứng! Bị trừ -30 XP và mất chuỗi Streak.');
  } else {
    appState.profile.streak += 1;
    const days = appState.profile.completed_days_21 || [];
    const nextDay = days.length + 1;
    if (nextDay <= 21 && !days.includes(nextDay)) {
      days.push(nextDay);
      appState.profile.completed_days_21 = days;
    }
    appState.profile.xp += 25;
    showToast(`🔥 Giữ chuỗi thành công! Streak tăng lên ${appState.profile.streak} ngày (+25 XP).`);
  }
  await syncProfileStats();
  renderAll();
});

function render21Days(profile) {
  const grid = document.getElementById('grid21Days');
  grid.innerHTML = '';
  const completed = profile.completed_days_21 || [];
  document.getElementById('challengeSummaryTag').textContent = `Đã hoàn thành ${completed.length}/21 ngày`;

  for (let d = 1; d <= 21; d++) {
    const done = completed.includes(d);
    const cell = document.createElement('div');
    cell.className = `day-cell ${done ? 'completed' : ''}`;
    cell.innerHTML = `<span>Ngày ${d}</span><small>${done ? '🔥' : '•'}</small>`;
    cell.addEventListener('click', async () => {
      if (!done) {
        completed.push(d);
        profile.completed_days_21 = completed;
        profile.xp += 15;
        await syncProfileStats();
        renderAll();
        showToast(`Đã điểm danh Ngày ${d} (+15 XP)!`);
      }
    });
    grid.appendChild(cell);
  }
}

// ================= ĐUA TOP & GHÉP CẶP THÔNG MINH =================
function renderLeaderboard(currentProfile) {
  const list = [...appState.allProfiles].sort(
    (a, b) => (b.completion_rate || 0) - (a.completion_rate || 0) || (b.xp || 0) - (a.xp || 0)
  );
  const tbody = document.getElementById('leaderboardBody');
  tbody.innerHTML = '';

  list.forEach((row, idx) => {
    const isMe = row.id === currentProfile.id;
    if (isMe) document.getElementById('rightRankNumber').textContent = idx + 1;
    const tr = document.createElement('tr');
    if (isMe) tr.className = 'highlight-row';
    tr.innerHTML = `
      <td><strong>#${idx + 1}</strong></td>
      <td>${escapeHtml(row.fullname)}${isMe ? ' (Bạn)' : ''}</td>
      <td>${(row.subjects || []).length} môn</td>
      <td>${row.streak || 0} 🔥</td>
      <td>${row.xp || 0} XP</td>
      <td><strong>${row.completion_rate || 0}%</strong></td>
    `;
    tbody.appendChild(tr);
  });
}

document.getElementById('refreshLeaderboardBtn').addEventListener('click', async () => {
  if (appState.mode === 'cloud') {
    await fetchAllProfilesCloud();
    renderAll();
    showToast('🔄 Đã cập nhật bảng xếp hạng mới nhất từ Supabase!');
  } else {
    renderAll();
    showToast('🔄 Đã làm mới bảng xếp hạng Demo!');
  }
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
    container.innerHTML = '<div class="card-panel full-span" style="font-size:13px; color:#7B7A96;">Chưa có học viên nào khớp tiêu chí lọc này. Hãy mời bạn bè đăng ký tài khoản để cùng đua top nhé!</div>';
    return;
  }

  filtered.forEach((peer, index) => {
    const pSubj = peer.subjects || [];
    const shared = pSubj.filter(s => mySubjects.includes(s));
    if (index === 0) {
      document.getElementById('smartTipText').innerHTML = `Bạn và <strong>${escapeHtml(peer.fullname)}</strong> ${
        shared.length > 0 ? `đều đang học <strong>${escapeHtml(shared[0])}</strong>` : `có cùng mục tiêu giữ chuỗi`
      }. Kết nối để nhắc nhau nộp bằng chứng đúng hạn nhé!`;
    }
    const card = document.createElement('div');
    card.className = 'match-card';
    card.innerHTML = `
      <h4>${escapeHtml(peer.fullname)} • ${peer.completion_rate || 0}% hoàn thiện</h4>
      <p style="font-size:12px; color:#7B7A96;">Đang học ${pSubj.length} môn • Hay trễ: <strong>${escapeHtml(peer.most_late_subject || 'Chưa có')}</strong></p>
      <div class="match-tags">
        ${
          shared.length > 0
            ? `<span class="tag-chip">Chung môn: ${escapeHtml(shared.join(', '))}</span>`
            : `<span class="tag-chip">Nhịp độ ${pSubj.length} môn</span>`
        }
        ${
          peer.most_late_subject === m.mostLateSubject && m.mostLateSubject !== 'Chưa có'
            ? `<span class="tag-chip">Cùng hay trễ: ${escapeHtml(peer.most_late_subject)}</span>`
            : ''
        }
      </div>
      <button class="btn-primary" onclick="showToast('Đã gửi lời mời ghép cặp học nhóm tới ${escapeHtml(peer.fullname)}!')">Ghép cặp nhắc bài</button>
    `;
    container.appendChild(card);
  });
}

document.getElementById('matchFilter').addEventListener('change', renderAll);

// ================= TÓM TẮT KẾT QUẢ TUẦN =================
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

  Object.entries(bySubject).forEach(([subj, stat]) => {
    const rate = Math.round((stat.done / stat.total) * 100);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escapeHtml(subj)}</strong></td>
      <td>${stat.total}</td>
      <td>${stat.done}</td>
      <td>${stat.missed}</td>
      <td><strong>${rate}%</strong></td>
      <td style="color:${stat.xpDelta >= 0 ? '#10B981' : '#EF4444'}; font-weight:700;">
        ${stat.xpDelta >= 0 ? `+${stat.xpDelta}` : stat.xpDelta} XP
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// ================= PHẢN HỒI NGƯỜI DÙNG =================
document.getElementById('quickFeedbackForm').addEventListener('submit', async e => {
  e.preventDefault();
  const rating = parseInt(document.getElementById('fbRating').value, 10);
  const favorite_feature = document.getElementById('fbFeature').value;
  const comment = document.getElementById('fbComment').value.trim();

  if (appState.mode === 'cloud') {
    await sb.from('feedbacks').insert({
      user_id: appState.userId,
      rating,
      favorite_feature,
      comment
    });
  }
  document.getElementById('feedbackSuccessMsg').classList.remove('hidden');
  e.target.reset();
  showToast('Cảm ơn bạn đã gửi phản hồi!');
});

// ================= KHỞI CHẠY ỨNG DỤNG =================
function enterApp() {
  document.getElementById('authPortal').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');
  const todayStr = new Date().toISOString().split('T')[0];
  document.getElementById('deadlineInput').value = todayStr;
  document.getElementById('currentDateLabel').textContent = new Date().toLocaleDateString('vi-VN');
  updateModeBadges();
  renderAll();
}

async function bootstrap() {
  updateModeBadges();
  if (appState.mode === 'cloud') {
    const { data } = await sb.auth.getSession();
    if (data?.session?.user) {
      try {
        await loadCloudUserData(data.session.user);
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
      appState.allProfiles = [...DEMO_PEERS, appState.profile];
      enterApp();
    }
  }
}

bootstrap();

// ================= FILE SỬA LỖI & BỔ SUNG TÍNH NĂNG AUTH (auth-fix.js) =================
// 1. Thêm nút Hiện / Ẩn mật khẩu cho cả form Đăng nhập và Đăng ký
// 2. Chuẩn hóa thông báo tiếng Việt: "Sai tên đăng nhập hoặc mật khẩu" khi nhập sai
// 3. Hiển thị thông báo rõ ràng "Đăng ký thành công!" sau khi tạo tài khoản

(function initAuthFix() {
  // --- 1. TÍNH NĂNG HIỆN / ẨN MẬT KHẨU ---
  function attachPasswordToggle(inputId) {
    const input = document.getElementById(inputId);
    if (!input || input.dataset.toggleAttached === 'true') return;
    input.dataset.toggleAttached = 'true';

    const wrapper = document.createElement('div');
    wrapper.className = 'password-input-wrap';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'toggle-password-btn';
    toggleBtn.setAttribute('aria-label', 'Hiện mật khẩu');
    toggleBtn.setAttribute('aria-pressed', 'false');
    toggleBtn.textContent = '👁️ Hiện';

    toggleBtn.addEventListener('click', () => {
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      toggleBtn.textContent = isHidden ? '🙈 Ẩn' : '👁️ Hiện';
      toggleBtn.setAttribute('aria-label', isHidden ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
      toggleBtn.setAttribute('aria-pressed', String(isHidden));
      input.focus();
    });

    wrapper.appendChild(toggleBtn);
  }

  attachPasswordToggle('loginPassword');
  attachPasswordToggle('regPassword');

  // Đặt lại ô mật khẩu về trạng thái ẩn khi chuyển tab Đăng nhập / Tạo tài khoản
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      ['loginPassword', 'regPassword'].forEach(id => {
        const inp = document.getElementById(id);
        if (inp) {
          inp.type = 'password';
          const btn = inp.parentElement?.querySelector('.toggle-password-btn');
          if (btn) {
            btn.textContent = '👁️ Hiện';
            btn.setAttribute('aria-pressed', 'false');
          }
        }
      });
      const loginErr = document.getElementById('loginError');
      const regErr = document.getElementById('regError');
      if (loginErr) { loginErr.textContent = ''; loginErr.classList.remove('auth-msg-success'); }
      if (regErr) { regErr.textContent = ''; regErr.classList.remove('auth-msg-success'); }
    });
  });

  // --- 2. CHUẨN HÓA THÔNG BÁO SAI TÊN ĐĂNG NHẬP HOẶC MẬT KHẨU ---
  const loginErrorEl = document.getElementById('loginError');
  if (loginErrorEl) {
    let isUpdatingLoginErr = false;
    const loginObserver = new MutationObserver(() => {
      if (isUpdatingLoginErr) return;
      const raw = loginErrorEl.textContent.trim();
      if (!raw) return;

      isUpdatingLoginErr = true;
      const lower = raw.toLowerCase();
      if (
        lower.includes('invalid login credentials') ||
        lower.includes('invalid') ||
        lower.includes('sai email') ||
        lower.includes('đăng nhập thất bại') ||
        lower.includes('password')
      ) {
        loginErrorEl.textContent = '❌ Sai tên đăng nhập hoặc mật khẩu. Vui lòng kiểm tra lại!';
      } else if (lower.includes('email not confirmed')) {
        loginErrorEl.textContent = '⚠️ Tài khoản chưa xác nhận email. Vui lòng kiểm tra hộp thư hoặc tắt Confirm email trên Supabase.';
      }
      isUpdatingLoginErr = false;
    });
    loginObserver.observe(loginErrorEl, { childList: true, characterData: true, subtree: true });
  }

  // --- 3. THÔNG BÁO "ĐĂNG KÝ THÀNH CÔNG" RÕ RÀNG ---
  function showRegisterSuccessBanner(message) {
    const existing = document.getElementById('authSuccessBanner');
    if (existing) existing.remove();

    const banner = document.createElement('div');
    banner.id = 'authSuccessBanner';
    banner.className = 'auth-success-banner';
    banner.innerHTML = `<span>✅</span><span>${message}</span>`;
    document.body.appendChild(banner);

    setTimeout(() => {
      banner.remove();
    }, 4500);
  }

  // Theo dõi thông báo trong form đăng ký (#regError)
  const regErrorEl = document.getElementById('regError');
  if (regErrorEl) {
    let isUpdatingRegErr = false;
    const regObserver = new MutationObserver(() => {
      if (isUpdatingRegErr) return;
      const raw = regErrorEl.textContent.trim();
      if (!raw) {
        regErrorEl.classList.remove('auth-msg-success');
        return;
      }

      isUpdatingRegErr = true;
      const lower = raw.toLowerCase();
      if (lower.includes('đăng ký thành công')) {
        regErrorEl.classList.add('auth-msg-success');
        regErrorEl.textContent = '✅ Đăng ký thành công! ' + raw.replace(/^Đăng ký thành công!?\s*/i, '');
        showRegisterSuccessBanner('Đăng ký thành công!');
      } else if (lower.includes('already registered') || lower.includes('đã được đăng ký')) {
        regErrorEl.classList.remove('auth-msg-success');
        regErrorEl.textContent = '❌ Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập!';
      } else if (lower.includes('at least 6')) {
        regErrorEl.classList.remove('auth-msg-success');
        regErrorEl.textContent = '❌ Mật khẩu phải có ít nhất 6 ký tự!';
      } else {
        regErrorEl.classList.remove('auth-msg-success');
      }
      isUpdatingRegErr = false;
    });
    regObserver.observe(regErrorEl, { childList: true, characterData: true, subtree: true });
  }

  // Bọc hàm showToast gốc để hiển thị rõ "Đăng ký thành công!" khi tạo tài khoản xong
  const originalShowToast = window.showToast;
  if (typeof originalShowToast === 'function') {
    window.showToast = function (msg) {
      const text = String(msg || '');
      if (text.includes('Chào mừng') && (text.includes('gia nhập') || text.includes('bắt đầu thử thách'))) {
        const cleanMsg = '🎉 Đăng ký thành công! ' + text.replace(/^🎉\s*/, '');
        showRegisterSuccessBanner('Đăng ký tài khoản thành công!');
        originalShowToast(cleanMsg);
        return;
      }
      originalShowToast(msg);
    };
  }
})();

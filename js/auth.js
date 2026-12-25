/**
 * Login & Register Controller (Live API Mode)
 */
window.BVAuth = {
  getUserStorageKey() {
    return window.BV_CONFIG?.storageKeys?.authUser || 'bv_auth_user';
  },

  hideAuthNotice() {
    document.getElementById('authModeNotice')?.remove();
  },

  saveSession(res, fallbackName = 'User') {
    const token =
      res?.token ||
      res?.accessToken ||
      res?.data?.token ||
      res?.data?.accessToken ||
      '';
    if (token) {
      localStorage.setItem('bv_auth_token', token);
    }

    const rawUser = res?.user || res?.data?.user || { name: fallbackName };
    const user = rawUser?.role
      ? { ...rawUser, role: String(rawUser.role).toLowerCase() }
      : rawUser;

    window.BVStorage?.set?.(this.getUserStorageKey(), user);
  },

  logout() {
    const userKey = this.getUserStorageKey();
    const keysToClear = [
      'bv_auth_token',
      'token',
      userKey,
      'bv_auth_user',
      'bv_user',
      'bv_session',
      'bv_preview_session',
      'currentUser'
    ];

    try {
      window.BVStorage?.remove?.(userKey);
    } catch {
      // Ignore storage adapter errors during logout
    }

    keysToClear.forEach((key) => {
      if (!key) return;
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });

    window.location.replace('/login.html');
  },

  initLogin() {
    this.hideAuthNotice();
    const form = document.getElementById('loginForm');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.BVValidate.clearFormErrors(form);
      const email = document.getElementById('loginEmail');
      const pwd = document.getElementById('loginPassword');
      let ok = true;

      if (!window.BVValidate.isEmail(email.value)) {
        window.BVValidate.setFieldError(email, window.BVi18n.t('validation.email'));
        ok = false;
      }
      if (!pwd.value || pwd.value.length < 8) {
        window.BVValidate.setFieldError(pwd, window.BVi18n.t('validation.passwordMin'));
        ok = false;
      }
      if (!ok) return;

      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await window.BVApi.login({
          email: email.value.trim(),
          password: pwd.value
        });
        const fallbackName = email.value.trim().split('@')[0];
        this.saveSession(res, fallbackName);
        window.BVUI.toast('Signed in successfully.', 'success');
        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 400);
      } catch (err) {
        const message =
          err?.status === 401
            ? 'Incorrect email or password'
            : err?.message || 'Incorrect email or password';
        window.BVUI.toast(message, 'error');
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  },

  initRegister() {
    this.hideAuthNotice();
    const cc = document.getElementById('regCountryCode');
    if (cc) {
      cc.innerHTML = window.BV_CONFIG.countryCodes
        .map((c) => `<option value="${c.code}">${c.label}</option>`)
        .join('');
      cc.value = '+91';
    }
    const langSel = document.getElementById('regLanguage');
    if (langSel) {
      langSel.innerHTML = window.BV_CONFIG.languages
        .map((l) => `<option value="${l.code}">${l.native} (${l.name})</option>`)
        .join('');
      langSel.value = window.BVi18n.currentLang;
    }

    const form = document.getElementById('registerForm');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.BVValidate.clearFormErrors(form);
      const name = document.getElementById('regName');
      const email = document.getElementById('regEmail');
      const phone = document.getElementById('regPhone');
      const code = document.getElementById('regCountryCode')?.value || '+91';
      const pwd = document.getElementById('regPassword');
      const confirm = document.getElementById('regConfirmPassword');

      let ok = true;
      if (!name.value.trim()) {
        window.BVValidate.setFieldError(name, window.BVi18n.t('validation.required'));
        ok = false;
      }
      if (!window.BVValidate.isEmail(email.value)) {
        window.BVValidate.setFieldError(email, window.BVi18n.t('validation.email'));
        ok = false;
      }
      if (!window.BVValidate.isPhone(phone.value, code)) {
        window.BVValidate.setFieldError(phone, window.BVi18n.t('validation.phone'));
        ok = false;
      }
      if (!pwd.value || pwd.value.length < 8) {
        window.BVValidate.setFieldError(pwd, window.BVi18n.t('validation.passwordMin'));
        ok = false;
      }
      if (pwd.value !== confirm.value) {
        window.BVValidate.setFieldError(confirm, window.BVi18n.t('validation.passwordMatch'));
        ok = false;
      }
      if (!ok) return;

      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      try {
        const selectedLang = langSel?.value || window.BVi18n.currentLang;
        const res = await window.BVApi.register({
          name: name.value.trim(),
          email: email.value.trim(),
          phone: `${code}${phone.value.trim()}`,
          password: pwd.value,
          language: selectedLang
        });
        if (langSel?.value) await window.BVi18n.setLanguage(langSel.value);
        this.saveSession(res, name.value.trim());
        window.BVUI.toast('Account created successfully.', 'success');
        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 400);
      } catch (err) {
        window.BVUI.toast(err?.message || 'Registration failed.', 'error');
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }
};
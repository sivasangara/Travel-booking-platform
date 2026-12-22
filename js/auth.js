/**
 * Login & Register Controller (Backend-Ready Preview Mode)
 * Never stores passwords or real authentication tokens in frontend storage.
 */
window.BVAuth = {
  initLogin() {
    const form = document.getElementById('loginForm');
    form?.addEventListener('submit', (e) => {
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

      // Strictly preview UI session (never persists password!)
      const displayName = email.value.split('@')[0].replace(/[._-]/g, ' ');
      const capName = displayName.charAt(0).toUpperCase() + displayName.slice(1);
      window.BVStorage.set(window.BV_CONFIG.storageKeys.previewUser, { name: capName, isPreviewSession: true });
      window.BVUI.toast('Preview session started (connect POST /api/auth/login for real auth).', 'success');
      setTimeout(() => (window.location.href = 'dashboard.html'), 600);
    });
  },

  initRegister() {
    const cc = document.getElementById('regCountryCode');
    if (cc) {
      cc.innerHTML = window.BV_CONFIG.countryCodes.map((c) => `<option value="${c.code}">${c.label}</option>`).join('');
      cc.value = '+91';
    }
    const langSel = document.getElementById('regLanguage');
    if (langSel) {
      langSel.innerHTML = window.BV_CONFIG.languages.map((l) => `<option value="${l.code}">${l.native} (${l.name})</option>`).join('');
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
      if (!name.value.trim()) { window.BVValidate.setFieldError(name, window.BVi18n.t('validation.required')); ok = false; }
      if (!window.BVValidate.isEmail(email.value)) { window.BVValidate.setFieldError(email, window.BVi18n.t('validation.email')); ok = false; }
      if (!window.BVValidate.isPhone(phone.value, code)) { window.BVValidate.setFieldError(phone, window.BVi18n.t('validation.phone')); ok = false; }
      if (!pwd.value || pwd.value.length < 8) { window.BVValidate.setFieldError(pwd, window.BVi18n.t('validation.passwordMin')); ok = false; }
      if (pwd.value !== confirm.value) { window.BVValidate.setFieldError(confirm, window.BVi18n.t('validation.passwordMatch')); ok = false; }
      if (!ok) return;

      if (langSel?.value) await window.BVi18n.setLanguage(langSel.value);
      window.BVStorage.set(window.BV_CONFIG.storageKeys.previewUser, { name: name.value.trim(), isPreviewSession: true });
      window.BVUI.toast('Preview account profile initialized (no password stored).', 'success');
      setTimeout(() => (window.location.href = 'dashboard.html'), 600);
    });
  }
};

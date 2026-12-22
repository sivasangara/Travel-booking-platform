/**
 * Accessible Form Validation Utilities
 */
window.BVValidate = {
  isEmail(val) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(val || '').trim());
  },
  isPhone(val, countryCode = '+91') {
    const digits = String(val || '').replace(/\D/g, '');
    if (countryCode === '+91') return /^[6-9]\d{9}$/.test(digits) || digits.length === 10;
    return digits.length >= 7 && digits.length <= 15;
  },
  isIndianPincode(val) {
    if (!val) return true; // optional unless marked required
    return /^\d{6}$/.test(String(val).trim());
  },
  isFutureOrToday(dateStr) {
    if (!dateStr) return false;
    const chosen = new Date(`${dateStr}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return !Number.isNaN(chosen.getTime()) && chosen >= today;
  },
  setFieldError(inputEl, message) {
    if (!inputEl) return;
    const group = inputEl.closest('.form-group') || inputEl.parentElement;
    const errEl = group ? group.querySelector('.form-error') : null;
    if (message) {
      inputEl.classList.add('is-invalid');
      inputEl.setAttribute('aria-invalid', 'true');
      if (errEl) {
        errEl.textContent = message;
        errEl.setAttribute('role', 'alert');
      }
    } else {
      inputEl.classList.remove('is-invalid');
      inputEl.removeAttribute('aria-invalid');
      if (errEl) {
        errEl.textContent = '';
        errEl.removeAttribute('role');
      }
    }
  },
  clearFormErrors(formEl) {
    if (!formEl) return;
    formEl.querySelectorAll('.is-invalid').forEach((el) => {
      el.classList.remove('is-invalid');
      el.removeAttribute('aria-invalid');
    });
    formEl.querySelectorAll('.form-error').forEach((el) => {
      el.textContent = '';
      el.removeAttribute('role');
    });
  }
};

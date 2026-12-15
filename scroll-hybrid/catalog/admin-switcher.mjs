const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
if (local) {
  for (const link of document.querySelectorAll('.admin-switcher [data-local-admin]')) {
    link.href = link.dataset.localAdmin;
  }
}

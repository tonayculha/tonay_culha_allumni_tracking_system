/**
 * Alumni Hub — Shared Dynamic Navigation & Keyboard Accessibility Helper
 * Checks current auth/role status via GET /api/auth/me and renders role-appropriate links.
 * Renders logout strictly as a POST form submit button (never a GET link).
 * Also handles mobile menu drawer toggling and Escape-key dismissal for drawers & modals.
 */
(function initAlumniHubNav() {
  const buildNavItems = (user) => {
    if (!user) {
      return [
        { href: '/home', label: 'Home' },
        { href: '/jobs', label: 'Jobs' },
        { href: '/login', label: 'Login' },
        { href: '/register', label: 'Register' },
      ];
    }

    const role = String(user.role || 'student').toLowerCase();
    if (role === 'admin') {
      return [
        { href: '/home', label: 'Home' },
        { href: '/jobs', label: 'Jobs' },
        { href: '/users', label: 'Directory' },
        { href: '/applications', label: 'Applications' },
        { href: '/announcements', label: 'Bulletins' },
        { href: '/profile', label: 'My Profile', aliases: ['/dashboard'] },
        { href: '/admin', label: 'Admin Panel' },
        { action: '/logout', method: 'POST', label: 'Logout' },
      ];
    }

    // Student or Alumni
    return [
      { href: '/home', label: 'Home' },
      { href: '/jobs', label: 'Jobs' },
      { href: '/profile', label: 'My Profile', aliases: ['/dashboard'] },
      { action: '/logout', method: 'POST', label: 'Logout' },
    ];
  };

  const renderNav = (primaryNav, user) => {
    const list = primaryNav?.querySelector('ul');
    if (!list) return;

    const currentPath = window.location.pathname || '/home';
    const items = buildNavItems(user);

    list.innerHTML = '';
    items.forEach((item) => {
      const li = document.createElement('li');

      if (item.method === 'POST' && item.action) {
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = item.action;
        form.className = 'nav-logout-form';

        const btn = document.createElement('button');
        btn.type = 'submit';
        btn.className = 'nav-link-btn';
        btn.textContent = item.label;

        form.appendChild(btn);
        li.appendChild(form);
        list.appendChild(li);
        return;
      }

      const a = document.createElement('a');
      a.href = item.href;
      a.textContent = item.label;

      const isMatch =
        currentPath === item.href ||
        (item.href !== '/' && currentPath.startsWith(`${item.href}/`)) ||
        (Array.isArray(item.aliases) &&
          item.aliases.some((alias) => currentPath === alias || currentPath.startsWith(`${alias}/`)));

      if (isMatch) {
        a.className = 'active';
        a.setAttribute('aria-current', 'page');
      }

      li.appendChild(a);
      list.appendChild(li);
    });
  };

  const syncAuthNavigation = async (primaryNav) => {
    if (!primaryNav || typeof window.fetch !== 'function') return;
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        renderNav(primaryNav, null);
        return;
      }
      const data = await res.json();
      const user = data && data.authenticated && data.user ? data.user : null;
      renderNav(primaryNav, user);
    } catch {
      // Keep static fallback navigation if network request fails
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn = document.getElementById('nav-toggle');
    const primaryNav = document.getElementById('primary-nav');

    if (toggleBtn && primaryNav) {
      toggleBtn.addEventListener('click', () => {
        const isOpen = primaryNav.classList.toggle('open');
        toggleBtn.setAttribute('aria-expanded', String(isOpen));
      });

      primaryNav.addEventListener('click', (event) => {
        if (event.target.closest('a, button') && primaryNav.classList.contains('open')) {
          primaryNav.classList.remove('open');
          toggleBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    syncAuthNavigation(primaryNav);

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;

      if (primaryNav && primaryNav.classList.contains('open')) {
        primaryNav.classList.remove('open');
        if (toggleBtn) {
          toggleBtn.setAttribute('aria-expanded', 'false');
          toggleBtn.focus();
        }
      }

      document.querySelectorAll('.modal-overlay.open, .modal-overlay.active').forEach((modal) => {
        modal.classList.remove('open', 'active');
        document.body.style.overflow = '';
      });
    });
  });
})();

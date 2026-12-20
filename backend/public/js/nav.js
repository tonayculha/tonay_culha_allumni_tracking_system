/**
 * Alumni Hub — Unified Floating Pill Navigation & Keyboard Accessibility Controller
 * Checks current auth/role status via GET /api/auth/me and renders:
 *  - Center navigation links (Directory, Jobs, Announcements, About, API Docs)
 *  - Right auth-aware actions (Guest: Sign in + Ember CTA Join network | Auth: Profile, Admin, POST /logout)
 * Strictly preserves POST-only logout (<form method="POST" action="/logout">).
 */
(function initAlumniHubNav() {
  const CENTER_ITEMS = [
    { href: '/users', label: 'Directory' },
    { href: '/jobs', label: 'Jobs' },
    { href: '/announcements', label: 'Announcements' },
    { href: '/about', label: 'About' },
    { href: '/api/swagger', label: 'API Docs', external: true },
  ];

  const isCurrentRoute = (currentPath, item) => {
    if (item.external) return false;
    if (item.href === '/home' && (currentPath === '/' || currentPath === '/home')) return true;
    if (currentPath === item.href) return true;
    if (item.href !== '/' && currentPath.startsWith(`${item.href}/`)) return true;
    if (
      Array.isArray(item.aliases) &&
      item.aliases.some((alias) => currentPath === alias || currentPath.startsWith(`${alias}/`))
    ) {
      return true;
    }
    return false;
  };

  const createLink = (item, currentPath, extraClass) => {
    const a = document.createElement('a');
    a.href = item.href;
    a.textContent = item.label;
    if (extraClass) {
      a.className = extraClass;
    }
    if (item.external) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    if (isCurrentRoute(currentPath, item)) {
      a.classList.add('active');
      a.setAttribute('aria-current', 'page');
    }
    return a;
  };

  const createLogoutForm = () => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/logout';
    form.className = 'nav-logout-form';

    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.className = 'nav-link-btn nav-logout-btn';
    btn.textContent = 'Sign out';

    form.appendChild(btn);
    return form;
  };

  const renderNav = (primaryNav, user) => {
    if (!primaryNav) return;

    const currentPath = window.location.pathname || '/';
    let centerList = primaryNav.querySelector('ul.nav-center-list');
    let actionsBox = primaryNav.querySelector('.nav-auth-actions');

    if (!centerList) {
      const existingUl = primaryNav.querySelector('ul');
      if (existingUl) {
        centerList = existingUl;
        centerList.className = 'nav-center-list';
      } else {
        centerList = document.createElement('ul');
        centerList.className = 'nav-center-list';
        primaryNav.appendChild(centerList);
      }
    }

    let divider = primaryNav.querySelector('.nav-pill-divider');
    if (!divider) {
      divider = document.createElement('span');
      divider.className = 'nav-pill-divider';
      divider.setAttribute('aria-hidden', 'true');
      primaryNav.appendChild(divider);
    }

    if (!actionsBox) {
      actionsBox = document.createElement('div');
      actionsBox.className = 'nav-auth-actions';
      primaryNav.appendChild(actionsBox);
    }

    const role = user ? String(user.role || 'student').toLowerCase() : null;
    const centerLinks = [...CENTER_ITEMS];
    if (user) {
      centerLinks.splice(2, 0, { href: '/applications', label: 'Applications' });
    }

    centerList.innerHTML = '';
    centerLinks.forEach((item) => {
      const li = document.createElement('li');
      li.appendChild(createLink(item, currentPath, ''));
      centerList.appendChild(li);
    });

    actionsBox.innerHTML = '';
    if (!user) {
      actionsBox.appendChild(
        createLink({ href: '/login', label: 'Sign in' }, currentPath, 'nav-signin-link')
      );
      actionsBox.appendChild(
        createLink({ href: '/register', label: 'Join network' }, currentPath, 'nav-cta-pill')
      );
    } else {
      actionsBox.appendChild(
        createLink(
          { href: '/profile', label: 'Profile', aliases: ['/dashboard'] },
          currentPath,
          'nav-action-link'
        )
      );
      if (role === 'admin') {
        actionsBox.appendChild(
          createLink({ href: '/admin', label: 'Admin' }, currentPath, 'nav-action-link')
        );
      }
      actionsBox.appendChild(createLogoutForm());
    }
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

      // Update optional hero guest/member secondary link if present on landing page
      const heroSecondaryCta = document.getElementById('hero-secondary-cta');
      if (heroSecondaryCta && user) {
        heroSecondaryCta.href = '/profile';
        heroSecondaryCta.textContent = 'Open my profile';
      }
    } catch {
      renderNav(primaryNav, null);
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn = document.getElementById('nav-toggle');
    const primaryNav = document.getElementById('primary-nav');

    // Render clean guest structure immediately to prevent layout shift while /api/auth/me resolves
    renderNav(primaryNav, null);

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

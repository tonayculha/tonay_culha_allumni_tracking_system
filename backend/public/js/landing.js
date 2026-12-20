/**
 * Alumni Hub — Editorial Landing Controller (backend/public/js/landing.js)
 * Implements:
 *  1. GPU-composited hero parallax (respecting prefers-reduced-motion)
 *  2. Scroll-linked word-by-word illumination across the dark charcoal manifesto band
 *  3. Interactive Live Platform Showcase wired to real endpoints:
 *     - GET /api/jobs (with instant real-time client filtering)
 *     - GET /api/insights/career-tip (Advice Slip external provider + graceful fallback)
 *     - GET /api/health (PostgreSQL & runtime health probe)
 */
(function initEditorialLanding() {
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const formatDate = (iso) => {
    if (!iso) return 'Recent';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recent';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  /* ------------------------------------------------------------------------
     1 & 2. Scroll-Linked Hero Parallax + Manifesto Word Illumination
     ------------------------------------------------------------------------ */
  const setupScrollChoreography = () => {
    const heroSection = document.getElementById('editorial-hero');
    const parallaxLayer = document.getElementById('hero-parallax-layer');
    const manifestoSection = document.getElementById('manifesto-band');
    const manifestoWords = Array.from(document.querySelectorAll('.manifesto-word'));

    if (prefersReducedMotion) {
      manifestoWords.forEach((word) => {
        word.style.opacity = '1';
      });
      return;
    }

    let ticking = false;

    const updateOnScroll = () => {
      ticking = false;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const viewportH = window.innerHeight || 900;

      // Subtle GPU-composited hero parallax while hero is in viewport
      if (heroSection && parallaxLayer) {
        const heroHeight = heroSection.offsetHeight || viewportH;
        if (scrollY <= heroHeight * 1.15) {
          const offset = Math.min(scrollY * 0.16, 110);
          parallaxLayer.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0) scale(1.04)`;
        }
      }

      // Word-by-word illumination across the dark warm-charcoal manifesto band
      if (manifestoSection && manifestoWords.length > 0) {
        const rect = manifestoSection.getBoundingClientRect();
        // Start illuminating when manifesto top reaches 78% of viewport; finish by 18%
        const startTrigger = viewportH * 0.80;
        const endTrigger = viewportH * 0.16;
        const totalTravel = Math.max(rect.height * 0.62 + (startTrigger - endTrigger), 1);
        const rawProgress = (startTrigger - rect.top) / totalTravel;
        const progress = Math.max(0, Math.min(1, rawProgress));

        const totalWords = manifestoWords.length;
        manifestoWords.forEach((word, idx) => {
          const wordStart = (idx / totalWords) * 0.82;
          const wordEnd = wordStart + 0.18;
          let local = (progress - wordStart) / (wordEnd - wordStart);
          local = Math.max(0, Math.min(1, local));
          const opacity = 0.24 + local * 0.76;
          word.style.opacity = opacity.toFixed(3);
        });
      }
    };

    const requestTick = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateOnScroll);
      }
    };

    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', requestTick, { passive: true });
    updateOnScroll();
  };

  /* ------------------------------------------------------------------------
     3. Interactive Live Platform Showcase (Real Backend Endpoints)
     ------------------------------------------------------------------------ */
  const setupLiveShowcase = () => {
    const tabs = Array.from(document.querySelectorAll('[data-showcase-tab]'));
    const panels = Array.from(document.querySelectorAll('[data-showcase-panel]'));
    const routePill = document.getElementById('showcase-active-endpoint');

    const jobFilterInput = document.getElementById('showcase-job-filter');
    const jobCountBadge = document.getElementById('showcase-job-count');
    const jobsListEl = document.getElementById('showcase-jobs-list');
    const metricOpenRoles = document.getElementById('manifesto-metric-jobs');

    const insightQuoteEl = document.getElementById('showcase-insight-quote');
    const insightGuidanceEl = document.getElementById('showcase-insight-guidance');
    const insightSourceEl = document.getElementById('showcase-insight-source');
    const refreshInsightBtn = document.getElementById('showcase-refresh-insight');

    const healthStatusBadge = document.getElementById('showcase-health-badge');
    const healthDbEl = document.getElementById('showcase-health-db');
    const healthUptimeEl = document.getElementById('showcase-health-uptime');
    const healthNodeEl = document.getElementById('showcase-health-node');
    const healthMailEl = document.getElementById('showcase-health-mail');
    const healthInsightEl = document.getElementById('showcase-health-insight');

    const ENDPOINT_MAP = {
      roles: 'GET /api/jobs',
      insight: 'GET /api/insights/career-tip',
      health: 'GET /api/health',
    };

    const activateTab = (targetKey) => {
      tabs.forEach((tab) => {
        const isMatch = tab.getAttribute('data-showcase-tab') === targetKey;
        tab.setAttribute('aria-selected', String(isMatch));
        tab.classList.toggle('active', isMatch);
      });

      panels.forEach((panel) => {
        const isMatch = panel.getAttribute('data-showcase-panel') === targetKey;
        panel.hidden = !isMatch;
        panel.classList.toggle('active', isMatch);
      });

      if (routePill && ENDPOINT_MAP[targetKey]) {
        routePill.textContent = ENDPOINT_MAP[targetKey];
      }
    };

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        activateTab(tab.getAttribute('data-showcase-tab'));
      });
    });

    let liveJobs = [];

    const renderShowcaseJobs = () => {
      if (!jobsListEl) return;
      const query = (jobFilterInput?.value || '').trim().toLowerCase();

      const filtered = liveJobs.filter((job) => {
        if (!query) return true;
        const haystack = [
          job.title,
          job.company,
          job.location,
          job.city,
          job.authorName,
          job.description,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      });

      if (jobCountBadge) {
        jobCountBadge.textContent = `${filtered.length} ${filtered.length === 1 ? 'role' : 'roles'}`;
      }

      if (filtered.length === 0) {
        jobsListEl.innerHTML = `
          <div class="showcase-empty">
            <p class="showcase-empty-title">No roles match "${escapeHtml(query)}"</p>
            <p class="showcase-empty-sub">Clear the filter to browse all verified postings or publish a new role on the board.</p>
          </div>
        `;
        return;
      }

      jobsListEl.innerHTML = filtered
        .slice(0, 5)
        .map((job) => {
          const location = job.location || job.city || 'Flexible / Campus Network';
          const author = job.authorName || 'Verified Alumni';
          return `
            <a href="/jobs" class="showcase-job-row">
              <div class="showcase-job-main">
                <div class="showcase-job-title">${escapeHtml(job.title)}</div>
                <div class="showcase-job-meta">
                  <span class="showcase-job-company">${escapeHtml(job.company)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>${escapeHtml(location)}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>Referred by ${escapeHtml(author)}</span>
                </div>
              </div>
              <div class="showcase-job-right">
                <span class="showcase-job-date">${escapeHtml(formatDate(job.createdAt || job.created_at))}</span>
                <span class="showcase-job-arrow" aria-hidden="true">&rarr;</span>
              </div>
            </a>
          `;
        })
        .join('');
    };

    const fetchJobs = async () => {
      try {
        const res = await fetch('/api/jobs', {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error('Unable to load jobs');
        const data = await res.json();
        liveJobs = Array.isArray(data) ? data : [];
        if (metricOpenRoles && liveJobs.length > 0) {
          metricOpenRoles.textContent = String(liveJobs.length);
        }
        renderShowcaseJobs();
      } catch {
        if (jobsListEl) {
          jobsListEl.innerHTML = `
            <div class="showcase-empty">
              <p class="showcase-empty-title">Live roles available on the Career Board</p>
              <p class="showcase-empty-sub">Open /jobs to view all current alumni-referred opportunities.</p>
            </div>
          `;
        }
      }
    };

    const fetchCareerInsight = async () => {
      if (refreshInsightBtn) {
        refreshInsightBtn.disabled = true;
        refreshInsightBtn.textContent = 'Refreshing...';
      }
      try {
        const res = await fetch('/api/insights/career-tip', {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error('Insight request failed');
        const payload = await res.json();
        const insight = payload && payload.data ? payload.data : {};
        if (insightQuoteEl) {
          insightQuoteEl.textContent = `\u201C${insight.tip || 'Tailor every application around measurable outcomes and peer referrals.'}\u201D`;
        }
        if (insightGuidanceEl) {
          insightGuidanceEl.textContent =
            insight.guidance ||
            'Pair external career advice with direct referrals from Istanbul University graduates.';
        }
        if (insightSourceEl) {
          const mode = insight.live ? 'live provider' : 'fail-open fallback';
          insightSourceEl.textContent = `${insight.source || 'adviceslip.com'} · ${mode}`;
        }
      } catch {
        if (insightQuoteEl) {
          insightQuoteEl.textContent =
            '\u201CQuantify your project outcomes clearly before requesting an alumni referral.\u201D';
        }
        if (insightSourceEl) {
          insightSourceEl.textContent = 'local-fallback · fail-open ready';
        }
      } finally {
        if (refreshInsightBtn) {
          refreshInsightBtn.disabled = false;
          refreshInsightBtn.textContent = 'New insight';
        }
      }
    };

    const fetchHealth = async () => {
      try {
        const res = await fetch('/api/health', {
          headers: { Accept: 'application/json' },
        });
        const data = await res.json();
        const dbConnected = Boolean(data?.database?.connected);

        if (healthStatusBadge) {
          healthStatusBadge.textContent = dbConnected ? '200 OK · Operational' : '503 · Degraded';
        }
        if (healthDbEl) {
          healthDbEl.textContent = dbConnected ? 'PostgreSQL 16 · Connected' : 'Disconnected';
        }
        if (healthUptimeEl) {
          healthUptimeEl.textContent = data?.uptimeHuman || `${data?.uptime || 0}s`;
        }
        if (healthNodeEl) {
          const mem = data?.system?.memoryUsageMB ? ` · ${data.system.memoryUsageMB} MB` : '';
          healthNodeEl.textContent = `${data?.system?.nodeVersion || 'Node 20 LTS'}${mem}`;
        }
        if (healthMailEl) {
          const mailCheck = data?.checks?.mail;
          healthMailEl.textContent = mailCheck?.configured
            ? `SMTP :${mailCheck.port || 2525} · Active`
            : `Mailtrap :${mailCheck?.port || 2525} · Fail-open mock`;
        }
        if (healthInsightEl) {
          const insCheck = data?.checks?.insight;
          healthInsightEl.textContent = `${insCheck?.provider || 'adviceslip.com'} · 2.5s timeout guard`;
        }
      } catch {
        if (healthStatusBadge) {
          healthStatusBadge.textContent = 'Offline check';
        }
      }
    };

    jobFilterInput?.addEventListener('input', renderShowcaseJobs);
    refreshInsightBtn?.addEventListener('click', fetchCareerInsight);

    fetchJobs();
    fetchCareerInsight();
    fetchHealth();
  };

  document.addEventListener('DOMContentLoaded', () => {
    setupScrollChoreography();
    setupLiveShowcase();
  });
})();

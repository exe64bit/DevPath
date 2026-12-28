(function () {
  'use strict';

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }

  // --- Mobile Sidebar ---
  function initSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const openBtn = document.getElementById('sidebar-open-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');

    if (!sidebar) return;

    function open() {
      sidebar.classList.remove('-translate-x-full');
      if (backdrop) backdrop.classList.remove('hidden');
      document.body.classList.add('overflow-hidden', 'lg:overflow-auto');
    }

    function close() {
      sidebar.classList.add('-translate-x-full');
      if (backdrop) backdrop.classList.add('hidden');
      document.body.classList.remove('overflow-hidden', 'lg:overflow-auto');
    }

    if (openBtn) openBtn.addEventListener('click', open);
    if (closeBtn) closeBtn.addEventListener('click', close);
    if (backdrop) backdrop.addEventListener('click', close);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  }

  // --- Public Mobile Menu ---
  function initPublicMenu() {
    const btn = document.getElementById('public-menu-btn');
    const menu = document.getElementById('public-mobile-menu');
    if (!btn || !menu) return;
    btn.addEventListener('click', () => {
      menu.classList.toggle('hidden');
    });
  }

  // --- Flash Dismiss ---
  function initFlash() {
    const alerts = document.querySelectorAll('[data-flash]');
    alerts.forEach((alert) => {
      const closeBtn = alert.querySelector('[data-flash-close]');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          alert.remove();
        });
      }
      setTimeout(() => {
        if (alert.parentNode) {
          alert.style.opacity = '0';
          alert.style.transition = 'opacity 250ms ease';
          setTimeout(() => alert.remove(), 260);
        }
      }, 6500);
    });
  }

  // --- Confirm Modal for Destructive Actions ---
  function initConfirmModal() {
    const modal = document.getElementById('confirm-modal');
    if (!modal) return;

    const titleEl = document.getElementById('confirm-modal-title');
    const msgEl = document.getElementById('confirm-modal-message');
    const confirmBtn = document.getElementById('confirm-modal-confirm');
    const cancelBtn = document.getElementById('confirm-modal-cancel');
    const backdrop = document.getElementById('confirm-modal-backdrop');

    let pendingForm = null;

    function openModal(form) {
      pendingForm = form;
      if (titleEl) {
        titleEl.textContent = form.getAttribute('data-confirm-title') || 'Confirm action';
      }
      if (msgEl) {
        msgEl.textContent =
          form.getAttribute('data-confirm-message') ||
          'Are you sure you want to proceed? This action cannot be undone.';
      }
      if (confirmBtn) {
        confirmBtn.textContent = form.getAttribute('data-confirm-label') || 'Delete';
      }
      modal.classList.remove('hidden');
      if (confirmBtn) confirmBtn.focus();
    }

    function closeModal() {
      modal.classList.add('hidden');
      pendingForm = null;
    }

    document.addEventListener('submit', (e) => {
      const form = e.target;
      if (
        form instanceof HTMLFormElement &&
        form.hasAttribute('data-confirm-message') &&
        form.getAttribute('data-confirmed') !== 'true'
      ) {
        e.preventDefault();
        openModal(form);
      }
    });

    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        if (pendingForm) {
          pendingForm.setAttribute('data-confirmed', 'true');
          pendingForm.submit();
        }
        closeModal();
      });
    }

    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (backdrop) backdrop.addEventListener('click', closeModal);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        closeModal();
      }
    });
  }

  // --- Dynamic Resource Rows on Lesson Form ---
  function initResourceBuilder() {
    const container = document.getElementById('resources-container');
    const addBtn = document.getElementById('add-resource-btn');
    if (!container || !addBtn) return;

    function bindRemoveButtons() {
      container.querySelectorAll('[data-remove-resource]').forEach((btn) => {
        btn.onclick = () => {
          const row = btn.closest('[data-resource-row]');
          if (row) row.remove();
        };
      });
    }

    bindRemoveButtons();

    addBtn.addEventListener('click', () => {
      const row = document.createElement('div');
      row.setAttribute('data-resource-row', '');
      row.className = 'grid grid-cols-1 gap-2 sm:grid-cols-12 items-center';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'sm:col-span-5';
      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.name = 'resourceTitles[]';
      titleInput.placeholder = 'Resource title (e.g., MDN Docs)';
      titleInput.maxLength = 120;
      titleInput.className = 'input-field';
      titleWrap.appendChild(titleInput);

      const urlWrap = document.createElement('div');
      urlWrap.className = 'sm:col-span-6';
      const urlInput = document.createElement('input');
      urlInput.type = 'url';
      urlInput.name = 'resourceUrls[]';
      urlInput.placeholder = 'https://developer.mozilla.org/...';
      urlInput.maxLength = 500;
      urlInput.className = 'input-field';
      urlWrap.appendChild(urlInput);

      const removeWrap = document.createElement('div');
      removeWrap.className = 'sm:col-span-1 flex sm:justify-end';
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.setAttribute('data-remove-resource', '');
      removeBtn.setAttribute('aria-label', 'Remove resource');
      removeBtn.className =
        'inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-text-muted transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400';
      const icon = document.createElement('i');
      icon.setAttribute('data-lucide', 'trash-2');
      icon.className = 'h-4 w-4';
      removeBtn.appendChild(icon);
      removeWrap.appendChild(removeBtn);

      row.appendChild(titleWrap);
      row.appendChild(urlWrap);
      row.appendChild(removeWrap);

      container.appendChild(row);
      bindRemoveButtons();
      refreshIcons();
      titleInput.focus();
    });
  }

  // --- YouTube URL Live Preview on Lesson Form ---
  function initYouTubePreview() {
    const input = document.getElementById('youtubeUrl');
    const preview = document.getElementById('youtube-preview');
    const previewImg = document.getElementById('youtube-preview-img');
    const previewStatus = document.getElementById('youtube-preview-status');
    if (!input || !preview || !previewImg || !previewStatus) return;

    function extractId(raw) {
      if (!raw) return null;
      let parsed;
      try {
        parsed = new URL(raw.trim());
      } catch {
        return null;
      }
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
      let id = null;
      if (host === 'youtu.be') {
        id = parsed.pathname.slice(1).split('/')[0];
      } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        if (parsed.pathname === '/watch') id = parsed.searchParams.get('v');
        else if (
          parsed.pathname.startsWith('/embed/') ||
          parsed.pathname.startsWith('/shorts/') ||
          parsed.pathname.startsWith('/live/')
        ) {
          id = parsed.pathname.split('/')[2];
        }
      }
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    function update() {
      const id = extractId(input.value);
      if (id) {
        previewImg.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        previewStatus.textContent = `Valid YouTube video detected (ID: ${id})`;
        previewStatus.className = 'text-xs text-accent';
        preview.classList.remove('hidden');
      } else if (input.value.trim().length > 0) {
        previewImg.removeAttribute('src');
        previewStatus.textContent = 'Enter a valid youtube.com or youtu.be URL.';
        previewStatus.className = 'text-xs text-amber-400';
        preview.classList.add('hidden');
      } else {
        preview.classList.add('hidden');
        previewStatus.textContent = '';
      }
    }

    input.addEventListener('input', update);
    update();
  }

  // --- AJAX Progress Toggle on Lesson Page ---
  function initProgressToggle() {
    const form = document.getElementById('lesson-progress-form');
    if (!form) return;

    const btn = document.getElementById('lesson-progress-btn');
    const label = document.getElementById('lesson-progress-label');
    const statusBadge = document.getElementById('lesson-status-badge');
    const progressBar = document.getElementById('path-progress-bar');
    const progressText = document.getElementById('path-progress-text');
    const progressCount = document.getElementById('path-progress-count');
    const completedInput = form.querySelector('input[name="completed"]');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!btn) return;

      const originalDisabled = btn.disabled;
      btn.disabled = true;

      try {
        const res = await fetch(form.action, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-Token': getCsrfToken(),
            'X-Requested-With': 'fetch'
          },
          body: JSON.stringify({
            completed: completedInput ? completedInput.value === 'true' : undefined
          })
        });

        if (!res.ok) {
          throw new Error('Failed to update progress');
        }

        const data = await res.json();
        const done = Boolean(data.completed);

        if (completedInput) {
          completedInput.value = done ? 'false' : 'true';
        }

        if (label) {
          label.textContent = done ? 'Completed' : 'Mark as Completed';
        }

        if (done) {
          btn.classList.remove('btn-primary');
          btn.classList.add('btn-secondary', 'border-accent/40', 'text-accent');
        } else {
          btn.classList.remove('btn-secondary', 'border-accent/40', 'text-accent');
          btn.classList.add('btn-primary');
        }

        // Update icon inside button
        const existingIcon = btn.querySelector('svg, i');
        if (existingIcon) {
          const newIcon = document.createElement('i');
          newIcon.setAttribute('data-lucide', done ? 'check-circle-2' : 'circle');
          newIcon.className = 'h-4 w-4';
          existingIcon.replaceWith(newIcon);
        }

        if (statusBadge) {
          statusBadge.textContent = done ? 'Completed' : 'In Progress';
          statusBadge.className = done ? 'badge-green' : 'badge';
        }

        if (progressBar) {
          progressBar.style.width = `${data.progressPercent}%`;
        }
        if (progressText) {
          progressText.textContent = `${data.progressPercent}%`;
        }
        if (progressCount) {
          progressCount.textContent = `${data.completedLessons}/${data.totalLessons} lessons`;
        }

        // Update matching lesson row icon in curriculum sidebar
        const sidebarItem = document.querySelector(`[data-lesson-item="${data.lessonId}"]`);
        if (sidebarItem) {
          const dot = sidebarItem.querySelector('[data-lesson-icon]');
          if (dot) {
            const newDot = document.createElement('i');
            newDot.setAttribute('data-lesson-icon', '');
            newDot.setAttribute('data-lucide', done ? 'check-circle-2' : 'play-circle');
            newDot.className = done ? 'h-4 w-4 shrink-0 text-accent' : 'h-4 w-4 shrink-0 text-text-muted';
            dot.replaceWith(newDot);
          }
        }

        refreshIcons();
      } catch {
        // Fallback to native form submission if AJAX fails
        form.submit();
      } finally {
        btn.disabled = originalDisabled;
      }
    });
  }

  // --- Auto-submit Filter Selects ---
  function initFilterAutoSubmit() {
    document.querySelectorAll('[data-auto-submit]').forEach((el) => {
      el.addEventListener('change', () => {
        const form = el.closest('form');
        if (form) form.submit();
      });
    });
  }

  // --- Loading State on Auth / Long Forms ---
  function initSubmitLoading() {
    document.querySelectorAll('form[data-loading-btn]').forEach((form) => {
      form.addEventListener('submit', () => {
        if (form.hasAttribute('data-confirm-message') && form.getAttribute('data-confirmed') !== 'true') {
          return;
        }
        const btn = form.querySelector('button[type="submit"]');
        if (btn && !btn.disabled) {
          btn.disabled = true;
          btn.dataset.originalText = btn.textContent;
          const label = form.getAttribute('data-loading-btn') || 'Please wait...';
          btn.textContent = label;
        }
      });
    });
  }

  // --- Bootstrap ---
  document.addEventListener('DOMContentLoaded', () => {
    refreshIcons();
    initSidebar();
    initPublicMenu();
    initFlash();
    initConfirmModal();
    initResourceBuilder();
    initYouTubePreview();
    initProgressToggle();
    initFilterAutoSubmit();
    initSubmitLoading();
  });
})();

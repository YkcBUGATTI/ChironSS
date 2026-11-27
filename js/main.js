/* ==========================================================================
   Bugatti Chiron Super Sport · Official Cinema Controllers (V2)
   - Adaptive Header Polarity & Fullscreen Directory
   - Auto-Rotating 100vw 360° Orbit Cinema + Scrubber
   - Multi-Layer 100vw Cinema Stage Switchers ([data-stage])
   - Frameless White-Paper Sketch Switcher & Lightbox
   - Reusable 76vw IMAX Frameless Carousels
   - Scroll-Lit Manifesto & Spec Ledger Category Filter
   ========================================================================== */

(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function initHeaderAndMenu() {
    const header = document.getElementById('siteHeader');
    const menuBtn = document.getElementById('menuBtn');
    const overlay = document.getElementById('indexOverlay');
    const closeBtn = document.getElementById('closeMenuBtn');
    const navLinks = overlay ? Array.from(overlay.querySelectorAll('.index-link')) : [];
    const themedSections = Array.from(document.querySelectorAll('[data-header-theme]'));

    function updateHeaderPolarity() {
      if (!header) return;
      header.classList.toggle('is-scrolled', window.scrollY > 40);

      let theme = 'dark';
      const probeY = 36;
      for (let i = 0; i < themedSections.length; i++) {
        const rect = themedSections[i].getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          theme = themedSections[i].getAttribute('data-header-theme') || 'dark';
          break;
        }
      }
      header.classList.toggle('is-light', theme === 'light');
      header.classList.toggle('is-dark', theme !== 'light');
    }

    let scrollTick = false;
    window.addEventListener('scroll', () => {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(() => {
        updateHeaderPolarity();
        scrollTick = false;
      });
    }, { passive: true });
    updateHeaderPolarity();

    function setMenuOpen(open) {
      if (!overlay || !menuBtn) return;
      if (open) {
        overlay.hidden = false;
        requestAnimationFrame(() => overlay.classList.add('is-open'));
        menuBtn.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
      } else {
        overlay.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        setTimeout(() => {
          if (!overlay.classList.contains('is-open')) overlay.hidden = true;
        }, 380);
      }
    }

    if (menuBtn) menuBtn.addEventListener('click', () => setMenuOpen(true));
    if (closeBtn) closeBtn.addEventListener('click', () => setMenuOpen(false));
    navLinks.forEach((a) => a.addEventListener('click', () => setMenuOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay && overlay.classList.contains('is-open')) {
        setMenuOpen(false);
      }
    });
  }

  function initRevealsCountersAndLitLines() {
    const reveals = Array.from(document.querySelectorAll('.reveal-fade, .reveal-curtain'));
    const lines = Array.from(document.querySelectorAll('.manifesto__line'));
    const counters = Array.from(document.querySelectorAll('[data-count]'));

    if (reducedMotion) {
      reveals.forEach((el) => el.classList.add('is-in'));
      lines.forEach((el) => el.classList.add('is-lit'));
      return;
    }

    const revealIo = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        revealIo.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    reveals.forEach((el) => revealIo.observe(el));

    const lineIo = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const idx = lines.indexOf(entry.target);
        setTimeout(() => entry.target.classList.add('is-lit'), Math.max(0, idx) * 140);
        lineIo.unobserve(entry.target);
      });
    }, { threshold: 0.3 });
    lines.forEach((el) => lineIo.observe(el));

    const counterIo = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        counterIo.unobserve(el);

        const target = parseFloat(el.getAttribute('data-count') || '0');
        const decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
        const useComma = el.getAttribute('data-comma') === 'true';
        const prefix = el.getAttribute('data-prefix') || '';
        const suffix = el.getAttribute('data-suffix') || '';

        const start = performance.now();
        const dur = 900;

        function tick(now) {
          const p = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          const val = target * eased;
          const formatted = decimals > 0
            ? val.toFixed(decimals)
            : (useComma ? Math.round(val).toLocaleString('en-US') : String(Math.round(val)));
          el.innerHTML = `${prefix}${formatted}${suffix}`;
          if (p < 1) requestAnimationFrame(tick);
        }

        requestAnimationFrame(tick);
      });
    }, { threshold: 0.3 });
    counters.forEach((el) => counterIo.observe(el));
  }

  function initParallax() {
    if (reducedMotion) return;
    const els = Array.from(document.querySelectorAll('[data-parallax]'));
    if (!els.length) return;

    let ticking = false;
    function update() {
      const vh = window.innerHeight || 800;
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        const parent = el.parentElement;
        if (!parent) continue;
        const rect = parent.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > vh) continue;
        const center = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
        const offset = Math.max(-14, Math.min(14, -center * 24));
        el.style.setProperty('--px-y', `${offset.toFixed(2)}px`);
      }
      ticking = false;
    }

    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  function initAutoVideos() {
    const videos = Array.from(document.querySelectorAll('video[data-autoview]'));
    if (!videos.length) return;

    const vidIo = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const v = entry.target;
        const layer = v.closest('.cinema-stage__layer');
        const layerInactive = layer && !layer.classList.contains('is-active');
        if (entry.isIntersecting && !layerInactive && !v.dataset.userPaused) {
          const p = v.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } else {
          v.pause();
        }
      });
    }, { threshold: 0.16 });

    videos.forEach((v) => vidIo.observe(v));
  }

  function initOrbitCinema() {
    const video = document.getElementById('orbitVideo');
    const slider = document.getElementById('orbitSlider');
    if (!video || !slider) return;

    let dragging = false;

    function updateUiDeg(deg) {
      const clamped = Math.max(0, Math.min(360, deg));
      slider.value = String(Math.round(clamped));
      slider.style.setProperty('--pct', `${((clamped / 360) * 100).toFixed(1)}%`);
    }

    function scrubTo(deg) {
      const clamped = Math.max(0, Math.min(360, deg));
      updateUiDeg(clamped);
      if (isFinite(video.duration) && video.duration > 0) {
        try {
          video.currentTime = Math.min(video.duration - 0.05, (clamped / 360) * video.duration);
        } catch (e) {}
      }
    }

    slider.addEventListener('pointerdown', () => {
      dragging = true;
      video.pause();
    });

    slider.addEventListener('input', () => {
      scrubTo(Number(slider.value));
    });

    const resumeAfterScrub = () => {
      if (dragging) dragging = false;
      if (!reducedMotion) {
        const p = video.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    };

    window.addEventListener('pointerup', () => {
      if (dragging) resumeAfterScrub();
    });
    slider.addEventListener('change', resumeAfterScrub);

    video.addEventListener('timeupdate', () => {
      if (dragging || !isFinite(video.duration) || video.duration <= 0) return;
      const deg = (video.currentTime / video.duration) * 360;
      updateUiDeg(deg);
    });

    if (!reducedMotion) {
      const p = video.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  function initCinemaStages() {
    const stages = Array.from(document.querySelectorAll('[data-stage]'));
    stages.forEach((stage) => {
      const tabs = Array.from(stage.querySelectorAll('[data-target]'));
      const layers = Array.from(stage.querySelectorAll('[data-layer]'));
      const titleEl = stage.querySelector('[data-stage-title]');
      const copyEl = stage.querySelector('[data-stage-copy]');

      tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          const target = tab.getAttribute('data-target');
          tabs.forEach((t) => t.classList.toggle('is-active', t === tab));

          layers.forEach((layer) => {
            const active = layer.getAttribute('data-layer') === target;
            layer.classList.toggle('is-active', active);
            const vid = layer.querySelector('video');
            if (vid) {
              if (active) {
                const p = vid.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
              } else {
                vid.pause();
              }
            }
          });

          const nextTitle = tab.getAttribute('data-title');
          const nextCopy = tab.getAttribute('data-copy');
          if (titleEl && copyEl && nextTitle) {
            titleEl.classList.add('is-swapping');
            copyEl.classList.add('is-swapping');
            setTimeout(() => {
              titleEl.textContent = nextTitle;
              if (nextCopy) copyEl.textContent = nextCopy;
              titleEl.classList.remove('is-swapping');
              copyEl.classList.remove('is-swapping');
            }, 180);
          }
        });
      });
    });
  }

  function initSketchGalleryAndLightbox() {
    const sketchImg = document.getElementById('sketchImg');
    const sketchTitle = document.getElementById('sketchTitle');
    const sketchDesc = document.getElementById('sketchDesc');
    const sketchWrap = document.getElementById('sketchCanvasWrap');
    const sketchBtns = Array.from(document.querySelectorAll('.sketch-tab-btn'));

    const lightbox = document.getElementById('lightbox');
    const lbImg = document.getElementById('lightboxImg');
    const lbTitle = document.getElementById('lightboxTitle');
    const lbDesc = document.getElementById('lightboxDesc');
    const lbClose = document.getElementById('lightboxClose');

    function openLightbox(src, title, desc) {
      if (!lightbox || !lbImg) return;
      lbImg.src = src;
      lbImg.alt = title || '';
      if (lbTitle) lbTitle.textContent = title || '';
      if (lbDesc) lbDesc.textContent = desc || '';
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
      if (!lightbox || lightbox.hidden) return;
      lightbox.hidden = true;
      document.body.style.overflow = '';
    }

    if (sketchBtns.length && sketchImg) {
      sketchBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          sketchBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
          const src = btn.getAttribute('data-src');
          const title = btn.getAttribute('data-title') || '';
          const desc = btn.getAttribute('data-desc') || '';
          if (src) sketchImg.src = src;
          sketchImg.alt = title;
          if (sketchTitle) sketchTitle.textContent = title;
          if (sketchDesc) sketchDesc.textContent = desc;
        });
      });
    }

    if (sketchWrap && sketchImg) {
      sketchWrap.addEventListener('click', () => {
        openLightbox(sketchImg.src, sketchTitle ? sketchTitle.textContent : '', sketchDesc ? sketchDesc.textContent : '');
      });
    }

    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lightbox) {
      lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) closeLightbox();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeLightbox();
    });

    // Expose opener for IMAX slides
    window.__hcOpenLightbox = openLightbox;
  }

  function initImaxCarousels() {
    const carousels = Array.from(document.querySelectorAll('[data-imax-carousel]'));
    const lightboxEl = document.getElementById('lightbox');
    const reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    function isReducedMotion() {
      return !!(reducedQuery && reducedQuery.matches);
    }

    function isLightboxOpen() {
      return !!(lightboxEl && (lightboxEl.classList.contains('is-open') || !lightboxEl.hasAttribute('hidden')));
    }

    function pad2(n) {
      return n < 10 ? '0' + n : String(n);
    }

    carousels.forEach((root) => {
      const track = root.querySelector('.imax-track');
      const prevBtn = root.querySelector('[data-imax-prev]');
      const nextBtn = root.querySelector('[data-imax-next]');
      const playBtn = root.querySelector('[data-imax-play]');
      const counter = root.querySelector('[data-imax-counter]');
      const progEl = root.querySelector('[data-imax-progress]');
      const origSlides = track ? Array.from(track.querySelectorAll('.imax-slide')) : [];
      const origCount = origSlides.length;
      if (!track || !origCount) return;

      const reel = document.createElement('div');
      reel.className = 'imax-reel';

      origSlides.forEach((s) => {
        reel.appendChild(s);
      });
      origSlides.forEach((s) => {
        const clone = s.cloneNode(true);
        clone.classList.add('is-clone');
        clone.setAttribute('aria-hidden', 'true');
        clone.setAttribute('tabindex', '-1');
        const cImg = clone.querySelector('img');
        if (cImg) cImg.loading = 'eager';
        reel.appendChild(clone);
      });
      track.appendChild(reel);

      const firstClone = reel.children[origCount] || null;
      let loopWidth = 0;
      let offset = 0;
      let currentSpeed = 0;
      let nudgeDelta = 0;
      let inView = !('IntersectionObserver' in window);
      let isDragging = false;
      let userPaused = false;
      let lastTs = 0;
      let rafId = null;

      function getBaseSpeed() {
        return window.innerWidth <= 640 ? 36 : 56;
      }

      function wrapOffset(v) {
        if (loopWidth <= 0) return 0;
        const r = v % loopWidth;
        return r < 0 ? r + loopWidth : r;
      }

      function applyVisual() {
        if (loopWidth <= 0) return;
        reel.style.transform = 'translate3d(' + (-offset).toFixed(2) + 'px, 0, 0)';
        if (progEl) {
          progEl.style.setProperty('--prog', (offset / loopWidth).toFixed(4));
        }
        if (counter) {
          const stepW = loopWidth / origCount;
          if (stepW > 0) {
            const activeIdx = Math.floor(wrapOffset(offset + stepW * 0.35) / stepW) % origCount;
            counter.textContent = pad2(activeIdx + 1) + ' / ' + pad2(origCount);
          }
        }
      }

      function measureLoop() {
        const prevLoop = loopWidth;
        let nextLoop = 0;
        if (firstClone && origSlides[0]) {
          nextLoop = firstClone.offsetLeft - origSlides[0].offsetLeft;
        }
        if (nextLoop > 10) {
          if (prevLoop > 10 && Math.abs(prevLoop - nextLoop) > 1) {
            offset = wrapOffset(offset * (nextLoop / prevLoop));
          }
          loopWidth = nextLoop;
          applyVisual();
        }
      }

      function shouldCruise() {
        return (
          origCount > 1 &&
          inView &&
          !document.hidden &&
          !userPaused &&
          !isDragging &&
          !isLightboxOpen() &&
          !isReducedMotion()
        );
      }

      function wakeLoop() {
        if (rafId === null) {
          lastTs = performance.now();
          rafId = requestAnimationFrame(onFrame);
        }
      }

      function onFrame(now) {
        rafId = null;
        if (loopWidth <= 0) measureLoop();
        if (!lastTs) lastTs = now;
        const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;

        const targetSpeed = shouldCruise() ? getBaseSpeed() : 0;
        currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 10);
        if (Math.abs(currentSpeed - targetSpeed) < 0.25) {
          currentSpeed = targetSpeed;
        }

        if (Math.abs(nudgeDelta) > 0.3) {
          const nudgeStep = nudgeDelta * Math.min(1, dt * 8);
          offset = wrapOffset(offset + nudgeStep);
          nudgeDelta -= nudgeStep;
        } else if (nudgeDelta !== 0) {
          offset = wrapOffset(offset + nudgeDelta);
          nudgeDelta = 0;
        }

        if (currentSpeed > 0) {
          offset = wrapOffset(offset + currentSpeed * dt);
        }

        applyVisual();

        if (shouldCruise() || currentSpeed > 0.25 || Math.abs(nudgeDelta) > 0.3) {
          rafId = requestAnimationFrame(onFrame);
        }
      }

      function syncState() {
        const cruising = shouldCruise();
        root.classList.toggle('is-paused', !cruising);
        if (playBtn) {
          playBtn.classList.toggle('is-paused', userPaused);
          playBtn.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
          const lbl = userPaused
            ? (playBtn.getAttribute('data-lbl-play') || 'Resume gallery autoplay')
            : (playBtn.getAttribute('data-lbl-pause') || 'Pause gallery autoplay');
          playBtn.setAttribute('aria-label', lbl);
        }
        if (cruising || currentSpeed > 0.25 || Math.abs(nudgeDelta) > 0.3) {
          wakeLoop();
        }
      }

      function nudgeBy(dir) {
        measureLoop();
        if (loopWidth <= 0) return;
        const stepW = loopWidth / origCount;
        if (isReducedMotion()) {
          offset = wrapOffset(offset + dir * stepW);
          applyVisual();
          return;
        }
        nudgeDelta += dir * stepW;
        wakeLoop();
      }

      if (prevBtn) prevBtn.addEventListener('click', () => nudgeBy(-1));
      if (nextBtn) nextBtn.addEventListener('click', () => nudgeBy(1));
      if (playBtn) {
        playBtn.addEventListener('click', () => {
          userPaused = !userPaused;
          syncState();
        });
      }

      root.addEventListener('keydown', (e) => {
        if (isLightboxOpen()) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          nudgeBy(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          nudgeBy(-1);
        }
      });

      let dragLastX = 0;
      let dragMoved = 0;
      let capturedDrag = false;
      let suppressClickUntil = 0;

      track.addEventListener('dragstart', (e) => {
        e.preventDefault();
      });

      track.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        isDragging = true;
        dragLastX = e.clientX;
        dragMoved = 0;
        capturedDrag = false;
        nudgeDelta = 0;
        currentSpeed = 0;
        track.classList.add('is-dragging');
        syncState();
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - dragLastX;
        dragLastX = e.clientX;
        dragMoved += Math.abs(dx);
        if (!capturedDrag && dragMoved > 6 && track.setPointerCapture) {
          capturedDrag = true;
          try { track.setPointerCapture(e.pointerId); } catch (_) {}
        }
        offset = wrapOffset(offset - dx);
        applyVisual();
      }, { passive: true });

      function endDrag(e) {
        if (!isDragging) return;
        isDragging = false;
        track.classList.remove('is-dragging');
        if (capturedDrag && track.releasePointerCapture && e && e.pointerId !== undefined) {
          try { track.releasePointerCapture(e.pointerId); } catch (_) {}
        }
        capturedDrag = false;
        if (dragMoved > 8) {
          suppressClickUntil = performance.now() + 240;
        }
        syncState();
      }

      window.addEventListener('pointerup', endDrag, { passive: true });
      window.addEventListener('pointercancel', endDrag, { passive: true });

      track.addEventListener('click', (e) => {
        if (performance.now() < suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);

      track.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          e.preventDefault();
          nudgeDelta = 0;
          offset = wrapOffset(offset + e.deltaX);
          applyVisual();
        }
      }, { passive: false });

      reel.addEventListener('click', (e) => {
        if (performance.now() < suppressClickUntil) return;
        const slide = e.target.closest('.imax-slide');
        if (!slide) return;
        const img = slide.querySelector('img');
        const h3 = slide.querySelector('h3');
        const p = slide.querySelector('p');
        if (img && window.__hcOpenLightbox) {
          window.__hcOpenLightbox(img.src, h3 ? h3.textContent : '', p ? p.textContent : '');
        }
      });

      if ('IntersectionObserver' in window) {
        const trackObserver = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting !== inView) {
              inView = entry.isIntersecting;
              if (inView) measureLoop();
              syncState();
            }
          });
        }, { threshold: 0.1 });
        trackObserver.observe(root);
      }

      if ('ResizeObserver' in window) {
        const reelObserver = new ResizeObserver(measureLoop);
        reelObserver.observe(reel);
      }
      window.addEventListener('resize', measureLoop);

      if (lightboxEl && 'MutationObserver' in window) {
        const lbObserver = new MutationObserver(syncState);
        lbObserver.observe(lightboxEl, { attributes: true, attributeFilter: ['class', 'hidden'] });
      }

      document.addEventListener('visibilitychange', syncState);
      if (reducedQuery && reducedQuery.addEventListener) {
        reducedQuery.addEventListener('change', syncState);
      }

      measureLoop();
      syncState();
    });
  }

  function initSpecLedgerFilter() {
    const btns = Array.from(document.querySelectorAll('[data-spec-cat]'));
    const items = Array.from(document.querySelectorAll('.ledger-item[data-cat]'));
    if (!btns.length || !items.length) return;

    btns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-spec-cat');
        btns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        items.forEach((item) => {
          const match = cat === 'all' || item.getAttribute('data-cat') === cat;
          item.hidden = !match;
        });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initHeaderAndMenu();
    initRevealsCountersAndLitLines();
    initParallax();
    initAutoVideos();
    initOrbitCinema();
    initCinemaStages();
    initSketchGalleryAndLightbox();
    initImaxCarousels();
    initSpecLedgerFilter();
  });
})();

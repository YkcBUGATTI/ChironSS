/* ==========================================================================
   Bugatti Chiron Super Sport · Longtail Wind-Tunnel & 7-Speed DSG Physics Lab
   Layers real-time laminar streamlines, +25 cm wake comparison, and 9-vent
   fender bleed over 4K photography (img/windtunnel-side-tipped.webp).
   ========================================================================== */

(function () {
  'use strict';

  const GEAR_MAX = [100, 160, 210, 280, 340, 415, 440];
  const MODE_CFG = {
    eb:       { height: '115 / 120', wingParked: 0, wingBase: 12, cd: '0.38', maxCap: 380, labelZh: 'EB 模式',     labelEn: 'EB Mode' },
    autobahn: { height: '95 / 100',  wingParked: 0, wingBase: 8,  cd: '0.36', maxCap: 380, labelZh: '高速巡航',    labelEn: 'Autobahn' },
    handling: { height: '90 / 95',   wingParked: 0, wingBase: 22, cd: '0.42', maxCap: 380, labelZh: '操控模式',    labelEn: 'Handling' },
    topspeed: { height: '80 / 89',   wingParked: 1, wingBase: 1,  cd: '0.35', maxCap: 440, labelZh: '极速模式',    labelEn: 'Top Speed' },
    airbrake: { height: '85 / 92',   wingParked: 0, wingBase: 39, cd: '0.68', maxCap: 490, labelZh: '空气制动',    labelEn: 'Airbrake' }
  };

  function computeTelemetry(speed, mode, tailMode, recordArmed, isEn) {
    const cfg = MODE_CFG[mode] || MODE_CFG.autobahn;
    const isIdle = speed <= 0.5;

    if (isIdle) {
      return {
        speedInt: 0,
        gear: 'N',
        rpm: 750,
        turboLabel: isEn ? '2× STANDBY' : '双涡轮待命',
        wingDeg: mode === 'topspeed' ? 1 : 0,
        heightStr: cfg.height,
        tyreG: 0,
        cd: cfg.cd,
        wakeScale: tailMode === 'standard' ? 1.0 : 0.60
      };
    }

    const activeMax = recordArmed ? [100, 160, 210, 280, 340, 415, 490] : GEAR_MAX;
    let gear = 7;
    for (let i = 0; i < activeMax.length; i++) {
      if (speed <= activeMax[i]) {
        gear = i + 1;
        break;
      }
    }

    const low = gear === 1 ? 0 : activeMax[gear - 2] * 0.72;
    const high = activeMax[gear - 1];
    const ratio = Math.max(0, Math.min(1, (speed - low) / Math.max(1, high - low)));
    const rpm = Math.round(2200 + ratio * (7080 - 2200));

    const turboLabel = rpm < 3800
      ? (isEn ? '2× EARLY' : '双涡轮早启')
      : (isEn ? '4× FULL' : '四涡轮全开');

    let wingDeg = cfg.wingBase;
    if (mode === 'eb' && speed < 180) wingDeg = 0;

    const tyreG = Math.round(4000 * Math.pow(speed / 420, 2));

    return {
      speedInt: Math.round(speed),
      gear: String(gear),
      rpm: rpm,
      turboLabel: turboLabel,
      wingDeg: wingDeg,
      heightStr: cfg.height,
      tyreG: tyreG,
      cd: cfg.cd,
      wakeScale: tailMode === 'standard' ? 1.0 : 0.60
    };
  }

  function initAeroLab() {
    const section = document.getElementById('aero-lab');
    const stage = document.getElementById('aeroStage');
    const canvas = document.getElementById('aeroCanvas');
    if (!section || !stage || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isEn = (document.documentElement.lang || '').toLowerCase().startsWith('en');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // UI Elements
    const slider = document.getElementById('speedSlider');
    const speedMaxLabel = document.getElementById('speedMaxLabel');
    const statusDot = document.getElementById('labStatusDot');
    const statusText = document.getElementById('labStatusText');
    const tailToggle = document.getElementById('tailToggle');
    const recordKeyToggle = document.getElementById('recordKeyToggle');
    const modeBtns = Array.from(section.querySelectorAll('[data-aero-mode]'));

    const numSpeed = document.getElementById('numSpeed');
    const numGearRpm = document.getElementById('numGearRpm');
    const numTurbo = document.getElementById('numTurbo');
    const numWing = document.getElementById('numWing');
    const numHeight = document.getElementById('numHeight');
    const numTyreG = document.getElementById('numTyreG');

    const state = {
      speed: 240,
      mode: 'autobahn',
      tail: 'longtail', // 'longtail' | 'standard'
      recordArmed: false,
      visible: false,
      userInteracted: false,
      sweepActive: false,
      sweepStart: 0
    };

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = 0;

    // Streamline particle pool
    const STREAM_COUNT = 26;
    const streams = Array.from({ length: STREAM_COUNT }, (_, i) => ({
      yNorm: 0.24 + (i / (STREAM_COUNT - 1)) * 0.44,
      phase: (i * 0.137) % 1,
      speedJitter: 0.92 + ((i * 37) % 17) * 0.01
    }));

    function resize() {
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function updateReadouts() {
      const t = computeTelemetry(state.speed, state.mode, state.tail, state.recordArmed, isEn);

      if (numSpeed) numSpeed.textContent = String(t.speedInt).padStart(3, '0');
      if (numGearRpm) numGearRpm.textContent = `${t.gear} · ${t.rpm.toLocaleString('en-US')}`;
      if (numTurbo) numTurbo.textContent = t.turboLabel;
      if (numWing) numWing.textContent = `${t.wingDeg}°`;
      if (numHeight) numHeight.textContent = t.heightStr;
      if (numTyreG) numTyreG.textContent = t.tyreG.toLocaleString('en-US');

      if (slider) {
        const maxVal = state.recordArmed ? 490 : 440;
        slider.max = String(maxVal);
        slider.value = String(Math.round(state.speed));
        const pct = Math.max(0, Math.min(100, (state.speed / maxVal) * 100));
        slider.style.setProperty('--pct', `${pct.toFixed(1)}%`);
      }

      if (speedMaxLabel) {
        speedMaxLabel.textContent = state.recordArmed ? '490 km/h' : '440 km/h';
      }

      if (statusDot) {
        statusDot.classList.toggle('is-armed', state.recordArmed || t.speedInt > 380);
      }

      if (statusText) {
        const cfg = MODE_CFG[state.mode];
        const mLabel = isEn ? cfg.labelEn : cfg.labelZh;
        const tailStr = state.tail === 'longtail'
          ? (isEn ? '+25 cm LONGTAIL · Cd ' : '+25 cm 长尾 · Cd ') + t.cd
          : (isEn ? 'STANDARD TAIL · WAKE +40%' : '标准车尾 · 尾涡 +40%');
        statusText.textContent = `${mLabel} · ${tailStr}`;
      }

      if (numSpeed && numSpeed.parentElement) {
        numSpeed.parentElement.classList.toggle('is-record', state.recordArmed && t.speedInt > 440);
        numSpeed.parentElement.classList.toggle('is-accent', t.speedInt >= 380 && t.speedInt <= 440);
      }
    }

    function syncButtons() {
      modeBtns.forEach((btn) => {
        const active = btn.getAttribute('data-aero-mode') === state.mode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      if (tailToggle) {
        const isLong = state.tail === 'longtail';
        tailToggle.classList.toggle('is-active', isLong);
        tailToggle.setAttribute('aria-pressed', isLong ? 'true' : 'false');
        tailToggle.textContent = isLong
          ? (isEn ? 'Tail: Longtail (+25 cm)' : '车尾：长尾 +25 cm')
          : (isEn ? 'Tail: Standard Wake' : '车尾：标准对比');
      }

      if (recordKeyToggle) {
        recordKeyToggle.classList.toggle('is-active', state.recordArmed);
        recordKeyToggle.setAttribute('aria-pressed', state.recordArmed ? 'true' : 'false');
      }
    }

    function stopSweep() {
      state.userInteracted = true;
      state.sweepActive = false;
    }

    // Event bindings
    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        stopSweep();
        const nextMode = btn.getAttribute('data-aero-mode');
        if (!MODE_CFG[nextMode]) return;
        state.mode = nextMode;

        if (nextMode === 'topspeed') {
          state.speed = state.recordArmed ? 490 : 440;
        } else if (nextMode === 'airbrake') {
          if (state.speed < 200) state.speed = 320;
        } else if (nextMode === 'eb') {
          if (state.speed <= 0.5) state.speed = 140;
          if (state.speed > 380) state.speed = 380;
        } else if (nextMode === 'autobahn') {
          if (state.speed <= 0.5 || state.speed > 380) state.speed = 280;
        } else if (nextMode === 'handling') {
          if (state.speed <= 0.5 || state.speed > 380) state.speed = 240;
        }

        syncButtons();
        updateReadouts();
        if (reducedMotion) drawFrame(0);
      });
    });

    if (tailToggle) {
      tailToggle.addEventListener('click', () => {
        stopSweep();
        state.tail = state.tail === 'longtail' ? 'standard' : 'longtail';
        syncButtons();
        updateReadouts();
        if (reducedMotion) drawFrame(0);
      });
    }

    if (recordKeyToggle) {
      recordKeyToggle.addEventListener('click', () => {
        stopSweep();
        state.recordArmed = !state.recordArmed;
        if (state.recordArmed) {
          state.mode = 'topspeed';
          state.speed = 490;
        } else if (state.speed > 440) {
          state.speed = 440;
        }
        syncButtons();
        updateReadouts();
        if (reducedMotion) drawFrame(0);
      });
    }

    if (slider) {
      slider.addEventListener('input', () => {
        stopSweep();
        state.speed = Number(slider.value);
        if (state.speed > 380 && state.mode !== 'topspeed' && state.mode !== 'airbrake') {
          state.mode = 'topspeed';
        }
        syncButtons();
        updateReadouts();
        if (reducedMotion) drawFrame(0);
      });
    }

    // Map photo-accurate car contour for streamlines (img/windtunnel-side-tipped.webp: 16:9 facing left)
    function mapImageY(origY) {
      const imgAspect = 16 / 9;
      const boxAspect = width / Math.max(1, height);
      const visibleFrac = boxAspect > imgAspect ? imgAspect / boxAspect : 1;
      const cropTop = 0.53 * (1 - visibleFrac);
      return ((origY - cropTop) / visibleFrac) * height;
    }

    function upperSurfaceY(nx) {
      // Empirical envelope matching Chiron SS side silhouette (nose x=0.226 -> tail x=0.805)
      if (nx < 0.226) return mapImageY(0.60);
      if (nx <= 0.355) {
        const u = (nx - 0.226) / (0.355 - 0.226);
        return mapImageY(0.60 - 0.145 * Math.pow(u, 0.72));
      }
      if (nx <= 0.515) {
        const u = (nx - 0.355) / (0.515 - 0.355);
        return mapImageY(0.455 - 0.072 * Math.sin(u * Math.PI * 0.5));
      }
      if (nx <= 0.805) {
        const u = (nx - 0.515) / (0.805 - 0.515);
        return mapImageY(0.383 + 0.118 * Math.pow(u, 1.35));
      }
      return mapImageY(0.501);
    }

    function drawFrame(dt) {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);

      const t = computeTelemetry(state.speed, state.mode, state.tail, state.recordArmed, isEn);
      const speedNorm = Math.max(0.06, state.speed / 440);
      const isStandardWake = state.tail === 'standard';
      const isAirbrake = state.mode === 'airbrake' && state.speed > 1;
      const floorY = mapImageY(0.688);
      const tailX = (isStandardWake ? 0.768 : 0.805) * width;
      const longTailEndX = 0.805 * width;
      const stdTailEndX = 0.768 * width;

      // 1. Laminar airflow streamlines
      ctx.lineCap = 'round';
      for (let i = 0; i < streams.length; i++) {
        const s = streams[i];
        s.phase = (s.phase + dt * (0.28 + speedNorm * 0.92) * s.speedJitter) % 1;

        const baseOrigY = s.yNorm;
        const baseY = mapImageY(baseOrigY);

        // Skip lines buried inside solid lower chassis; route smoothly over roof or under floor
        const underBody = baseOrigY > 0.655;
        const segLen = 0.18 + speedNorm * 0.14;
        const headX = s.phase * (1.18) - 0.08;
        const steps = 16;

        ctx.beginPath();
        for (let k = 0; k <= steps; k++) {
          const nx = headX - (k / steps) * segLen;
          const px = nx * width;
          let py = baseY;

          if (!underBody && nx > 0.19 && nx < 0.96) {
            const roof = upperSurfaceY(Math.min(0.805, nx));
            const clearance = (0.64 - baseOrigY) * height * 0.42;
            const targetRoofY = roof - Math.max(6, clearance);

            if (nx < 0.226) {
              const ramp = Math.max(0, (nx - 0.19) / 0.036);
              py = baseY * (1 - ramp) + Math.min(baseY, targetRoofY) * ramp;
            } else if (nx <= 0.805) {
              py = Math.min(baseY, targetRoofY);
              if (isAirbrake && nx > 0.72) {
                py -= (nx - 0.72) * height * 0.42;
              }
            } else {
              const wakeU = (nx - 0.805) / 0.155;
              const converge = isStandardWake ? 0.25 : 0.65;
              const vortexAmp = isStandardWake ? (10 + speedNorm * 14) * Math.sin(wakeU * 14 + s.phase * 18 + i) : 1.5 * Math.sin(wakeU * 6 + i);
              py = Math.min(baseY, targetRoofY) * (1 - wakeU * converge) + (baseY + 8) * (wakeU * converge) + vortexAmp;
            }
          } else if (underBody) {
            py = Math.min(floorY + 6, baseY);
            if (nx > 0.79) {
              const diffU = Math.min(1, (nx - 0.79) / 0.16);
              py -= diffU * height * 0.035;
            }
          }

          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }

        const wakeWarning = isStandardWake && headX > 0.77;
        const alpha = (0.10 + speedNorm * 0.34) * (1 - Math.abs(s.phase - 0.5) * 0.3);
        ctx.strokeStyle = wakeWarning
          ? `rgba(232, 93, 26, ${(alpha * 1.15).toFixed(3)})`
          : (state.recordArmed && state.speed > 440
            ? `rgba(255, 168, 108, ${alpha.toFixed(3)})`
            : `rgba(195, 220, 244, ${alpha.toFixed(3)})`);
        ctx.lineWidth = wakeWarning ? 1.5 : 1.15;
        ctx.stroke();
      }

      // 2. Front Fender 9-Vent Downforce Bleed (x ~ 0.275..0.325)
      if (state.speed > 100) {
        const ventAlpha = Math.min(0.65, (state.speed - 100) / 380);
        const ventBaseX = 0.292 * width;
        const ventBaseY = mapImageY(0.495);
        for (let v = 0; v < 4; v++) {
          const prog = ((lastTime * 0.0018 + v * 0.25) % 1);
          ctx.beginPath();
          ctx.moveTo(ventBaseX + v * 5, ventBaseY);
          ctx.quadraticCurveTo(
            ventBaseX + v * 7 + 16 * prog,
            ventBaseY - 18 * prog,
            ventBaseX + v * 8 + 38 * prog,
            ventBaseY - 22 * prog
          );
          ctx.strokeStyle = `rgba(159, 184, 209, ${(ventAlpha * (1 - prog)).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // 3. +25 cm Longtail Architectural Caliper Overlay (Rear tail comparison)
      const rulerY = mapImageY(0.34);
      const tailLipY = mapImageY(0.50);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(214, 158, 112, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(stdTailEndX, rulerY);
      ctx.lineTo(stdTailEndX, tailLipY + 26);
      ctx.moveTo(longTailEndX, rulerY);
      ctx.lineTo(longTailEndX, tailLipY + 26);
      ctx.stroke();
      ctx.setLineDash([]);

      // Dimension bracket
      ctx.strokeStyle = isStandardWake ? 'rgba(232, 93, 26, 0.9)' : 'rgba(214, 158, 112, 0.92)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(stdTailEndX, rulerY + 6);
      ctx.lineTo(longTailEndX, rulerY + 6);
      ctx.stroke();

      ctx.font = '600 11px "BUGATTI Mono", monospace';
      ctx.fillStyle = isStandardWake ? '#FF7A38' : '#D69E70';
      ctx.textAlign = 'center';
      const caliperLabel = isStandardWake
        ? (isEn ? 'STANDARD WAKE +40%' : '标准尾流 +40%')
        : (isEn ? '+25 cm LONGTAIL (−40% WAKE)' : '+25 cm 长尾 · 尾涡 −40%');
      ctx.fillText(caliperLabel, (stdTailEndX + longTailEndX) * 0.5 + 14, rulerY - 4);
      ctx.restore();

      // 4. Airbrake flare when 39 deg deployed
      if (isAirbrake) {
        const wingX = 0.77 * width;
        const wingY = mapImageY(0.45);
        const grad = ctx.createRadialGradient(wingX, wingY, 2, wingX, wingY, 44);
        grad.addColorStop(0, 'rgba(255, 122, 56, 0.42)');
        grad.addColorStop(1, 'rgba(255, 122, 56, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(wingX, wingY, 44, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(now) {
      if (!state.visible) {
        rafId = 0;
        return;
      }
      if (!lastTime) lastTime = now;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Optional brief entry wake sweep (< 0.85s) if user has not interacted yet
      if (state.sweepActive && !state.userInteracted) {
        const elapsed = (now - state.sweepStart) / 850;
        if (elapsed >= 1) {
          state.sweepActive = false;
          state.speed = 240;
          updateReadouts();
        } else {
          const eased = 1 - Math.pow(1 - elapsed, 3);
          state.speed = eased * 240;
          updateReadouts();
        }
      }

      drawFrame(dt);
      rafId = requestAnimationFrame(loop);
    }

    // Lifecycle & Observers
    const ro = new ResizeObserver(() => {
      resize();
      if (reducedMotion || !state.visible) drawFrame(0);
    });
    ro.observe(stage);

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        state.visible = entry.isIntersecting;
        if (state.visible) {
          resize();
          if (!state.userInteracted && !reducedMotion && state.sweepStart === 0) {
            state.speed = 0;
            state.sweepActive = true;
            state.sweepStart = performance.now();
          }
          if (reducedMotion) {
            drawFrame(0);
          } else if (!rafId) {
            lastTime = 0;
            rafId = requestAnimationFrame(loop);
          }
        } else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      });
    }, { threshold: 0.12 });

    io.observe(section);

    // Initial static paint
    resize();
    syncButtons();
    updateReadouts();
    drawFrame(0);
  }

  document.addEventListener('DOMContentLoaded', initAeroLab);
})();

(function () {
  'use strict';

  var DESMOS_DEMO_KEY = 'dcb31709b452b1cf9dc26972add0fda6';
  var desmosApiKey = DESMOS_DEMO_KEY;
  var desmosInstance = null;
  var desmosLoading = false;
  var desmosFailed = false;
  var enableDesmos = true;
  var activeCalcTab = 'desmos'; // 'desmos' | 'dacalc'
  var uiInjected = false;
  var isExpanded = false;

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    var msg = event.data;
    if (msg && msg.type === 'SAT_LMS_INIT' && msg.payload) {
      if (msg.payload.desmosApiKey) {
        desmosApiKey = String(msg.payload.desmosApiKey).trim() || DESMOS_DEMO_KEY;
      }
      if (typeof msg.payload.enableDesmos === 'boolean') {
        enableDesmos = msg.payload.enableDesmos;
        if (!enableDesmos) activeCalcTab = 'dacalc';
        if (uiInjected) {
          document.getElementById('da-tab-desmos').hidden = !enableDesmos;
          switchCalcMode(activeCalcTab);
        }
      }
      // Show brief Bluebook transition notice when entering Module 2
      if (msg.payload.moduleIndex === 2) {
        showModuleTransitionBanner(msg.payload.config && msg.payload.config.title);
      }
    }
  });

  function showModuleTransitionBanner(title) {
    var existing = document.getElementById('da-module-transition');
    if (existing) existing.remove();
    var banner = document.createElement('div');
    banner.id = 'da-module-transition';
    banner.style.cssText =
      'position:fixed;inset:0;z-index:9999;background:rgba(0,51,102,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;';
    banner.innerHTML =
      '<div style="color:#FFD700;font-size:12px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;">Module 1 Hoàn Tất</div>' +
      '<h2 style="font-size:24px;font-weight:900;margin:8px 0;">Đang chuyển sang Module 2 (Adaptive)</h2>' +
      '<p style="font-size:14px;color:#dbeafe;max-width:420px;margin-bottom:20px;">' +
      'Hệ thống đã tự động định tuyến độ khó phù hợp.' +
      '</p>' +
      '<button type="button" id="da-start-m2-btn" style="background:#FFD700;color:#003366;font-weight:900;padding:10px 24px;border-radius:999px;border:none;cursor:pointer;font-size:14px;">Bắt đầu Module 2 →</button>';
    document.body.appendChild(banner);
    document.getElementById('da-start-m2-btn').onclick = function () {
      banner.remove();
    };
  }

  function clampModalPosition(modal) {
    if (!modal) return;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var w = Math.min(modal.offsetWidth || 520, vw - 24);
    var h = Math.min(modal.offsetHeight || 500, vh - 128);
    modal.style.width = w + 'px';
    modal.style.height = h + 'px';

    var rect = modal.getBoundingClientRect();
    var left = rect.left;
    var top = rect.top;
    if (!modal.style.left || left < 8 || left + w > vw - 8) {
      left = Math.max(12, Math.min(vw - w - 12, 24));
      modal.style.left = left + 'px';
    }
    if (!modal.style.top || top < 56 || top + h > vh - 68) {
      top = Math.max(58, Math.min(vh - h - 72, 64));
      modal.style.top = top + 'px';
    }
    modal.style.right = 'auto';
    modal.style.bottom = 'auto';
  }

  function injectCalculatorUI() {
    if (uiInjected) return;
    var modal = document.getElementById('calculator-modal');
    var header = document.getElementById('calc-header');
    var daCalcEl = document.getElementById('practice-calculator');
    if (!modal || !header || !daCalcEl) return;

    uiInjected = true;
    modal.style.resize = 'both';
    modal.style.overflow = 'hidden';
    modal.style.minWidth = '360px';
    modal.style.minHeight = '400px';
    modal.style.maxWidth = '92vw';
    modal.style.maxHeight = 'calc(100vh - 130px)';
    modal.style.width = '540px';
    modal.style.height = '500px';

    // Add size toggle button in header
    var closeBtn = header.querySelector('button');
    var resizeBtn = document.createElement('button');
    resizeBtn.type = 'button';
    resizeBtn.id = 'da-desmos-resize-btn';
    resizeBtn.textContent = 'Mở rộng';
    resizeBtn.style.cssText =
      'font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;background:#e2e8f0;color:#0f172a;margin-left:auto;margin-right:8px;cursor:pointer;';
    resizeBtn.onclick = function (e) {
      e.stopPropagation();
      isExpanded = !isExpanded;
      modal.style.width = isExpanded ? Math.min(780, window.innerWidth - 32) + 'px' : '540px';
      modal.style.height = isExpanded ? Math.min(620, window.innerHeight - 140) + 'px' : '500px';
      resizeBtn.textContent = isExpanded ? 'Thu gọn' : 'Mở rộng';
      clampModalPosition(modal);
      if (desmosInstance) desmosInstance.resize();
      if (window.DACalculator && typeof window.DACalculator.resize === 'function') {
        window.DACalculator.resize();
      }
    };
    if (closeBtn) header.insertBefore(resizeBtn, closeBtn);

    // Tab bar between Desmos & DACalc
    var tabBar = document.createElement('div');
    tabBar.id = 'da-calc-mode-tabs';
    tabBar.style.cssText =
      'display:flex;align-items:center;gap:6px;padding:6px 10px;background:#f1f5f9;border-bottom:1px solid #cbd5e1;';
    tabBar.innerHTML =
      '<button type="button" id="da-tab-desmos" style="padding:4px 12px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;border:1px solid #003366;background:#003366;color:#FFD700;">Desmos Đồ thị</button>' +
      '<button type="button" id="da-tab-dacalc" style="padding:4px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid #cbd5e1;background:#fff;color:#334155;">Máy tính Khoa học (DACalc)</button>' +
      '<span id="da-desmos-status" style="margin-left:auto;font-size:11px;color:#64748b;"></span>';
    modal.insertBefore(tabBar, daCalcEl);

    // Desmos container (kept mounted so expressions persist across close/reopen)
    var desmosWrap = document.createElement('div');
    desmosWrap.id = 'desmos-calc-container';
    desmosWrap.style.cssText = 'width:100%;height:calc(100% - 78px);';
    modal.insertBefore(desmosWrap, daCalcEl);

    daCalcEl.style.height = 'calc(100% - 78px)';
    daCalcEl.style.overflow = 'auto';

    document.getElementById('da-tab-desmos').hidden = !enableDesmos;
    document.getElementById('da-tab-desmos').onclick = function () {
      switchCalcMode('desmos');
    };
    document.getElementById('da-tab-dacalc').onclick = function () {
      switchCalcMode('dacalc');
    };

    // Clamp position after drag ends
    document.addEventListener('mouseup', function () {
      if (modal.style.display === 'block') {
        clampModalPosition(modal);
      }
    });

    // ResizeObserver keeps Desmos fitted when user drags bottom-right corner
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(function () {
        if (modal.style.display === 'block' && desmosInstance) {
          desmosInstance.resize();
        }
      }).observe(modal);
    }
  }

  function switchCalcMode(mode) {
    activeCalcTab = mode;
    var desmosWrap = document.getElementById('desmos-calc-container');
    var daCalcEl = document.getElementById('practice-calculator');
    var btnDesmos = document.getElementById('da-tab-desmos');
    var btnDa = document.getElementById('da-tab-dacalc');
    if (!desmosWrap || !daCalcEl) return;

    if (mode === 'desmos' && enableDesmos && !desmosFailed) {
      desmosWrap.style.display = 'block';
      daCalcEl.style.display = 'none';
      if (btnDesmos) {
        btnDesmos.style.background = '#003366';
        btnDesmos.style.color = '#FFD700';
      }
      if (btnDa) {
        btnDa.style.background = '#fff';
        btnDa.style.color = '#334155';
      }
      ensureDesmosLoaded();
      if (desmosInstance) desmosInstance.resize();
    } else {
      desmosWrap.style.display = 'none';
      daCalcEl.style.display = 'block';
      if (btnDa) {
        btnDa.style.background = '#003366';
        btnDa.style.color = '#FFD700';
      }
      if (btnDesmos) {
        btnDesmos.style.background = '#fff';
        btnDesmos.style.color = '#334155';
      }
      if (window.DACalculator && typeof window.DACalculator.resize === 'function') {
        window.DACalculator.resize();
      }
    }
  }

  function setStatus(text) {
    var el = document.getElementById('da-desmos-status');
    if (el) el.textContent = text;
  }

  function ensureDesmosLoaded() {
    if (desmosInstance) {
      desmosInstance.resize();
      return;
    }
    if (desmosFailed) {
      switchCalcMode('dacalc');
      return;
    }
    var container = document.getElementById('desmos-calc-container');
    if (!container) return;

    if (typeof window.Desmos !== 'undefined' && window.Desmos.GraphingCalculator) {
      desmosInstance = window.Desmos.GraphingCalculator(container, {
        expressions: true,
        keypad: true,
        settingsMenu: true,
        expressionsCollapsed: false,
        zoomButtons: true,
      });
      setStatus('');
      return;
    }

    if (desmosLoading) return;
    desmosLoading = true;
    setStatus('Đang tải Desmos...');

    var script = document.createElement('script');
    script.src = 'https://www.desmos.com/api/v1.11/calculator.js?apiKey=' + encodeURIComponent(desmosApiKey);
    script.async = true;
    script.onload = function () {
      desmosLoading = false;
      if (typeof window.Desmos !== 'undefined' && window.Desmos.GraphingCalculator) {
        desmosInstance = window.Desmos.GraphingCalculator(container, {
          expressions: true,
          keypad: true,
          settingsMenu: true,
          expressionsCollapsed: false,
          zoomButtons: true,
        });
        setStatus('');
      } else {
        desmosFailed = true;
        setStatus('Fallback: DACalc ngoại tuyến');
        switchCalcMode('dacalc');
      }
    };
    script.onerror = function () {
      desmosLoading = false;
      desmosFailed = true;
      setStatus('Fallback: DACalc ngoại tuyến');
      switchCalcMode('dacalc');
    };
    document.head.appendChild(script);
  }

  window.addEventListener('load', function () {
    var origToggle = window.toggleTool;
    if (typeof origToggle === 'function') {
      window.toggleTool = function (id) {
        if (id === 'calculator-modal') {
          injectCalculatorUI();
          var modal = document.getElementById('calculator-modal');
          var open = modal && modal.style.display !== 'block';
          // Let original toggle open/close via CSS display without destroying state
          var res = origToggle.apply(this, arguments);
          if (open && modal) {
            clampModalPosition(modal);
            switchCalcMode(activeCalcTab);
          }
          return res;
        }
        return origToggle.apply(this, arguments);
      };
    }
  });
})();

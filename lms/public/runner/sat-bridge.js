(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var isLmsMode = params.get('lms') === '1';
  if (!isLmsMode) return;

  var bridgeState = {
    initialized: false,
    attemptId: null,
    assignmentId: null,
    answerPolicy: 'immediate',
    allowReview: true,
    isReview: false,
    hasNextModule: false,
    trackTabSwitch: false,
    tabSwitchCount: 0,
    submitting: false,
    syncTimer: null,
    lastSnapshot: null,
    reviewModules: [],
    activeReviewModuleIdx: 0,
  };

  // Load Crimson Pro fallback for Minion Pro on devices without Adobe Minion Pro installed
  var fontLink = document.createElement('link');
  fontLink.rel = 'stylesheet';
  fontLink.href =
    'https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Inter:wght@400;500;600;700;800&display=swap';
  document.head.appendChild(fontLink);

  // Hide teacher-only chrome & enforce authentic Bluebook SAT + Minion Pro typography in LMS runner
  var style = document.createElement('style');
  style.textContent = [
    ':root { --sat-font-size: 1.15rem; --sat-line-height: 1.62; }',
    'body.lms-runner #teacher-view { display: none !important; }',
    'body.lms-runner #bb-embedded-banner { display: none !important; }',
    'body.lms-runner #da-hub-from-results { display: none !important; }',
    'body.lms-runner #da-result-review-tools { display: none !important; }',
    'body.lms-runner .font-sat, body.lms-runner #stimulus-area, body.lms-runner #question-text-area, body.lms-runner .opt-text-body, body.lms-runner #expl-passage-content, body.lms-runner #expl-answer-content { font-family: "Minion Pro", "MinionPro-Regular", "Crimson Pro", Georgia, "Times New Roman", serif !important; font-size: var(--sat-font-size); line-height: var(--sat-line-height); color: #0f172a; letter-spacing: 0.004em; -webkit-font-smoothing: antialiased; }',
    'body.lms-runner .katex { font-size: 1.03em !important; }',
    'body.lms-runner #stimulus-pane > div, body.lms-runner #question-pane > div { padding: 1.75rem 2.25rem !important; }',
    'body.lms-runner #stimulus-area p, body.lms-runner #question-text-area p { margin-bottom: 0.85em; }',
    'body.lms-runner #stimulus-area img, body.lms-runner #question-text-area img { display: block; margin: 1rem auto; max-height: 360px; object-fit: contain; }',
    'body.lms-runner .sat-option { border: 1.5px solid #cbd5e1 !important; border-radius: 10px !important; padding: 12px 16px !important; min-height: 54px !important; background: #ffffff; transition: border-color .15s, background-color .15s, box-shadow .15s; }',
    'body.lms-runner .sat-option:hover { border-color: #64748b !important; background: #f8fafc !important; }',
    'body.lms-runner .sat-option.selected { border: 2px solid #004488 !important; background: #eff6ff !important; box-shadow: 0 0 0 1px rgba(0,68,136,0.12); }',
    'body.lms-runner .sat-option.correct-answer { border: 2px solid #059669 !important; background: #ecfdf5 !important; }',
    'body.lms-runner .sat-option.wrong-answer { border: 2px solid #dc2626 !important; background: #fef2f2 !important; }',
    'body.lms-runner .sat-option .opt-text-body u { text-decoration: none !important; }',
    'body.lms-runner .sat-circle { font-family: "Inter", system-ui, sans-serif !important; font-weight: 700 !important; font-size: 0.85rem !important; }',
    'body.lms-runner #expl-answer-box, body.lms-runner #expl-passage-box { border-radius: 12px !important; padding: 1rem 1.25rem !important; }',
    'body.lms-runner table.da-imported-table, body.lms-runner .student-content table { border-collapse: collapse; margin: 1rem auto; color: #0f172a; background: #ffffff; font-variant-numeric: tabular-nums; width: auto; min-width: 55%; }',
    'body.lms-runner .da-imported-table :is(td,th), body.lms-runner .student-content :is(td,th) { border: 1px solid #64748b; padding: 0.5rem 0.9rem; text-align: center; vertical-align: middle; }',
    'body.lms-runner .da-imported-table th, body.lms-runner .student-content th { background: #e4effa; font-weight: 700; }',
    'body.lms-runner .da-imported-table tr:nth-child(even) td { background: #f8fafc; }',
    'body.lms-runner .lms-module-tabs { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1rem; }',
    'body.lms-runner .lms-module-tab { padding: 0.45rem 0.9rem; border-radius: 9999px; border: 1.5px solid #cbd5e1; background: #ffffff; color: #334155; font-family: "Inter", sans-serif; font-size: 0.78rem; font-weight: 700; cursor: pointer; transition: all .15s; }',
    'body.lms-runner .lms-module-tab.active { background: #003366; color: #ffffff; border-color: #003366; }',
  ].join('\n');
  document.head.appendChild(style);
  document.addEventListener('DOMContentLoaded', function () {
    document.body.classList.add('lms-runner');

    // Remove all "Trang Giáo viên" / "Quản lý đề thi" wording in student runner
    document.querySelectorAll('button').forEach(function (btn) {
      var txt = (btn.textContent || '').trim();
      if (/Về trang Giáo viên/i.test(txt)) {
        btn.innerHTML = '<i class="fa-solid fa-arrow-left mr-1"></i> Về trang Học sinh';
      } else if (/Thoát về trang Giáo viên/i.test(txt)) {
        btn.innerHTML = '<i class="fa-solid fa-right-from-bracket w-4"></i> Thoát bài làm';
      } else if (/^Trang Giáo viên$/i.test(txt)) {
        btn.innerHTML = '<i class="fa-solid fa-house mr-1"></i> Về trang Học sinh';
      } else if (/Quản lý đề thi/i.test(txt)) {
        btn.innerHTML = '<i class="fa-solid fa-list-check"></i> Quay lại bài tập';
      }
    });

    var report = document.createElement('button');
    report.textContent = 'Hỏi bài / Báo lỗi';
    report.style.cssText =
      'position:fixed;right:12px;bottom:84px;z-index:80;padding:5px 10px;border:1px solid #cbd5e1;background:white;color:#0f172a;font-family:Inter,sans-serif;font-size:12px;font-weight:600;border-radius:8px;box-shadow:0 2px 6px rgba(15,23,42,.08)';
    report.onclick = async function () {
      var q = questions[currentQIndex];
      if (!q) return;
      var dialog=document.createElement('dialog');
      dialog.style.cssText='margin:auto;width:min(92vw,440px);padding:22px;border-radius:18px;color:#073660;box-shadow:0 10px 80px #001b4270;background:white;border:1px solid #dce6ef;font:15px/1.6 system-ui';
      dialog.innerHTML='<form style="display:grid;gap:12px"><b style="font-size:19px">Câu '+(currentQIndex+1)+'</b><label><input type="radio" name="category" value="ask_teacher" checked> Hỏi thầy/TA chữa câu này</label><label><input type="radio" name="category" value="report_error"> Báo lỗi đề/đáp án</label><textarea name="description" maxlength="1500" required rows="4" placeholder="Bạn cần giải thích ở bước nào?" style="border:1px solid #a7bcd1;border-radius:10px;padding:10px"></textarea><output role="status">Đồng hồ vẫn chạy khi bạn gửi câu hỏi.</output><div style="display:flex;justify-content:end;gap:20px"><button type="button">Đóng</button><button type="submit" style="background:#003366;color:white;padding:9px 22px;border-radius:9px">Gửi</button></div></form>';
      document.body.appendChild(dialog);dialog.onclose=function(){dialog.remove()};dialog.querySelector('button').onclick=function(){dialog.close()};
      var form=dialog.querySelector('form'),send=form.querySelector('[type=submit]'),note=form.querySelector('output');
      var attempt=bridgeState.attemptId;
      form.onsubmit=async function(e){e.preventDefault();var data=new FormData(form);if(!data.get('description').trim()){note.textContent='Hãy nhập nội dung.';return}
      send.disabled=true;note.textContent='Đang gửi…';
      try{var r=await fetch('/api/issues',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({attemptId:attempt,questionId:q.id,description:data.get('description'),category:data.get('category')})});if(!r.ok)throw Error();note.textContent='Đã gửi. Xem trả lời tại chuông thông báo.';send.hidden=true;setTimeout(function(){dialog.close()},1600)}catch{note.textContent='Chưa gửi được. Vui lòng thử lại.';send.disabled=false}};
      dialog.showModal();
    };
    document.body.appendChild(report);
  });

  function collectSnapshot() {
    var elim = {};
    if (typeof eliminatedOptions === 'object' && eliminatedOptions) {
      Object.keys(eliminatedOptions).forEach(function (k) {
        var val = eliminatedOptions[k];
        elim[k] = val instanceof Set ? Array.from(val) : Array.isArray(val) ? val : [];
      });
    }
    var marks = [];
    if (typeof markedQuestions !== 'undefined' && markedQuestions) {
      marks =
        markedQuestions instanceof Set
          ? Array.from(markedQuestions)
          : Array.isArray(markedQuestions)
            ? markedQuestions
            : [];
    }
    recordTime();
    var spent =
      typeof totalTimeSec === 'number' && typeof timeLeft === 'number'
        ? Math.max(0, totalTimeSec - timeLeft)
        : 0;

    return {
      attemptId: bridgeState.attemptId,
      assignmentId: bridgeState.assignmentId,
      currentQIndex: typeof currentQIndex === 'number' ? currentQIndex : 0,
      timeLeft: typeof timeLeft === 'number' ? timeLeft : 0,
      elapsedSec: Math.max(
        spent,
        Math.round(
          Object.values(timeByQuestion).reduce(function (sum, s) {
            return sum + Number(s);
          }, 0),
        ),
      ),
      timeByQuestion: Object.assign({}, timeByQuestion),
      tabSwitchCount: bridgeState.tabSwitchCount,
      userAnswers: typeof userAnswers === 'object' && userAnswers ? Object.assign({}, userAnswers) : {},
      userAnnotations:
        typeof userAnnotations === 'object' && userAnnotations ? Object.assign({}, userAnnotations) : {},
      eliminatedOptions: elim,
      markedQuestions: marks,
    };
  }

  var timeByQuestion = {},
    lastTime = 0,
    lastId = null;
  function recordTime() {
    var now = performance.now();
    if (lastId && bridgeState.initialized && !bridgeState.isReview)
      timeByQuestion[lastId] = (timeByQuestion[lastId] || 0) + (now - lastTime) / 1000;
    lastTime = now;
    lastId =
      !document.hidden &&
      typeof questions !== 'undefined' &&
      typeof currentQIndex !== 'undefined' &&
      questions[currentQIndex]
        ? questions[currentQIndex].id
        : null;
  }
  document.addEventListener('visibilitychange', recordTime);
  function scheduleSync() {
    if (!bridgeState.initialized || bridgeState.isReview || bridgeState.submitting) return;
    if (bridgeState.syncTimer) clearTimeout(bridgeState.syncTimer);
    bridgeState.syncTimer = setTimeout(function () {
      var snap = collectSnapshot();
      window.parent.postMessage({ type: 'SAT_LMS_PROGRESS', payload: snap }, '*');
    }, 1200);
  }

  var endsAt = 0;
  window.satLmsCanEdit = function () {
    return (
      bridgeState.initialized &&
      !bridgeState.submitting &&
      !bridgeState.isReview &&
      !isReviewMode &&
      Date.now() < endsAt
    );
  };
  function runClock() {
    clearInterval(timerInterval);
    endsAt = Date.now() + timeLeft * 1000;
    updateTimerDisplay();
    timerInterval = setInterval(function () {
      if (!bridgeState.initialized || bridgeState.submitting || bridgeState.isReview) return;
      var remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (remaining === timeLeft) return;
      timeLeft = remaining;
      updateTimerDisplay();
      if (timeLeft === 0) {
        clearInterval(timerInterval);
        window.submitExam();
      } else if (timeLeft % 15 === 0) scheduleSync();
    }, 250);
  }
  function renderReviewModuleTabs() {
    var mods = bridgeState.reviewModules || [];
    // 1. Inside #results-page (above #results-question-map)
    var map = document.getElementById('results-question-map');
    if (map && map.parentElement) {
      var existingResTabs = document.getElementById('lms-results-module-tabs');
      if (existingResTabs) existingResTabs.remove();
      if (mods.length > 1) {
        var wrap = document.createElement('div');
        wrap.id = 'lms-results-module-tabs';
        wrap.className = 'lms-module-tabs';
        mods.forEach(function (mod, idx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lms-module-tab' + (idx === bridgeState.activeReviewModuleIdx ? ' active' : '');
          btn.textContent = mod.label + ' (' + mod.correctCount + '/' + mod.totalCount + ')';
          btn.onclick = function () {
            selectReviewModule(idx, false);
          };
          wrap.appendChild(btn);
        });
        map.parentElement.insertBefore(wrap, map);
      }
    }

    // 2. Inside #review-mode-banner
    var banner = document.getElementById('review-mode-banner');
    if (banner) {
      var existingBannerTabs = document.getElementById('lms-banner-module-tabs');
      if (existingBannerTabs) existingBannerTabs.remove();
      if (mods.length > 1) {
        var bWrap = document.createElement('div');
        bWrap.id = 'lms-banner-module-tabs';
        bWrap.className = 'flex items-center gap-1.5';
        mods.forEach(function (mod, idx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className =
            'px-2.5 py-1 rounded text-xs font-bold transition ' +
            (idx === bridgeState.activeReviewModuleIdx
              ? 'bg-[#003366] text-white'
              : 'bg-white text-slate-700 border border-amber-300 hover:bg-amber-100');
          btn.textContent = 'Module ' + mod.moduleIndex + ' (' + mod.correctCount + '/' + mod.totalCount + ')';
          btn.onclick = function () {
            selectReviewModule(idx, true);
          };
          bWrap.appendChild(btn);
        });
        banner.insertBefore(bWrap, banner.children[1] || null);
      }
    }
  }

  function renderResultsQuestionMap(statuses, allowReview) {
    var map = document.getElementById('results-question-map');
    if (!map || !Array.isArray(statuses)) return;
    map.innerHTML = '';
    statuses.forEach(function (st, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      var cls =
        st === 'correct'
          ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
          : st === 'incorrect'
            ? 'bg-red-100 text-red-700 border-red-300'
            : 'bg-slate-100 text-slate-500 border-slate-300';
      btn.className = 'h-10 rounded-lg border font-bold text-xs flex items-center justify-center ' + cls;
      btn.innerText = String(idx + 1);
      if (allowReview) {
        btn.onclick = function () {
          if (typeof openReviewMode === 'function') openReviewMode(idx);
        };
      }
      map.appendChild(btn);
    });
  }

  function selectReviewModule(idx, openInReview) {
    var mods = bridgeState.reviewModules || [];
    var mod = mods[idx];
    if (!mod) return;
    bridgeState.activeReviewModuleIdx = idx;
    questions = mod.questions || [];
    userAnswers = Object.assign({}, mod.userAnswers || {});
    var totalEl = document.getElementById('footer-q-total');
    if (totalEl) totalEl.innerText = String(questions.length);
    var secEl = document.getElementById('header-section-name');
    if (secEl) secEl.innerText = mod.label;
    renderReviewModuleTabs();
    renderResultsQuestionMap(mod.statuses || [], bridgeState.allowReview);
    if (openInReview && typeof openReviewMode === 'function') {
      openReviewMode(0);
    }
  }

  function applyPayload(payload) {
    clearTimeout(bridgeState.syncTimer);
    bridgeState.submitting = false;
    bridgeState.attemptId = payload.attemptId;
    bridgeState.assignmentId = payload.assignmentId;
    bridgeState.answerPolicy = payload.answerPolicy || 'immediate';
    bridgeState.allowReview = payload.allowReview !== false;
    bridgeState.isReview = payload.mode === 'review';
    bridgeState.hasNextModule = Boolean(payload.hasNextModule);
    bridgeState.trackTabSwitch = Boolean(payload.trackTabSwitch);
    bridgeState.tabSwitchCount = Number(payload.tabSwitchCount) || 0;
    bridgeState.reviewModules = Array.isArray(payload.reviewModules) ? payload.reviewModules : [];
    bridgeState.activeReviewModuleIdx = 0;

    // Update global config & questions
    if (payload.config) {
      testConfig = Object.assign({}, testConfig, payload.config);
    }
    if (Array.isArray(payload.questions)) {
      questions = payload.questions;
    }

    // Restore attempt state
    var saved = payload.savedAttempt || {};
    timeByQuestion = saved.timeByQuestion || {};
    lastId = null;
    userAnswers = saved.userAnswers ? Object.assign({}, saved.userAnswers) : {};
    userAnnotations = saved.userAnnotations ? Object.assign({}, saved.userAnnotations) : {};
    eliminatedOptions = {};
    if (saved.eliminatedOptions && typeof saved.eliminatedOptions === 'object') {
      Object.keys(saved.eliminatedOptions).forEach(function (k) {
        eliminatedOptions[k] = new Set(saved.eliminatedOptions[k] || []);
      });
    }
    markedQuestions = new Set(Array.isArray(saved.markedQuestions) ? saved.markedQuestions : []);

    // Persist into localStorage as offline cache only
    try {
      if (typeof saveToStorage === 'function') saveToStorage();
    } catch (_) {}

    document.body.classList.remove('mode-teacher');
    document.body.classList.add('lms-runner');

    if (bridgeState.isReview) {
      if (bridgeState.reviewModules.length > 0) {
        selectReviewModule(0, true);
      } else if (typeof openReviewMode === 'function') {
        openReviewMode(0);
      }
    } else {
      isReviewMode = false;
      var limitMin = Number(testConfig.timeLimit) || 32;
      totalTimeSec = limitMin * 60;
      timeLeft = typeof saved.timeLeft === 'number' && saved.timeLeft > 0 ? saved.timeLeft : totalTimeSec;
      currentQIndex = typeof saved.currentQIndex === 'number' ? saved.currentQIndex : 0;
      if (currentQIndex < 0 || currentQIndex >= questions.length) currentQIndex = 0;

      if (typeof applyConfigToUI === 'function') applyConfigToUI();
      if (typeof switchView === 'function') switchView('student-view');
      var label = testConfig.section === 'math' ? 'Toán học' : 'Đọc & Viết';
      document.getElementById('header-section-name').innerText = label;
      document.getElementById('header-test-title').innerText = testConfig.title;
      document.getElementById('review-section-label').innerText = label + ' — ' + testConfig.title;
      document.getElementById('review-header-title').innerText = label + ' • Kiểm tra bài làm';
      document.getElementById('footer-q-total').innerText = questions.length;
      document.getElementById('review-mode-banner').classList.add('hidden');
      updateDirectionsContent();
      runClock();
      renderQuestionContent(currentQIndex);
    }

    bridgeState.initialized = true;
    recordTime();
  }

  function installHooks() {
    // Wrap interaction functions to sync progress to LMS
    [
      'selectOption',
      'saveSPR',
      'toggleMark',
      'toggleEliminate',
      'saveCurrentAnnotations',
      'loadQuestion',
    ].forEach(function (fnName) {
      var orig = window[fnName];
      if (typeof orig === 'function') {
        window[fnName] = function () {
          var res = orig.apply(this, arguments);
          if (fnName === 'loadQuestion') recordTime();
          scheduleSync();
          return res;
        };
      }
    });

    // Override returnToTeacher to exit back to LMS
    window.returnToTeacher = function (askConfirm) {
      if (askConfirm && !bridgeState.isReview) {
        if (!confirm('Lưu tiến độ và quay lại danh sách bài tập?')) return;
      }
      if (typeof timerInterval !== 'undefined' && timerInterval) {
        clearInterval(timerInterval);
      }
      clearTimeout(bridgeState.syncTimer);
      bridgeState.submitting = true;
      window.parent.postMessage({ type: 'SAT_LMS_EXIT', payload: collectSnapshot() }, '*');
    };

    // Intercept submitExam to advance to Module 2 (if Adaptive) or grade on server
    var origSubmit = window.submitExam;
    window.submitExam = function () {
      if (!bridgeState.initialized || bridgeState.submitting || bridgeState.isReview) return;
      bridgeState.submitting = true;
      if (typeof timerInterval !== 'undefined' && timerInterval) {
        clearInterval(timerInterval);
      }
      clearTimeout(bridgeState.syncTimer);
      var snap = collectSnapshot();
      if (bridgeState.hasNextModule && !bridgeState.isReview) {
        window.parent.postMessage({ type: 'SAT_LMS_NEXT_MODULE', payload: snap }, '*');
        return;
      }
      window.parent.postMessage({ type: 'SAT_LMS_SUBMIT', payload: snap }, '*');

      if (typeof origSubmit === 'function' && bridgeState.answerPolicy === 'immediate') {
        // Wait for SAT_LMS_GRADED from parent so server-authoritative answers are used
      }
    };
  }

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    var msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'SAT_LMS_EXIT_FAILED') {
      bridgeState.submitting = false;
      timeLeft = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (timeLeft > 0) runClock();
      else window.submitExam();
      return;
    }
    if (msg.type === 'SAT_LMS_SAVE_FAILED') {
      bridgeState.submitting = false;
      alert('Chưa xác nhận được kết quả. Kiểm tra kết nối và thử nộp lại.');
      if (timeLeft > 0) runClock();
      return;
    }
    if (msg.type === 'SAT_LMS_INIT' && msg.payload) {
      applyPayload(msg.payload);
    } else if (msg.type === 'SAT_LMS_GRADED' && msg.payload) {
      bridgeState.initialized = false;
      bridgeState.isReview = true;
      bridgeState.allowReview = Boolean(msg.payload.allowReview);
      bridgeState.reviewModules = Array.isArray(msg.payload.reviewModules)
        ? msg.payload.reviewModules
        : [];
      bridgeState.activeReviewModuleIdx = Math.max(0, bridgeState.reviewModules.length - 1);
      clearTimeout(bridgeState.syncTimer);

      if (bridgeState.reviewModules.length > 0) {
        var activeMod = bridgeState.reviewModules[bridgeState.activeReviewModuleIdx];
        questions = activeMod.questions || [];
        userAnswers = Object.assign({}, activeMod.userAnswers || {});
      } else if (Array.isArray(msg.payload.questions)) {
        questions = msg.payload.questions;
      }

      if (typeof window.SatCore !== 'undefined') {
        if (typeof switchView === 'function') switchView('results-page');
        var s = msg.payload.summary || {};
        var setTxt = function (id, val) {
          var el = document.getElementById(id);
          if (el) el.innerText = String(val);
        };
        setTxt(
          'res-test-info',
          (testConfig.section === 'math' ? 'Toán học' : 'Đọc & Viết') + ' — ' + testConfig.title,
        );
        setTxt(
          'score-display',
          s.scaledScore != null ? s.scaledScore + '/800' : s.percent != null ? s.percent + '%' : 'Đã nộp',
        );
        setTxt('score-raw-display', s.rawText || s.correct + ' / ' + s.total + ' câu đúng');
        setTxt('res-correct-num', s.correct ?? 0);
        setTxt('res-wrong-num', s.wrong ?? 0);
        setTxt('res-skip-num', s.skipped ?? 0);
        if (typeof formatTime === 'function') {
          setTxt('res-time-spent', formatTime(s.elapsedSec ?? 0));
        }

        renderReviewModuleTabs();
        var mapStatuses =
          bridgeState.reviewModules.length > 0
            ? bridgeState.reviewModules[bridgeState.activeReviewModuleIdx].statuses
            : s.statuses || [];
        renderResultsQuestionMap(mapStatuses, bridgeState.allowReview);
      }
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && bridgeState.initialized && !bridgeState.isReview && bridgeState.trackTabSwitch) {
      bridgeState.tabSwitchCount += 1;
      scheduleSync();
    }
  });

  window.addEventListener('load', function () {
    installHooks();
    window.parent.postMessage({ type: 'SAT_LMS_READY' }, '*');
  });
})();

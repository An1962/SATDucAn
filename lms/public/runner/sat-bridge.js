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
    isReview: false,
    hasNextModule: false,
    trackTabSwitch: false,
    tabSwitchCount: 0,
    submitting: false,
    syncTimer: null,
    lastSnapshot: null,
  };

  // Hide teacher-only chrome immediately in LMS runner mode
  var style = document.createElement('style');
  style.textContent = [
    'body.lms-runner #teacher-view { display: none !important; }',
    'body.lms-runner #bb-embedded-banner { display: none !important; }',
    'body.lms-runner #da-hub-from-results { display: none !important; }',
    'body.lms-runner #da-result-review-tools { display: none !important; }',
  ].join('\n');
  document.head.appendChild(style);
  document.addEventListener('DOMContentLoaded', function () {
    document.body.classList.add('lms-runner');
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
      marks = markedQuestions instanceof Set ? Array.from(markedQuestions) : Array.isArray(markedQuestions) ? markedQuestions : [];
    }
    var spent = typeof totalTimeSec === 'number' && typeof timeLeft === 'number'
      ? Math.max(0, totalTimeSec - timeLeft)
      : 0;

    return {
      attemptId: bridgeState.attemptId,
      assignmentId: bridgeState.assignmentId,
      currentQIndex: typeof currentQIndex === 'number' ? currentQIndex : 0,
      timeLeft: typeof timeLeft === 'number' ? timeLeft : 0,
      elapsedSec: spent,
      tabSwitchCount: bridgeState.tabSwitchCount,
      userAnswers: typeof userAnswers === 'object' && userAnswers ? Object.assign({}, userAnswers) : {},
      userAnnotations: typeof userAnnotations === 'object' && userAnnotations ? Object.assign({}, userAnnotations) : {},
      eliminatedOptions: elim,
      markedQuestions: marks,
    };
  }

  function scheduleSync() {
    if (!bridgeState.initialized || bridgeState.isReview) return;
    if (bridgeState.syncTimer) clearTimeout(bridgeState.syncTimer);
    bridgeState.syncTimer = setTimeout(function () {
      var snap = collectSnapshot();
      window.parent.postMessage({ type: 'SAT_LMS_PROGRESS', payload: snap }, '*');
    }, 1200);
  }

  function applyPayload(payload) {
    bridgeState.submitting = false;
    bridgeState.attemptId = payload.attemptId;
    bridgeState.assignmentId = payload.assignmentId;
    bridgeState.answerPolicy = payload.answerPolicy || 'immediate';
    bridgeState.isReview = payload.mode === 'review';
    bridgeState.hasNextModule = Boolean(payload.hasNextModule);
    bridgeState.trackTabSwitch = Boolean(payload.trackTabSwitch);
    bridgeState.tabSwitchCount = Number(payload.tabSwitchCount) || 0;

    // Update global config & questions
    if (payload.config) {
      testConfig = Object.assign({}, testConfig, payload.config);
    }
    if (Array.isArray(payload.questions)) {
      questions = payload.questions;
    }

    // Restore attempt state
    var saved = payload.savedAttempt || {};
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
      if (typeof openReviewMode === 'function') {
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
      if (typeof loadQuestion === 'function') loadQuestion(currentQIndex);
      if (typeof startTimer === 'function') startTimer();
    }

    bridgeState.initialized = true;
  }

  function installHooks() {
    // Wrap interaction functions to sync progress to LMS
    ['selectOption', 'saveSPR', 'toggleMark', 'toggleEliminate', 'saveCurrentAnnotations', 'loadQuestion'].forEach(function (fnName) {
      var orig = window[fnName];
      if (typeof orig === 'function') {
        window[fnName] = function () {
          var res = orig.apply(this, arguments);
          scheduleSync();
          return res;
        };
      }
    });

    // Override returnToTeacher to exit back to LMS
    window.returnToTeacher = function (askConfirm) {
      if (askConfirm && !bridgeState.isReview) {
        if (!confirm('Thoát bài làm và quay lại trang LMS? Tiến độ của bạn đã được lưu.')) return;
      }
      if (typeof timerInterval !== 'undefined' && timerInterval) {
        clearInterval(timerInterval);
      }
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
    if (msg.type === 'SAT_LMS_SAVE_FAILED') {
      bridgeState.submitting = false;
      alert('Chưa xác nhận được kết quả. Kiểm tra kết nối và thử nộp lại.');
      if (timeLeft > 0 && typeof startTimer === 'function') startTimer();
      return;
    }
    if (msg.type === 'SAT_LMS_INIT' && msg.payload) {
      applyPayload(msg.payload);
    } else if (msg.type === 'SAT_LMS_GRADED' && msg.payload) {
      bridgeState.initialized = false;
      clearTimeout(bridgeState.syncTimer);
      // Server returned graded questions/explanations (if allowed) & summary
      if (Array.isArray(msg.payload.questions)) {
        questions = msg.payload.questions;
      }
      if (typeof window.SatCore !== 'undefined') {
        // Let original submitExam render #results-page with server-provided keys
        var origSubmit = window.submitExam;
        // Temporarily restore and render results
        if (typeof switchView === 'function') switchView('results-page');
        var s = msg.payload.summary || {};
        var setTxt = function (id, val) {
          var el = document.getElementById(id);
          if (el) el.innerText = String(val);
        };
        setTxt('res-test-info', (testConfig.section === 'math' ? 'Toán học' : 'Đọc & Viết') + ' — ' + testConfig.title);
        setTxt('score-display', s.scaledScore != null ? s.scaledScore + '/800' : s.percent != null ? s.percent + '%' : 'Đã nộp');
        setTxt('score-raw-display', s.rawText || (s.correct + ' / ' + s.total + ' câu đúng'));
        setTxt('res-correct-num', s.correct ?? 0);
        setTxt('res-wrong-num', s.wrong ?? 0);
        setTxt('res-skip-num', s.skipped ?? 0);
        if (typeof formatTime === 'function') {
          setTxt('res-time-spent', formatTime(s.elapsedSec ?? 0));
        }
        var map = document.getElementById('results-question-map');
        if (map && Array.isArray(s.statuses)) {
          map.innerHTML = '';
          s.statuses.forEach(function (st, idx) {
            var btn = document.createElement('button');
            btn.type = 'button';
            var cls = st === 'correct'
              ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
              : st === 'incorrect'
              ? 'bg-red-100 text-red-700 border-red-300'
              : 'bg-slate-100 text-slate-500 border-slate-300';
            btn.className = 'h-10 rounded-lg border font-bold text-xs flex items-center justify-center ' + cls;
            btn.innerText = String(idx + 1);
            if (msg.payload.allowReview) {
              btn.onclick = function () {
                if (typeof openReviewMode === 'function') openReviewMode(idx);
              };
            }
            map.appendChild(btn);
          });
        }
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

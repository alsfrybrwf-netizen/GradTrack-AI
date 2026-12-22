/**
 * GradTrack AI — Frontend Controller
 * يدير الحسابات الثلاثة (الطالب، المشرف، الأدمن)، العداد التنازلي،
 * وكيل الذكاء الاصطناعي، الشات بوت، متصفح المشروع، ومختبر الشادر.
 */
(function () {
  const state = {
    user: null,
    activeView: null,
    studentData: null,
    supervisorData: null,
    adminData: null,
    selectedSupervisorStudentId: null,
    countdownTimer: null,
    activeProjectId: null,
  };

  const ROLE_LABELS = {
    student: "طالب مشروع تخرج",
    supervisor: "مشرف المشروع / الدكتور",
    admin: "مدير النظام (Admin)",
  };

  const STATUS_LABELS = {
    completed: "منجزة ✅",
    in_progress: "قيد التنفيذ ⏳",
    pending: "قيد الانتظار ⏸️",
  };

  const PRIORITY_LABELS = {
    high: "عالية",
    medium: "متوسطة",
    low: "منخفضة",
  };

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---------------- Auth & Boot ----------------
  async function boot() {
    window.GradTrackShader.initBackground();
    bindLoginEvents();
    bindGlobalEvents();
    bindBrowserAndShaderEvents();
    bindChatbotEvents();

    if (window.GradTrackAPI.getToken()) {
      try {
        const res = await window.GradTrackAPI.me();
        onAuthenticated(res.user);
        return;
      } catch {
        window.GradTrackAPI.setToken("");
      }
    }
    showLogin();
  }

  function showLogin() {
    document.getElementById("loginView").classList.remove("hidden");
    document.getElementById("appShell").classList.add("hidden");
    document.getElementById("chatFab").classList.add("hidden");
    document.getElementById("chatDrawer").classList.add("hidden");
  }

  function bindLoginEvents() {
    document.querySelectorAll(".demo-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("loginEmail").value = btn.dataset.email;
        document.getElementById("loginPassword").value = btn.dataset.pass;
        document.getElementById("loginForm").requestSubmit();
      });
    });

    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const errBox = document.getElementById("loginError");
      errBox.classList.add("hidden");
      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;
      try {
        const res = await window.GradTrackAPI.login(email, password);
        window.GradTrackAPI.setToken(res.token);
        onAuthenticated(res.user);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove("hidden");
      }
    });
  }

  function bindGlobalEvents() {
    document.getElementById("logoutBtn").addEventListener("click", async () => {
      try { await window.GradTrackAPI.logout(); } catch {}
      window.GradTrackAPI.setToken("");
      state.user = null;
      clearInterval(state.countdownTimer);
      showLogin();
    });

    document.getElementById("refreshBtn").addEventListener("click", () => {
      loadActiveView(true);
      showToast("تم تحديث البيانات بنجاح");
    });

    document.getElementById("openChatTopBtn").addEventListener("click", () => {
      openChatDrawer();
    });
  }

  function onAuthenticated(user) {
    state.user = user;
    document.getElementById("loginView").classList.add("hidden");
    document.getElementById("appShell").classList.remove("hidden");
    document.getElementById("chatFab").classList.remove("hidden");

    document.getElementById("sidebarUserName").textContent = user.full_name;
    document.getElementById("sidebarUserDept").textContent = user.department || "";
    const roleBadge = document.getElementById("sidebarUserRole");
    roleBadge.textContent = ROLE_LABELS[user.role] || user.role;
    roleBadge.className = `role-badge role-${user.role}`;

    buildNavMenu(user.role);
    initChatWelcome();

    const defaultView =
      user.role === "student"
        ? "student"
        : user.role === "supervisor"
        ? "supervisor"
        : "admin";
    switchView(defaultView);
  }

  function buildNavMenu(role) {
    const nav = document.getElementById("navMenu");
    const items = [];
    if (role === "student") {
      items.push({ id: "student", icon: "📊", label: "لوحة بيانات الطالب" });
    }
    if (role === "supervisor") {
      items.push({ id: "supervisor", icon: "👨‍🏫", label: "لوحة متابعة الطلاب" });
    }
    if (role === "admin") {
      items.push({ id: "admin", icon: "🛡️", label: "لوحة تحكم الأدمن" });
      items.push({ id: "supervisor", icon: "👨‍🏫", label: "متابعة إنجاز الطلاب" });
    }
    items.push({ id: "ai", icon: "🤖", label: "وكيل الذكاء الاصطناعي" });
    items.push({ id: "browser", icon: "🗂️", label: "متصفح المشروع و Shader" });

    nav.innerHTML = items
      .map(
        (it) =>
          `<button class="nav-item" data-view="${it.id}"><span>${it.icon}</span><span>${it.label}</span></button>`
      )
      .join("");

    nav.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });
  }

  function switchView(viewId) {
    state.activeView = viewId;
    document.querySelectorAll(".nav-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.view === viewId);
    });
    document.querySelectorAll(".view-section").forEach((el) => el.classList.add("hidden"));

    const titles = {
      student: ["لوحة بيانات الطالب", "متابعة الإنجاز الفعلي، المهام المنجزة، والوقت المتبقي للتسليم"],
      supervisor: ["لوحة مشرف المشروع / الدكتور", "مراقبة دقيقة لتقدم كل طالب وإضافة التقييمات والملاحظات"],
      admin: ["لوحة تحكم مدير النظام (Admin)", "إدارة الحسابات والمشاريع والمهام ومراقبة حالة النظام"],
      ai: ["وكيل الذكاء الاصطناعي (AI Agent)", "تحليل تلقائي لحالة المشروع، تنبيهات التأخر، واقتراح الخطوة التالية"],
      browser: ["متصفح المشروع ومختبر الـ Shader", "استعراض هيكل الملفات والمخرجات مع معاينة WebGL / GLSL تفاعلية"],
    };
    const [t, s] = titles[viewId] || ["لوحة التحكم", ""];
    document.getElementById("pageTitle").textContent = t;
    document.getElementById("pageSubtitle").textContent = s;

    const map = {
      student: "viewStudentDashboard",
      supervisor: "viewSupervisorDashboard",
      admin: "viewAdminDashboard",
      ai: "viewAIAgent",
      browser: "viewProjectBrowser",
    };
    document.getElementById(map[viewId]).classList.remove("hidden");
    loadActiveView();
  }

  async function loadActiveView() {
    if (state.activeView === "student") {
      await renderStudentDashboard();
    } else if (state.activeView === "supervisor") {
      await renderSupervisorDashboard();
    } else if (state.activeView === "admin") {
      await renderAdminDashboard();
    } else if (state.activeView === "ai") {
      await renderAIAgentView();
    } else if (state.activeView === "browser") {
      await loadProjectBrowserTree();
      window.GradTrackShader.initStudio();
      updateShaderSourceCode("aurora");
    }
  }

  // ---------------- 1. Student Dashboard ----------------
  async function renderStudentDashboard(studentId = null) {
    const container = document.getElementById("viewStudentDashboard");
    container.innerHTML = `<div class="card">جاري تحميل بيانات المشروع...</div>`;
    try {
      const data = await window.GradTrackAPI.getStudentDashboard(studentId);
      state.studentData = data;
      if (!data.project) {
        container.innerHTML = `<div class="card"><h3>لا يوجد مشروع مسند لهذا الحساب بعد</h3><p style="color:var(--text-muted)">تواصل مع الأدمن لإسناد مشروع تخرج لحسابك.</p></div>`;
        return;
      }

      const { project, tasks, notes, metrics, ai_agent } = data;
      state.activeProjectId = project.id;
      window.GradTrackShader.setGlobalProgress(metrics.progress_pct);

      const bannerClass = metrics.has_achieved ? "yes" : "no";
      const bannerTitle = metrics.has_achieved
        ? "✅ نعم — الطالب أنجز جزءاً فعلياً من المشروع"
        : "🚨 لا — لم يتم إنجاز أي مهمة من المشروع حتى الآن";

      container.innerHTML = `
        <div class="achievement-banner ${bannerClass}">
          <div>
            <div style="font-size:0.84rem; color:var(--text-muted); margin-bottom:4px;">المشروع: ${escapeHtml(project.title)}</div>
            <h2 style="font-size:1.25rem; margin-bottom:4px;">${bannerTitle}</h2>
            <p style="font-size:0.9rem; color:#e2e8f0;">${escapeHtml(metrics.achievement_label)} • المشرف: ${escapeHtml(project.supervisor_name || "غير محدد")}</p>
          </div>
          <div>
            <div style="font-size:0.78rem; color:var(--text-muted); margin-bottom:6px; text-align:center;">⏳ الوقت المتبقي للتسليم</div>
            <div class="countdown-box" id="studentCountdown">
              <div class="cd-unit"><span class="num" id="cdDays">00</span><span class="lbl">يوم</span></div>
              <div class="cd-unit"><span class="num" id="cdHours">00</span><span class="lbl">ساعة</span></div>
              <div class="cd-unit"><span class="num" id="cdMins">00</span><span class="lbl">دقيقة</span></div>
              <div class="cd-unit"><span class="num" id="cdSecs">00</span><span class="lbl">ثانية</span></div>
            </div>
          </div>
        </div>

        <div class="grid-4">
          <div class="kpi-card">
            <div class="label">المهام المنجزة من الإجمالي</div>
            <div class="value" style="color:var(--accent);">${metrics.completed_tasks} / ${metrics.total_tasks}</div>
            <div class="sub">قيد التنفيذ: ${metrics.in_progress_tasks} • متبقية: ${metrics.pending_tasks}</div>
          </div>
          <div class="kpi-card">
            <div class="label">نسبة التقدم الكلية</div>
            <div class="value" style="color:var(--primary);">${metrics.progress_pct}%</div>
            <div class="progress-track"><div class="progress-fill" style="width:${metrics.progress_pct}%"></div></div>
          </div>
          <div class="kpi-card">
            <div class="label">حالة الوكيل الذكي (AI Agent)</div>
            <div class="value" style="font-size:1.15rem; margin-top:6px;">
              <span class="badge badge-${ai_agent.health_code}">${escapeHtml(ai_agent.health_status)}</span>
            </div>
            <div class="sub">مؤشر الخطورة: ${ai_agent.risk_score}/100</div>
          </div>
          <div class="kpi-card">
            <div class="label">تقييم الدكتور المشرف</div>
            <div class="value" style="color:var(--purple);">${project.grade !== null ? project.grade + " / 100" : "قيد التقييم"}</div>
            <div class="sub">الموعد النهائي: ${escapeHtml(project.deadline)}</div>
          </div>
        </div>

        <div class="grid-2">
          <div class="kpi-card">
            <div class="label">عدد مرات دخولك إلى الموقع</div>
            <div class="value" style="color:var(--primary);">${Number(data.student?.login_count || 0)}</div>
            <div class="sub">إجمالي مرات تسجيل الدخول بهذا الحساب</div>
          </div>
          <div class="card">
            <div class="card-header"><h3>👨‍🏫 بيانات المدرس والشعبة</h3></div>
            <p><strong>اسم المدرس:</strong> ${escapeHtml(project.supervisor_name || "غير محدد")}</p>
            <p style="margin-top:8px;"><strong>التخصص:</strong> ${escapeHtml(project.supervisor_department || "غير محدد")}</p>
            <p style="margin-top:8px;"><strong>رقم الشعبة:</strong> ${escapeHtml(project.section_number || "غير محدد")}</p>
          </div>
        </div>

        <div class="grid-2">
          <div class="card" style="display:flex; flex-direction:column; align-items:center; justify-content:center;">
            <div class="card-header" style="width:100%;">
              <h3>📈 مؤشر الإنجاز الدائري</h3>
              <span class="badge badge-${metrics.has_achieved ? "success" : "danger"}">${metrics.has_achieved ? "أنجز" : "لم ينجز بعد"}</span>
            </div>
            <canvas id="studentRingChart"></canvas>
            <p style="font-size:0.84rem; color:var(--text-muted); margin-top:8px;">الوتيرة المطلوبة: ${escapeHtml(ai_agent.required_pace)}</p>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>📊 التقدم حسب مراحل المشروع</h3>
              <span class="badge badge-info">${metrics.stage_breakdown.length} مراحل</span>
            </div>
            <canvas id="studentStageChart"></canvas>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <h3>🤖 توصية وكيل الذكاء الاصطناعي الفورية</h3>
              <span class="badge badge-${ai_agent.health_code}">تحليل تلقائي</span>
            </div>
            ${ai_agent.alerts
              .map(
                (a) =>
                  `<div class="alert-item ${a.level}"><strong>${escapeHtml(a.title)}</strong><div style="font-size:0.86rem; color:#cbd5e1;">${escapeHtml(a.message)}</div></div>`
              )
              .join("")}
            <div style="margin-top:12px; padding:12px; background:rgba(56,189,248,0.08); border:1px solid rgba(56,189,248,0.25); border-radius:10px;">
              <strong style="color:var(--primary);">🎯 الخطوة التالية المقترحة:</strong>
              <div style="font-weight:700; margin:4px 0;">${escapeHtml(ai_agent.next_step.task_title)}</div>
              <small style="color:var(--text-muted);">الإطار الزمني المقترح: ${escapeHtml(ai_agent.next_step.recommended_window)}</small>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>👨‍🏫 ملاحظات الدكتور المشرف</h3>
              <span class="badge badge-info">${notes.length} ملاحظات</span>
            </div>
            ${
              notes.length
                ? notes
                    .map(
                      (n) => `
                  <div class="alert-item" style="border-right-color:var(--purple);">
                    <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--text-muted); margin-bottom:4px;">
                      <strong>${escapeHtml(n.supervisor_name)}</strong>
                      <span>${escapeHtml(n.created_at)}</span>
                    </div>
                    <div style="font-size:0.9rem;">${escapeHtml(n.note)}</div>
                    ${n.rating !== null ? `<div style="margin-top:6px;"><span class="badge badge-success">التقييم: ${n.rating}/100</span></div>` : ""}
                  </div>`
                    )
                    .join("")
                : `<p style="color:var(--text-muted);">لا توجد ملاحظات مسجلة من المشرف بعد.</p>`
            }
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>✅ قائمة مهام المشروع (يمكنك تحديث الحالة مباشرة)</h3>
            <span class="badge badge-info">تحديث لحظي</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>المهمة</th>
                  <th>المرحلة</th>
                  <th>الأولوية</th>
                  <th>المخرج</th>
                  <th>الحالة</th>
                  <th>ملاحظة</th>
                </tr>
              </thead>
              <tbody>
                ${tasks
                  .map(
                    (t) => `
                  <tr>
                    <td><strong>${escapeHtml(t.title)}</strong></td>
                    <td>${escapeHtml(t.stage)}</td>
                    <td>${PRIORITY_LABELS[t.priority] || t.priority}</td>
                    <td><code style="color:#7dd3fc;">${escapeHtml(t.deliverable || "—")}</code></td>
                    <td><span class="badge badge-${t.status}">${STATUS_LABELS[t.status]}</span></td>
                    <td><small style="color:var(--text-muted);">تُحدَّث الحالة من قِبل المشرف</small></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;

      // Render Canvas Charts
      window.GradTrackCharts.drawProgressRing("studentRingChart", metrics.progress_pct, metrics.completed_tasks, metrics.total_tasks);
      window.GradTrackCharts.drawStageBars("studentStageChart", metrics.stage_breakdown);

      // Start live countdown
      startCountdown(metrics.remaining_seconds);

    } catch (err) {
      container.innerHTML = `<div class="error-msg">${escapeHtml(err.message)}</div>`;
    }
  }

  function startCountdown(initialSeconds) {
    clearInterval(state.countdownTimer);
    let secs = Math.max(0, initialSeconds);
    const tick = () => {
      const d = Math.floor(secs / 86400);
      const h = Math.floor((secs % 86400) / 3600);
      const m = Math.floor((secs % 3600) / 60);
      const s = secs % 60;
      const set = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(v).padStart(2, "0");
      };
      set("cdDays", d);
      set("cdHours", h);
      set("cdMins", m);
      set("cdSecs", s);
      if (secs > 0) secs--;
    };
    tick();
    state.countdownTimer = setInterval(tick, 1000);
  }

  // ---------------- 2. Supervisor Dashboard ----------------
  async function renderSupervisorDashboard() {
    const container = document.getElementById("viewSupervisorDashboard");
    container.innerHTML = `<div class="card">جاري تحميل قائمة الطلاب...</div>`;
    try {
      const data = await window.GradTrackAPI.getSupervisorStudents();
      state.supervisorData = data;
      const { students, cohort_summary } = data;
      window.GradTrackShader.setGlobalProgress(cohort_summary.avg_progress);

      if (students.length && !state.selectedSupervisorStudentId) {
        state.selectedSupervisorStudentId = students[0].project.student_id;
      }
      const selected = students.find((s) => s.project.student_id === state.selectedSupervisorStudentId) || students[0];
      if (selected) state.activeProjectId = selected.project.id;

      container.innerHTML = `
        <div class="grid-4">
          <div class="kpi-card">
            <div class="label">إجمالي الطلاب تحت الإشراف</div>
            <div class="value">${cohort_summary.total_students}</div>
            <div class="sub">متوسط التقدم: ${cohort_summary.avg_progress}%</div>
          </div>
          <div class="kpi-card">
            <div class="label">طلاب أنجزوا مهام</div>
            <div class="value" style="color:var(--accent);">${cohort_summary.achieved_students}</div>
            <div class="sub">بدأوا العمل الفعلي</div>
          </div>
          <div class="kpi-card">
            <div class="label">لم ينجزوا شيئاً بعد</div>
            <div class="value" style="color:var(--danger);">${cohort_summary.not_started_students}</div>
            <div class="sub">يحتاجون متابعة عاجلة</div>
          </div>
          <div class="kpi-card">
            <div class="label">حالات خطرة (رصد AI Agent)</div>
            <div class="value" style="color:var(--warning);">${cohort_summary.at_risk_students}</div>
            <div class="sub">مؤشر خطورة ≥ 65%</div>
          </div>
        </div>

        <div class="card" style="margin-bottom:18px;">
          <div class="card-header">
            <h3>📋 قائمة الطلاب وحالة إنجازهم الدقيقة</h3>
            <span class="badge badge-info">انقر على "متابعة" لعرض التفاصيل وإضافة تقييم</span>
          </div>
          <div class="form-group" style="max-width:420px; margin:12px 0;">
            <label for="supervisorStudentSearch">🔎 البحث باسم الطالب</label>
            <input id="supervisorStudentSearch" type="search" placeholder="اكتب اسم الطالب للبحث..." />
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>الطالب</th>
                  <th>مرات الدخول</th>
                  <th>المشروع</th>
                  <th>هل أنجز؟</th>
                  <th>المهام المنجزة / المتبقية</th>
                  <th>نسبة التقدم</th>
                  <th>الوقت المتبقي</th>
                  <th>تقييم AI Agent</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                ${students
                  .map(
                    (s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.project.student_name)}</strong><br><small style="color:var(--text-muted)">${escapeHtml(s.project.student_department)}</small></td>
                    <td>${Number(s.student_login_count || 0)}</td>
                    <td>${escapeHtml(s.project.title)}</td>
                    <td><span class="badge badge-${s.metrics.has_achieved ? "success" : "danger"}">${s.metrics.has_achieved ? "نعم ✅" : "لا ❌"}</span></td>
                    <td>منجز: <strong>${s.metrics.completed_tasks}</strong> • متبقي: <strong>${s.metrics.remaining_tasks}</strong></td>
                    <td style="min-width:120px;">
                      <strong>${s.metrics.progress_pct}%</strong>
                      <div class="progress-track"><div class="progress-fill" style="width:${s.metrics.progress_pct}%"></div></div>
                    </td>
                    <td>${s.metrics.remaining_days} يوم</td>
                    <td><span class="badge badge-${s.ai_agent.health_code}">${escapeHtml(s.ai_agent.health_status)}</span></td>
                    <td><button class="btn btn-primary btn-sm inspect-student-btn" data-student-id="${s.project.student_id}">متابعة وتقييم</button></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        ${selected ? renderSupervisorDetailPanel(selected) : ""}
      `;

      const searchBox = document.getElementById("supervisorStudentSearch");
      if (searchBox) searchBox.addEventListener("input", () => {
        const q = searchBox.value.trim().toLowerCase();
        container.querySelectorAll("tbody tr").forEach((row) => {
          row.style.display = row.textContent.toLowerCase().includes(q) ? "" : "none";
        });
      });

      container.querySelectorAll(".inspect-student-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedSupervisorStudentId = Number(btn.dataset.studentId);
          renderSupervisorDashboard();
        });
      });

      container.querySelectorAll(".supervisor-task-status").forEach((sel) => {
        sel.addEventListener("change", async () => {
          try {
            await window.GradTrackAPI.updateTaskStatus(Number(sel.dataset.taskId), sel.value);
            showToast("تم تحديث حالة المهمة بواسطة المشرف");
            await renderSupervisorDashboard();
          } catch (err) { showToast("خطأ: " + err.message); }
        });
      });

      const addTaskForm = document.getElementById("supervisorAddTaskForm");
      if (addTaskForm) addTaskForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await window.GradTrackAPI.adminCreateTask({
            project_id: Number(addTaskForm.dataset.projectId),
            title: document.getElementById("supervisorNewTaskTitle").value.trim(),
            stage: document.getElementById("supervisorNewTaskStage").value,
            priority: document.getElementById("supervisorNewTaskPriority").value
          });
          showToast("تمت إضافة المهمة إلى مشروع الطالب");
          await renderSupervisorDashboard();
        } catch (err) { showToast("خطأ: " + err.message); }
      });

      const noteForm = document.getElementById("supervisorNoteForm");
      if (noteForm) {
        noteForm.addEventListener("submit", async (e) => {
          e.preventDefault();
          const pid = Number(noteForm.dataset.projectId);
          const note = document.getElementById("supNoteText").value.trim();
          const rating = document.getElementById("supNoteRating").value;
          try {
            await window.GradTrackAPI.addSupervisorNote(pid, note, rating);
            showToast("تم حفظ الملاحظة والتقييم وإرسالها للطالب");
            renderSupervisorDashboard();
          } catch (err) {
            showToast("خطأ: " + err.message);
          }
        });
      }
    } catch (err) {
      container.innerHTML = `<div class="error-msg">${escapeHtml(err.message)}</div>`;
    }
  }

  function renderSupervisorDetailPanel(item) {
    const { project, tasks, notes, metrics, ai_agent } = item;
    return `
      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <h3>🤖 ملخص الوكيل الذكي للطالب: ${escapeHtml(project.student_name)}</h3>
            <span class="badge badge-${ai_agent.health_code}">خطورة: ${ai_agent.risk_score}/100</span>
          </div>
          <p style="background:rgba(15,23,42,0.7); padding:14px; border-radius:10px; border:1px solid var(--border); font-size:0.92rem; margin-bottom:14px;">
            ${escapeHtml(ai_agent.supervisor_summary)}
          </p>
          <h4 style="margin-bottom:8px; font-size:0.94rem;">تفاصيل المهام (${metrics.completed_tasks}/${metrics.total_tasks}):</h4>
          <div style="display:flex; flex-direction:column; gap:6px; max-height:240px; overflow-y:auto;">
            ${tasks
              .map(
                (t) => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; background:rgba(30,41,59,0.5); border-radius:8px; font-size:0.86rem;">
                <span>${escapeHtml(t.title)} <small style="color:var(--text-muted)">(${escapeHtml(t.stage)})</small></span>
                <select class="supervisor-task-status" data-task-id="${t.id}" style="width:auto; padding:5px;">
                  <option value="pending" ${t.status === "pending" ? "selected" : ""}>قيد الانتظار</option>
                  <option value="in_progress" ${t.status === "in_progress" ? "selected" : ""}>قيد التنفيذ</option>
                  <option value="completed" ${t.status === "completed" ? "selected" : ""}>منجزة</option>
                </select>
              </div>`
              )
              .join("")}
          </div>
          <form id="supervisorAddTaskForm" data-project-id="${project.id}" style="margin-top:14px; padding:12px; border:1px solid var(--border); border-radius:10px;">
            <strong>➕ إضافة مهمة للمشروع</strong>
            <div class="form-group" style="margin-top:8px;"><input id="supervisorNewTaskTitle" required placeholder="اسم المهمة الجديدة" /></div>
            <div class="grid-2" style="gap:8px;">
              <select id="supervisorNewTaskStage">
                <option value="التحليل والتخطيط">التحليل والتخطيط</option><option value="التصميم">التصميم</option><option value="التنفيذ" selected>التنفيذ</option><option value="الاختبار">الاختبار</option><option value="التسليم النهائي">التسليم النهائي</option>
              </select>
              <select id="supervisorNewTaskPriority"><option value="high">أولوية عالية</option><option value="medium" selected>أولوية متوسطة</option><option value="low">أولوية منخفضة</option></select>
            </div>
            <button class="btn btn-primary btn-sm" type="submit" style="margin-top:8px;">إضافة المهمة</button>
          </form>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>📝 إضافة ملاحظة وتقييم للطالب</h3>
            <span class="badge badge-info">التقييم الحالي: ${project.grade !== null ? project.grade + "/100" : "غير مرصود"}</span>
          </div>
          <form id="supervisorNoteForm" data-project-id="${project.id}">
            <div class="form-group">
              <label>ملاحظات وتوجيهات المشرف</label>
              <textarea id="supNoteText" rows="3" required placeholder="اكتب توجيهك أو تقييمك للطالب هنا..."></textarea>
            </div>
            <div class="form-group">
              <label>التقييم الرقمي من 100 (اختياري)</label>
              <input id="supNoteRating" type="number" min="0" max="100" value="${project.grade ?? ""}" placeholder="مثلاً: 90" />
            </div>
            <button type="submit" class="btn btn-accent">💾 حفظ الملاحظة والتقييم</button>
          </form>

          <div style="margin-top:16px;">
            <strong style="font-size:0.88rem; color:var(--text-muted);">الملاحظات السابقة (${notes.length}):</strong>
            <div style="margin-top:8px; max-height:150px; overflow-y:auto;">
              ${notes
                .map(
                  (n) => `<div class="alert-item" style="font-size:0.84rem; padding:8px 10px;"><div>${escapeHtml(n.note)}</div><small style="color:var(--text-muted)">${escapeHtml(n.created_at)}</small></div>`
                )
                .join("") || "<p style='color:var(--text-muted); font-size:0.84rem;'>لا توجد ملاحظات سابقة.</p>"}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ---------------- 3. Admin Dashboard ----------------
  async function renderAdminDashboard() {
    const container = document.getElementById("viewAdminDashboard");
    container.innerHTML = `<div class="card">جاري تحميل بيانات النظام...</div>`;
    try {
      const data = await window.GradTrackAPI.getAdminOverview();
      state.adminData = data;
      const { stats, users, projects, logs } = data;
      const pct = stats.total_tasks ? Math.round((stats.completed_tasks / stats.total_tasks) * 100) : 0;
      window.GradTrackShader.setGlobalProgress(pct);

      const studentsList = users.filter((u) => u.role === "student");
      const supervisorsList = users.filter((u) => u.role === "supervisor");

      container.innerHTML = `
        <div class="grid-4">
          <div class="kpi-card">
            <div class="label">إجمالي الحسابات</div>
            <div class="value">${stats.total_users}</div>
            <div class="sub">طلاب: ${stats.students_count} • مشرفون: ${stats.supervisors_count} • أدمن: ${stats.admins_count}</div>
          </div>
          <div class="kpi-card">
            <div class="label">المشاريع المسجلة</div>
            <div class="value" style="color:var(--primary);">${stats.total_projects}</div>
            <div class="sub">نشطة في قاعدة البيانات</div>
          </div>
          <div class="kpi-card">
            <div class="label">المهام المنجزة بالنظام</div>
            <div class="value" style="color:var(--accent);">${stats.completed_tasks} / ${stats.total_tasks}</div>
            <div class="sub">نسبة الإنجاز العامة: ${pct}%</div>
          </div>
          <div class="kpi-card">
            <div class="label">حالة النظام</div>
            <div class="value" style="font-size:1rem; color:var(--accent); margin-top:8px;">● متصل ومستقر</div>
            <div class="sub">${escapeHtml(stats.system_status)}</div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header"><h3>👥 إدارة الحسابات</h3></div>
            <form id="adminAddUserForm" style="margin-bottom:16px; padding:12px; background:rgba(15,23,42,0.7); border-radius:10px; border:1px solid var(--border);">
              <div style="font-weight:700; margin-bottom:8px; font-size:0.9rem;">➕ إضافة حساب جديد</div>
              <div class="grid-2" style="gap:8px; margin-bottom:8px;">
                <input id="newUName" required placeholder="الاسم الكامل" />
                <input id="newUEmail" type="email" required placeholder="البريد الإلكتروني" />
                <input id="newUPass" type="password" required placeholder="كلمة المرور" value="123456" />
                <select id="newURole">
                  <option value="student">طالب (Student)</option>
                  <option value="supervisor">مشرف / دكتور (Supervisor)</option>
                  <option value="admin">أدمن (Admin)</option>
                </select>
              </div>
              <button type="submit" class="btn btn-primary btn-sm">إنشاء الحساب</button>
            </form>

            <div class="table-wrap">
              <table>
                <thead><tr><th>الاسم</th><th>البريد</th><th>الصلاحية</th><th>حذف</th></tr></thead>
                <tbody>
                  ${users
                    .map(
                      (u) => `
                    <tr>
                      <td><strong>${escapeHtml(u.full_name)}</strong></td>
                      <td style="font-size:0.82rem;">${escapeHtml(u.email)}</td>
                      <td><span class="role-badge role-${u.role}">${u.role}</span></td>
                      <td>
                        ${
                          u.id !== state.user.id
                            ? `<button class="btn btn-danger btn-sm del-user-btn" data-uid="${u.id}">حذف</button>`
                            : `<small style="color:var(--text-muted)">حسابك</small>`
                        }
                      </td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3>📁 إدارة المشاريع والمهام</h3></div>
            <form id="adminAddProjectForm" style="margin-bottom:14px; padding:12px; background:rgba(15,23,42,0.7); border-radius:10px; border:1px solid var(--border);">
              <div style="font-weight:700; margin-bottom:8px; font-size:0.9rem;">➕ إنشاء مشروع جديد</div>
              <div class="form-group" style="margin-bottom:8px;"><input id="newPTitle" required placeholder="عنوان المشروع" /></div>
              <div class="grid-2" style="gap:8px; margin-bottom:8px;">
                <select id="newPStudent" required>
                  ${studentsList.map((s) => `<option value="${s.id}">الطالب: ${escapeHtml(s.full_name)}</option>`).join("")}
                </select>
                <select id="newPSupervisor">
                  ${supervisorsList.map((s) => `<option value="${s.id}">المشرف: ${escapeHtml(s.full_name)}</option>`).join("")}
                </select>
              </div>
              <div class="grid-2" style="gap:8px; margin-bottom:8px;">
                <div class="form-group" style="margin:0;"><label style="font-size:0.78rem;">موعد التسليم النهائي</label><input id="newPDeadline" type="date" required /></div>
                <div class="form-group" style="margin:0;"><label style="font-size:0.78rem;">رقم الشعبة</label><input id="newPSection" placeholder="مثال: 1 أو A" /></div>
              </div>
              <button type="submit" class="btn btn-accent btn-sm">إنشاء المشروع</button>
            </form>

            <form id="adminAddTaskForm" style="padding:12px; background:rgba(15,23,42,0.7); border-radius:10px; border:1px solid var(--border);">
              <div style="font-weight:700; margin-bottom:8px; font-size:0.9rem;">➕ إضافة مهمة لمشروع قائم</div>
              <div class="grid-2" style="gap:8px; margin-bottom:8px;">
                <select id="newTProject" required>
                  ${projects.map((p) => `<option value="${p.id}">${escapeHtml(p.student_name)} — ${escapeHtml(p.title.slice(0, 26))}</option>`).join("")}
                </select>
                <input id="newTTitle" required placeholder="عنوان المهمة الجديدة" />
                <select id="newTStage">
                  <option value="التحليل والتخطيط">التحليل والتخطيط</option>
                  <option value="التصميم">التصميم</option>
                  <option value="التنفيذ" selected>التنفيذ</option>
                  <option value="الاختبار">الاختبار</option>
                  <option value="التسليم النهائي">التسليم النهائي</option>
                </select>
                <select id="newTPriority">
                  <option value="high">أولوية عالية</option>
                  <option value="medium" selected>أولوية متوسطة</option>
                  <option value="low">أولوية منخفضة</option>
                </select>
              </div>
              <button type="submit" class="btn btn-primary btn-sm">إضافة المهمة</button>
            </form>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3>📜 سجل مراقبة نشاط النظام (Live Activity Logs)</h3></div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>الوقت</th><th>المستخدم</th><th>الدور</th><th>العملية</th></tr></thead>
              <tbody>
                ${logs
                  .map(
                    (l) => `
                  <tr>
                    <td style="font-size:0.8rem; color:var(--text-muted); direction:ltr; text-align:right;">${escapeHtml(l.created_at)}</td>
                    <td><strong>${escapeHtml(l.user_name)}</strong></td>
                    <td><span class="role-badge role-${l.role}">${l.role}</span></td>
                    <td>${escapeHtml(l.action)}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;

      // Bind Admin forms
      document.getElementById("adminAddUserForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await window.GradTrackAPI.adminCreateUser({
            full_name: document.getElementById("newUName").value,
            email: document.getElementById("newUEmail").value,
            password: document.getElementById("newUPass").value,
            role: document.getElementById("newURole").value,
          });
          showToast("تم إنشاء الحساب الجديد بنجاح");
          renderAdminDashboard();
        } catch (err) {
          showToast("خطأ: " + err.message);
        }
      });

      container.querySelectorAll(".del-user-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!confirm("هل أنت متأكد من حذف هذا الحساب؟")) return;
          try {
            await window.GradTrackAPI.adminDeleteUser(Number(btn.dataset.uid));
            showToast("تم حذف الحساب");
            renderAdminDashboard();
          } catch (err) {
            showToast("خطأ: " + err.message);
          }
        });
      });

      document.getElementById("adminAddProjectForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await window.GradTrackAPI.adminCreateProject({
            title: document.getElementById("newPTitle").value,
            student_id: Number(document.getElementById("newPStudent").value),
            supervisor_id: Number(document.getElementById("newPSupervisor").value),
            deadline: document.getElementById("newPDeadline").value,
            section_number: document.getElementById("newPSection").value,
          });
          showToast("تم إنشاء المشروع بنجاح");
          renderAdminDashboard();
        } catch (err) {
          showToast("خطأ: " + err.message);
        }
      });

      document.getElementById("adminAddTaskForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await window.GradTrackAPI.adminCreateTask({
            project_id: Number(document.getElementById("newTProject").value),
            title: document.getElementById("newTTitle").value,
            stage: document.getElementById("newTStage").value,
            priority: document.getElementById("newTPriority").value,
          });
          showToast("تمت إضافة المهمة بنجاح");
          renderAdminDashboard();
        } catch (err) {
          showToast("خطأ: " + err.message);
        }
      });
    } catch (err) {
      container.innerHTML = `<div class="error-msg">${escapeHtml(err.message)}</div>`;
    }
  }

  // ---------------- 4. AI Agent Dedicated View ----------------
  async function renderAIAgentView() {
    const container = document.getElementById("viewAIAgent");
    container.innerHTML = `<div class="card">جاري تشغيل وكيل الذكاء الاصطناعي وتحليل البيانات...</div>`;
    try {
      if (state.user.role === "student") {
        const data = await window.GradTrackAPI.getStudentDashboard();
        const { project, metrics, ai_agent } = data;
        if (!project) {
          container.innerHTML = `<div class="card">لا يوجد مشروع لتحليله حالياً.</div>`;
          return;
        }
        container.innerHTML = `
          <div class="grid-2">
            <div class="card">
              <div class="card-header">
                <h3>🧠 التحليل التلقائي لحالة المشروع</h3>
                <span class="badge badge-${ai_agent.health_code}">${escapeHtml(ai_agent.health_status)}</span>
              </div>
              <p style="margin-bottom:14px; color:#cbd5e1;">${escapeHtml(ai_agent.supervisor_summary)}</p>
              <div style="display:flex; gap:12px; flex-wrap:wrap; margin-bottom:14px;">
                <span class="badge badge-info">مؤشر الخطورة: ${ai_agent.risk_score}/100</span>
                <span class="badge badge-success">الوتيرة المطلوبة: ${escapeHtml(ai_agent.required_pace)}</span>
                <span class="badge badge-warning">المتبقي: ${metrics.remaining_days} يوم</span>
              </div>
              <h4 style="margin-bottom:8px;">🔔 التنبيهات الذكية</h4>
              ${ai_agent.alerts
                .map(
                  (a) =>
                    `<div class="alert-item ${a.level}"><strong>${escapeHtml(a.title)}</strong><div style="font-size:0.88rem;">${escapeHtml(a.message)}</div></div>`
                )
                .join("")}
            </div>

            <div class="card">
              <div class="card-header">
                <h3>🎯 خطة الخطوة التالية (Next Best Action)</h3>
                <span class="badge badge-info">${escapeHtml(ai_agent.next_step.recommended_window)}</span>
              </div>
              <h4 style="color:var(--primary); margin-bottom:10px;">${escapeHtml(ai_agent.next_step.task_title)}</h4>
              <ol style="padding-right:20px; display:flex; flex-direction:column; gap:10px; font-size:0.92rem;">
                ${ai_agent.next_step.action_plan.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}
              </ol>
            </div>
          </div>
        `;
      } else {
        const data = await window.GradTrackAPI.getSupervisorStudents();
        container.innerHTML = `
          <div class="card" style="margin-bottom:16px;">
            <div class="card-header">
              <h3>🧠 التقرير التنفيذي التلقائي من الوكيل الذكي لجميع الطلاب</h3>
              <span class="badge badge-info">تحديث لحظي من قاعدة البيانات</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:12px;">
              ${data.students
                .map(
                  (s) => `
                <div class="alert-item ${s.ai_agent.health_code === "critical" ? "critical" : s.ai_agent.health_code === "warning" ? "warning" : "success"}">
                  <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                    <strong>${escapeHtml(s.project.student_name)} — ${escapeHtml(s.project.title)}</strong>
                    <span class="badge badge-${s.ai_agent.health_code}">${escapeHtml(s.ai_agent.health_status)} (خطورة ${s.ai_agent.risk_score}/100)</span>
                  </div>
                  <div style="font-size:0.9rem; color:#e2e8f0;">${escapeHtml(s.ai_agent.supervisor_summary)}</div>
                </div>`
                )
                .join("")}
            </div>
          </div>
        `;
      }
    } catch (err) {
      container.innerHTML = `<div class="error-msg">${escapeHtml(err.message)}</div>`;
    }
  }

  // ---------------- 5. Project Browser & Shader Studio ----------------
  async function loadProjectBrowserTree() {
    const treeEl = document.getElementById("fileTreeContainer");
    try {
      const data = await window.GradTrackAPI.getBrowserTree();
      let firstFile = null;
      const renderNodes = (nodes) =>
        nodes
          .map((n) => {
            if (n.type === "folder") {
              return `<div class="tree-folder">📂 ${escapeHtml(n.name)}</div>${renderNodes(n.children || [])}`;
            }
            if (!firstFile) firstFile = n.path;
            return `<div class="tree-file" data-path="${escapeHtml(n.path)}"><span>📄 ${escapeHtml(n.name)}</span><small style="color:var(--text-muted)">${n.size}B</small></div>`;
          })
          .join("");

      treeEl.innerHTML = renderNodes(data.tree);
      treeEl.querySelectorAll(".tree-file").forEach((el) => {
        el.addEventListener("click", () => {
          treeEl.querySelectorAll(".tree-file").forEach((f) => f.classList.remove("active"));
          el.classList.add("active");
          openBrowserFile(el.dataset.path);
        });
      });

      if (firstFile) {
        const firstEl = treeEl.querySelector(`.tree-file[data-path="${CSS.escape(firstFile)}"]`);
        if (firstEl) firstEl.classList.add("active");
        openBrowserFile(firstFile);
      }
    } catch (err) {
      treeEl.innerHTML = `<div class="error-msg">${escapeHtml(err.message)}</div>`;
    }
  }

  async function openBrowserFile(path) {
    try {
      const file = await window.GradTrackAPI.getBrowserFile(path);
      document.getElementById("activeFileName").textContent = file.path;
      document.getElementById("activeFileSize").textContent = `${file.size} بايت`;
      document.getElementById("fileContentViewer").textContent = file.content;
    } catch (err) {
      showToast("تعذر فتح الملف: " + err.message);
    }
  }

  function updateShaderSourceCode(presetKey) {
    const p = window.GradTrackShader.PRESETS[presetKey];
    if (p) {
      document.getElementById("shaderSourceViewer").textContent = p.fragment;
    }
  }

  function bindBrowserAndShaderEvents() {
    document.getElementById("toggleNewFileBtn").addEventListener("click", () => {
      document.getElementById("newFileForm").classList.toggle("hidden");
    });

    document.getElementById("newFileForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const folder = document.getElementById("newFileFolder").value;
      const filename = document.getElementById("newFileName").value.trim();
      const content = document.getElementById("newFileContent").value;
      try {
        const res = await window.GradTrackAPI.createBrowserFile(folder, filename, content);
        showToast("تم إنشاء الملف بنجاح: " + res.path);
        document.getElementById("newFileForm").reset();
        document.getElementById("newFileForm").classList.add("hidden");
        await loadProjectBrowserTree();
        openBrowserFile(res.path);
      } catch (err) {
        showToast("خطأ: " + err.message);
      }
    });

    document.getElementById("shaderPresetSelect").addEventListener("change", (e) => {
      const key = e.target.value;
      if (window.GradTrackShader.studioRunner) {
        window.GradTrackShader.studioRunner.setPreset(key);
      }
      if (window.GradTrackShader.bgRunner) {
        window.GradTrackShader.bgRunner.setPreset(key);
      }
      updateShaderSourceCode(key);
    });

    document.getElementById("shaderSpeedRange").addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      document.getElementById("shaderSpeedVal").textContent = v.toFixed(1);
      if (window.GradTrackShader.studioRunner) window.GradTrackShader.studioRunner.speed = v;
    });

    document.getElementById("shaderIntensityRange").addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      document.getElementById("shaderIntensityVal").textContent = v.toFixed(1);
      if (window.GradTrackShader.studioRunner) window.GradTrackShader.studioRunner.intensity = v;
    });
  }

  // ---------------- 6. Chatbot ----------------
  function initChatWelcome() {
    const msgs = document.getElementById("chatMessages");
    msgs.innerHTML = "";
    appendChatMessage(
      `مرحباً يا ${state.user.full_name}! 👋 أنا شات بوت GradTrack. اسألني عن نسبة إنجازك، الوقت المتبقي، الخطوة التالية، أو ملاحظات المشرف.`,
      "bot"
    );
    renderChatSuggestions([
      "كم أنجزت من المشروع؟",
      "كم باقي من الوقت؟",
      "ما هي الخطوة التالية؟",
      "ما هي ملاحظات المشرف؟",
    ]);
  }

  function openChatDrawer() {
    document.getElementById("chatDrawer").classList.remove("hidden");
    document.getElementById("chatInput").focus();
  }

  function appendChatMessage(text, sender) {
    const msgs = document.getElementById("chatMessages");
    const div = document.createElement("div");
    div.className = `chat-msg ${sender}`;
    div.textContent = text;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function renderChatSuggestions(list) {
    const wrap = document.getElementById("chatSuggestions");
    wrap.innerHTML = (list || [])
      .map((q) => `<button type="button" class="chip-btn">${escapeHtml(q)}</button>`)
      .join("");
    wrap.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => sendChat(btn.textContent));
    });
  }

  async function sendChat(text) {
    const clean = text.trim();
    if (!clean) return;
    appendChatMessage(clean, "user");
    try {
      const res = await window.GradTrackAPI.sendChatbotMessage(clean, state.activeProjectId);
      appendChatMessage(res.reply, "bot");
      if (res.suggestions) renderChatSuggestions(res.suggestions);
    } catch (err) {
      appendChatMessage("تعذر الاتصال بالشات بوت: " + err.message, "bot");
    }
  }

  function bindChatbotEvents() {
    document.getElementById("chatFab").addEventListener("click", () => {
      document.getElementById("chatDrawer").classList.toggle("hidden");
    });
    document.getElementById("closeChatBtn").addEventListener("click", () => {
      document.getElementById("chatDrawer").classList.add("hidden");
    });
    document.getElementById("chatForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = document.getElementById("chatInput");
      const val = inp.value;
      inp.value = "";
      sendChat(val);
    });
  }

  document.addEventListener("DOMContentLoaded", boot);
})();

/**
 * طبقة الاتصال بـ REST API وإدارة رمز الجلسة (Bearer Token)
 */
window.GradTrackAPI = {
  getToken() {
    return localStorage.getItem("gradtrack_token") || "";
  },
  setToken(token) {
    if (token) localStorage.setItem("gradtrack_token", token);
    else localStorage.removeItem("gradtrack_token");
  },

  async request(url, method = "GET", body = null) {
    const headers = { "Content-Type": "application/json" };
    const token = this.getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const opts = { method, headers };
    if (body !== null) opts.body = JSON.stringify(body);

    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP Error ${res.status}`);
    }
    return data;
  },

  login(email, password) {
    return this.request("/api/auth/login", "POST", { email, password });
  },
  logout() {
    return this.request("/api/auth/logout", "POST", {});
  },
  me() {
    return this.request("/api/me");
  },
  getStudentDashboard(studentId = null) {
    const q = studentId ? `?student_id=${studentId}` : "";
    return this.request(`/api/student/dashboard${q}`);
  },
  getSupervisorStudents() {
    return this.request("/api/supervisor/students");
  },
  getAdminOverview() {
    return this.request("/api/admin/overview");
  },
  updateTaskStatus(task_id, status) {
    return this.request("/api/tasks/status", "POST", { task_id, status });
  },
  addSupervisorNote(project_id, note, rating) {
    return this.request("/api/supervisor/notes", "POST", { project_id, note, rating });
  },
  sendChatbotMessage(message, project_id = null) {
    return this.request("/api/chatbot", "POST", { message, project_id });
  },
  getBrowserTree() {
    return this.request("/api/browser/tree");
  },
  getBrowserFile(path) {
    return this.request(`/api/browser/file?path=${encodeURIComponent(path)}`);
  },
  createBrowserFile(folder, filename, content) {
    return this.request("/api/browser/create", "POST", { folder, filename, content });
  },
  adminCreateUser(payload) {
    return this.request("/api/admin/users", "POST", payload);
  },
  adminDeleteUser(user_id) {
    return this.request("/api/admin/users/delete", "POST", { user_id });
  },
  adminCreateProject(payload) {
    return this.request("/api/admin/projects", "POST", payload);
  },
  adminCreateTask(payload) {
    return this.request("/api/admin/tasks", "POST", payload);
  },
};

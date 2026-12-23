// App shell: switches between the student and staff views and wires the components together.
// Each component in components/ owns one part of the page and only talks to the others through here.
import { logout } from "./components/api.js";
import { initTicketForm } from "./components/ticket-form.js";
import { saveMyTicket, hasMyTicket, refreshQueueStatus } from "./components/queue-status.js";
import { initQueueTable, refreshQueueTable } from "./components/queue-table.js";
import { refreshHistory } from "./components/history-table.js";
import { refreshAnalytics } from "./components/analytics-panel.js";
import { initLoginModal, openLoginModal } from "./components/login-modal.js";

const STAFF_KEY = "staff_logged_in";
const $ = (id) => document.getElementById(id);

// Tab name -> what to refresh when it opens
const TABS = {
    "queue-form-sec": () => {},
    "status-sec": refreshQueueStatus,
    "dashboard-sec": () => { refreshQueueTable(); refreshAnalytics(); },
    "history-sec": refreshHistory
};

function showTab(tabId) {
    const group = $(tabId).parentElement; // student or staff view
    group.querySelectorAll(":scope > [id$='-sec']").forEach(sec => { sec.style.display = sec.id === tabId ? "block" : "none"; });
    document.querySelectorAll(`[data-tab]`).forEach(btn => {
        if ($(btn.dataset.tab).parentElement === group) btn.classList.toggle("active-btn", btn.dataset.tab === tabId);
    });
    TABS[tabId]();
}

function showView(view) {
    const staff = view === "staff";
    $("view-student").style.display = staff ? "none" : "block";
    $("view-staff").style.display = staff ? "block" : "none";
    $("student-nav").style.display = staff ? "none" : "flex";
    $("staff-nav").style.display = staff ? "flex" : "none";
    document.querySelector(".container").style.maxWidth = staff ? "1100px" : "680px";
    if (staff) showTab("dashboard-sec");
}

function endStaffSession() {
    localStorage.removeItem(STAFF_KEY);
    showView("student");
}

document.addEventListener("DOMContentLoaded", () => {
    initTicketForm({
        onTicket: (queueNumber) => { saveMyTicket(queueNumber); showTab("status-sec"); }
    });
    initQueueTable({
        onChange: refreshAnalytics,
        onUnauthorized: () => { endStaffSession(); openLoginModal(); }
    });
    initLoginModal({
        onLogin: () => { localStorage.setItem(STAFF_KEY, "true"); showView("staff"); }
    });

    document.querySelectorAll("[data-tab]").forEach(btn => btn.addEventListener("click", () => showTab(btn.dataset.tab)));
    $("logo").addEventListener("click", () => showView("student"));
    $("btn-staff-login").addEventListener("click", openLoginModal);
    $("btn-logout").addEventListener("click", () => { logout().catch(() => {}); endStaffSession(); });

    showView(localStorage.getItem(STAFF_KEY) === "true" ? "staff" : "student");
    if (hasMyTicket()) refreshQueueStatus();
});

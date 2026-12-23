// History Table component (staff): today's finished tickets.
import { getQueues } from "./api.js";
import { escapeHtml } from "./utils.js";

const FINISHED = ["Completed", "Skipped", "Cancelled"];

export async function refreshHistory() {
    const tbody = document.getElementById("history-queue-tbody");
    try {
        const data = await getQueues();
        if (!data.success) return;

        const history = data.data.filter(q => FINISHED.includes(q.status));
        if (history.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align: center;">No queue history found.</td></tr>`;
            return;
        }
        tbody.innerHTML = history.map(q => `
            <tr>
                <td data-label="Queue #"><strong>${escapeHtml(q.queue_number)}</strong></td>
                <td data-label="Student Name">${escapeHtml(q.student_name)}</td>
                <td data-label="ID No.">${escapeHtml(q.student_id_no)}</td>
                <td data-label="Service">${escapeHtml(q.service_name)}</td>
                <td data-label="Final Status"><strong style="color: ${q.status === "Completed" ? "#16a34a" : "#dc2626"}">${escapeHtml(q.status)}</strong></td>
            </tr>
        `).join("");
    } catch (err) {
        console.error("Failed to load history.");
    }
}

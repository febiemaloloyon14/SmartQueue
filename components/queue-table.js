// Queue Table component (staff): live list of active tickets with Call / Serve / Done / Skip.
// onChange() runs after a status update; onUnauthorized() runs when the staff session has expired.
import { getQueues, updateStatus, deleteTicket } from "./api.js";
import { escapeHtml } from "./utils.js";

const ACTIVE = ["Waiting", "Called", "Serving"];

export function initQueueTable({ onChange, onUnauthorized }) {
    const tbody = document.getElementById("admin-queue-tbody");

    // One listener for all buttons, including rows added later
    tbody.addEventListener("click", async (e) => {
        const btn = e.target.closest("button[data-status]");
        if (!btn) return;
        const row = btn.closest("tr");
        const status = btn.dataset.status;

        try {
            if (status === "Delete" && !confirm("Delete " + row.dataset.number + " and erase student details?")) return;
            const data = status === "Delete" ? await deleteTicket(Number(row.dataset.id)) : await updateStatus(Number(row.dataset.id), status);
            if (data.success) {
                if (status === "Called") speakQueueNumber(row.dataset.number, row.dataset.service);
                refreshQueueTable();
                onChange();
            } else if (data.unauthorized) {
                onUnauthorized();
            } else {
                alert("Error updating status");
            }
        } catch (err) {
            alert("Failed to update status.");
        }
    });
}

export async function refreshQueueTable() {
    const tbody = document.getElementById("admin-queue-tbody");
    try {
        const data = await getQueues();
        if (!data.success) return;

        const active = data.data.filter(q => ACTIVE.includes(q.status));
        if (active.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align: center;">No active queues.</td></tr>`;
            return;
        }
        tbody.innerHTML = active.map(q => `
            <tr data-id="${q.id}" data-number="${escapeHtml(q.queue_number)}" data-service="${escapeHtml(q.service_name)}">
                <td data-label="Queue #"><strong>${escapeHtml(q.queue_number)}</strong></td>
                <td data-label="Student Name">${escapeHtml(q.student_name)}</td>
                <td data-label="ID No.">${escapeHtml(q.student_id_no)}</td>
                <td data-label="Service">${escapeHtml(q.service_name)}</td>
                <td data-label="Status"><strong style="color: var(--primary-blue);">${escapeHtml(q.status)}</strong></td>
                <td class="action-btns" data-label="Actions">
                    <button class="btn-call" data-status="Called">Call</button>
                    <button class="btn-serve" data-status="Serving">Serve</button>
                    <button class="btn-done" data-status="Completed">Done</button>
                    <button class="btn-skip" data-status="Skipped">Skip</button>
                    <button class="btn-skip" data-status="Delete">Delete</button>
                </td>
            </tr>
        `).join("");
    } catch (err) {
        console.error("Failed to load queues.");
    }
}

// Voice announcement through the browser's built-in speech synthesis
function speakQueueNumber(queueNumber, serviceName) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(`Now serving queue number ${queueNumber} for ${serviceName}. Please proceed to the window.`);
    speech.rate = 0.9;
    window.speechSynthesis.speak(speech);
}

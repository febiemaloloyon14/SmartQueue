// Ticket Form component: student fills in details and gets a queue number.
// Calls onTicket(queueNumber) when a ticket is created.
import { getServices, joinQueue } from "./api.js";
import { escapeHtml } from "./utils.js";

export function initTicketForm({ onTicket }) {
    const form = document.getElementById("queue-form");
    loadServices();

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
            const data = await joinQueue({
                student_name: document.getElementById("student_name").value,
                student_id_no: document.getElementById("student_id_no").value,
                service_id: document.getElementById("service_id").value
            });
            if (data.success) {
                alert("Success! Your Queue Ticket Number is: " + data.queue_number);
                form.reset();
                onTicket(data.queue_number);
            } else {
                alert("Error: " + data.message);
            }
        } catch (err) {
            alert("Failed to submit queue request.");
        }
    });
}

async function loadServices() {
    const select = document.getElementById("service_id");
    try {
        const data = await getServices();
        if (data.success) {
            select.innerHTML = '<option value="">-- Select Service --</option>' + data.data
                .map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.service_name)}</option>`)
                .join("");
        }
    } catch (err) {
        console.error("Could not load services.");
    }
}

// Queue Status component: shows the student's own ticket, who is being served, and their position.
import { getQueues } from "./api.js";

const STORAGE_KEY = "my_queue_number";

export function saveMyTicket(queueNumber) {
    localStorage.setItem(STORAGE_KEY, queueNumber);
}

export function hasMyTicket() {
    return Boolean(localStorage.getItem(STORAGE_KEY));
}

export async function refreshQueueStatus() {
    const myQ = localStorage.getItem(STORAGE_KEY);
    if (!myQ) return;

    try {
        const data = await getQueues();
        if (!data.success) return;

        const queues = data.data;
        const mine = queues.find(q => q.queue_number === myQ);
        const serving = queues.find(q => q.status === "Serving");

        document.getElementById("lbl-my-queue").innerText = myQ;
        document.getElementById("lbl-current-serving").innerText = serving ? serving.queue_number : "None";

        if (!mine) { document.getElementById("lbl-my-status").innerText = "No longer active"; document.getElementById("lbl-my-position").innerText = "---"; }
        if (mine) {
            document.getElementById("lbl-my-status").innerText = mine.status;
            const waitingBefore = queues.filter(q => q.service_id === mine.service_id && q.status === "Waiting" && q.id < mine.id).length;
            document.getElementById("lbl-my-position").innerText = mine.status === "Waiting" ? waitingBefore + 1 : "---";
        }
    } catch (err) {
        console.error("Polling error");
    }
}

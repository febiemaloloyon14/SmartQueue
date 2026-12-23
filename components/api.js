// API component: the only place that talks to the backend (api.php).
// Other components call these functions instead of using fetch() directly.

async function request(action, body) {
    const options = body === undefined ? {} : {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    };
    const res = await fetch(`api.php?action=${action}`, options);
    return res.json();
}

export const getServices = () => request("get_services");
export const joinQueue = (ticket) => queue("", "POST", ticket);
export const getQueues = () => queue("", "GET");
export const updateStatus = (queue_id, status) => queue("/"+queue_id, "PATCH", {status});
export const login = (email, password) => request("login", { email, password });
export const logout = () => request("logout");
export const getAnalytics = () => request("get_analytics");
export const getWeather = () => request("get_weather");

async function queue(path, method, body) {
    const res = await fetch("api.php/queues"+path, {method, headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)});
    return res.json();
}
export const deleteTicket = id => queue("/"+id, "DELETE");

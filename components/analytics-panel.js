// Analytics Panel component (staff): combines our queue data with Open-Meteo weather data.
// Uses Chart.js (loaded globally from index.html) for the charts.
import { getAnalytics, getWeather } from "./api.js";
import { formatHour } from "./utils.js";
import { renderWeatherPanel, OFFICE_START, OFFICE_END } from "./weather-panel.js";

let trafficChart = null;
let serviceChart = null;

export async function refreshAnalytics() {
    // Weather failing must not break the queue charts, so fetch both independently
    const [analyticsRes, weatherRes] = await Promise.allSettled([getAnalytics(), getWeather()]);
    const analytics = analyticsRes.status === "fulfilled" && analyticsRes.value.success ? analyticsRes.value : null;
    const weather = weatherRes.status === "fulfilled" && weatherRes.value.success ? weatherRes.value.data : null;

    renderWeatherPanel(document.getElementById("weather-panel"), weather);
    if (!analytics) return;

    renderTrafficChart(analytics.hourly_traffic, weather);
    renderServiceChart(analytics.service_distribution);
}

// Students joined per hour (bars) against rain chance and temperature (lines)
function renderTrafficChart(hourlyTraffic, weather) {
    const counts = Object.fromEntries(hourlyTraffic.map(r => [Number(r.hour_slot), Number(r.total)]));
    const dataHours = Object.keys(counts).map(Number);
    const start = Math.min(OFFICE_START, ...dataHours);
    const end = Math.max(OFFICE_END, ...dataHours);
    const hours = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    const weatherAt = Object.fromEntries((weather?.hourly ?? []).map(h => [h.hour, h]));

    const datasets = [{
        type: "bar",
        label: "Students joined",
        data: hours.map(h => counts[h] ?? 0),
        backgroundColor: "rgba(30, 58, 138, 0.75)",
        borderRadius: 4,
        yAxisID: "y",
        order: 2
    }];
    if (weather) {
        datasets.push({
            type: "line",
            label: "Rain chance (%)",
            data: hours.map(h => weatherAt[h]?.rain_chance ?? null),
            borderColor: "#0ea5e9",
            backgroundColor: "#0ea5e9",
            tension: 0.35,
            yAxisID: "y1",
            order: 1
        }, {
            type: "line",
            label: "Temperature (°C)",
            data: hours.map(h => weatherAt[h]?.temperature ?? null),
            borderColor: "#f59e0b",
            backgroundColor: "#f59e0b",
            borderDash: [6, 4],
            tension: 0.35,
            yAxisID: "y1",
            order: 1
        });
    }

    if (trafficChart) trafficChart.destroy();
    trafficChart = new Chart(document.getElementById("trafficChart"), {
        data: { labels: hours.map(formatHour), datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            plugins: { title: { display: true, text: weather ? "Hourly Traffic vs Weather" : "Hourly Student Traffic" } },
            scales: {
                y: { beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: "Students" } },
                y1: {
                    display: Boolean(weather),
                    position: "right",
                    min: 0,
                    max: 100,
                    grid: { drawOnChartArea: false },
                    title: { display: true, text: "% / °C" }
                }
            }
        }
    });
}

function renderServiceChart(serviceDistribution) {
    if (serviceChart) serviceChart.destroy();
    serviceChart = new Chart(document.getElementById("serviceChart"), {
        type: "doughnut",
        data: {
            labels: serviceDistribution.length > 0 ? serviceDistribution.map(s => s.service_name) : ["No Data"],
            datasets: [{
                data: serviceDistribution.length > 0 ? serviceDistribution.map(s => s.total) : [0],
                backgroundColor: ["#1e3a8a", "#dc2626", "#f59e0b", "#16a34a", "#8b5cf6", "#ec4899", "#14b8a6"]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { title: { display: true, text: "Tickets per Service" } }
        }
    });
}

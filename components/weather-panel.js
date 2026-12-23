// Weather Panel component: current conditions and the next few hours from Open-Meteo.
import { escapeHtml, formatHour } from "./utils.js";

export const OFFICE_START = 7;  // 7 AM
export const OFFICE_END = 18;   // 6 PM

// WMO weather codes used by Open-Meteo: https://open-meteo.com/en/docs
function describe(code) {
    if (code === 0) return ["☀️", "Clear sky"];
    if (code === 1) return ["🌤️", "Mainly clear"];
    if (code === 2) return ["⛅", "Partly cloudy"];
    if (code === 3) return ["☁️", "Overcast"];
    if (code === 45 || code === 48) return ["🌫️", "Fog"];
    if (code >= 51 && code <= 57) return ["🌦️", "Drizzle"];
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return ["🌧️", "Rain"];
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ["❄️", "Snow"];
    if (code >= 95) return ["⛈️", "Thunderstorm"];
    return ["🌡️", "Unknown"];
}

export function renderWeatherPanel(container, weather) {
    if (!weather) {
        container.innerHTML = `<p class="weather-unavailable">Weather data is unavailable right now. Queue charts still work.</p>`;
        return;
    }

    const [icon, label] = describe(weather.current.weather_code);
    const nowHour = new Date().getHours();
    const upcoming = weather.hourly.filter(h => h.hour > nowHour).slice(0, 6);
    const officeHours = weather.hourly.filter(h => h.hour >= OFFICE_START && h.hour <= OFFICE_END);
    const wettest = officeHours.reduce((a, b) => (b.rain_chance > a.rain_chance ? b : a), officeHours[0]);
    const updated = new Date(weather.fetched_at * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

    container.innerHTML = `
        <div class="weather-now">
            <span class="weather-icon" aria-hidden="true">${icon}</span>
            <div>
                <div class="weather-temp">${Math.round(weather.current.temperature)}°C</div>
                <div class="weather-label">${label} · ${escapeHtml(weather.location)}</div>
                <div class="weather-meta">Updated ${updated}${weather.stale ? " (offline copy)" : ""}</div>
            </div>
        </div>
        <div class="weather-hours">
            ${upcoming.map(h => `
                <div class="weather-hour">
                    <div>${formatHour(h.hour)}</div>
                    <div aria-label="${describe(h.weather_code)[1]}">${describe(h.weather_code)[0]}</div>
                    <div><strong>${Math.round(h.temperature)}°</strong></div>
                    <div class="weather-rain">💧${h.rain_chance}%</div>
                </div>
            `).join("") || `<div class="weather-meta">No more forecast hours today.</div>`}
        </div>
        <p class="weather-insight">
            <span>${wettest ? `Highest rain chance during office hours: <strong>${wettest.rain_chance}% at ${formatHour(wettest.hour)}</strong>` : ""}</span>
            <span class="weather-credit">Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a></span>
        </p>
    `;
}

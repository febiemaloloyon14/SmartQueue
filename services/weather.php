<?php
// Weather component: today's hourly forecast from Open-Meteo (https://open-meteo.com),
// a free, open-source weather API that needs no API key.
// Cached in data/ so a page refresh doesn't call the API every time.

// Campus location: change these to your school's coordinates.
const WEATHER_LOCATION = 'Cebu City';
const WEATHER_LAT = 10.3157;
const WEATHER_LON = 123.8854;
const WEATHER_TIMEZONE = 'Asia/Manila';
const WEATHER_CACHE_SECONDS = 1800; // 30 minutes

function getTodayWeather(): array {
    $cacheFile = __DIR__ . '/../data/weather_cache.json';
    $today = (new DateTime('now', new DateTimeZone(WEATHER_TIMEZONE)))->format('Y-m-d');

    $cached = is_file($cacheFile) ? json_decode(file_get_contents($cacheFile), true) : null;
    if (($cached['date'] ?? '') !== $today) {
        $cached = null; // never show yesterday's forecast as today's
    }
    if ($cached && time() - $cached['fetched_at'] < WEATHER_CACHE_SECONDS) {
        return $cached;
    }

    $url = 'https://api.open-meteo.com/v1/forecast?' . http_build_query([
        'latitude' => WEATHER_LAT,
        'longitude' => WEATHER_LON,
        'current' => 'temperature_2m,weather_code',
        'hourly' => 'temperature_2m,precipitation_probability,precipitation,weather_code',
        'timezone' => WEATHER_TIMEZONE,
        'forecast_days' => 1,
    ]);
    $context = stream_context_create(['http' => ['timeout' => 5, 'user_agent' => 'SmartQueue/1.0']]);
    $raw = @file_get_contents($url, false, $context);
    $data = $raw ? json_decode($raw, true) : null;

    if (!isset($data['hourly']['time'], $data['current'])) {
        if ($cached) {
            return $cached + ['stale' => true]; // API down: serve today's last good copy
        }
        throw new RuntimeException('Weather service is unavailable right now.');
    }

    // Reshape Open-Meteo's parallel arrays into one row per hour
    $h = $data['hourly'];
    $hourly = [];
    foreach ($h['time'] as $i => $time) {
        $hourly[] = [
            'hour' => (int)substr($time, 11, 2),
            'temperature' => $h['temperature_2m'][$i],
            'rain_chance' => $h['precipitation_probability'][$i],
            'rain_mm' => $h['precipitation'][$i],
            'weather_code' => $h['weather_code'][$i],
        ];
    }

    $result = [
        'date' => $today,
        'fetched_at' => time(),
        'location' => WEATHER_LOCATION,
        'current' => [
            'temperature' => $data['current']['temperature_2m'],
            'weather_code' => $data['current']['weather_code'],
        ],
        'hourly' => $hourly,
    ];
    file_put_contents($cacheFile, json_encode($result), LOCK_EX);
    return $result;
}

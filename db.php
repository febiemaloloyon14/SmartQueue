<?php
// SQLite: the whole database is one file, created with its tables on first request.
$dbDir = __DIR__ . '/data';
if (!is_dir($dbDir)) {
    mkdir($dbDir, 0775, true);
}

try {
    $conn = new PDO('sqlite:' . $dbDir . '/smartqueue.db');
    $conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $conn->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $conn->exec("PRAGMA busy_timeout = 5000");
    $conn->exec("PRAGMA foreign_keys = ON");

    $conn->exec("CREATE TABLE IF NOT EXISTS services (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        service_name TEXT NOT NULL,
        prefix TEXT NOT NULL UNIQUE
    )");

    $conn->exec("CREATE TABLE IF NOT EXISTS queues (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        queue_number TEXT NOT NULL,
        student_name TEXT NOT NULL,
        student_id_no TEXT NOT NULL,
        service_id INTEGER NOT NULL REFERENCES services(id),
        status TEXT NOT NULL DEFAULT 'Waiting',
        joined_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    )");

    $conn->exec("CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fullname TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'staff'
    )");

    // Starter services; edit names/prefixes here or directly in the database.
    if ((int)$conn->query("SELECT COUNT(*) FROM services")->fetchColumn() === 0) {
        $conn->exec("INSERT INTO services (service_name, prefix) VALUES
            ('Registrar', 'REG'),
            ('Cashier', 'CSH'),
            ('Admissions', 'ADM'),
            ('Guidance Office', 'GDN')");
    }
} catch (PDOException $e) {
    header('Content-Type: application/json');
    echo json_encode(["success" => false, "message" => "Database connection failed: " . $e->getMessage()]);
    exit();
}

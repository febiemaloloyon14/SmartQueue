<?php
// Test data loader. Run from terminal only: php seed.php
// Adds today's sample tickets (spread over the day) and a test staff account.
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Run from the command line: php seed.php\n");
}

require __DIR__ . '/db.php';

$today = $conn->query("SELECT DATE('now', 'localtime')")->fetchColumn(); // same clock the API queries use
$existing = $conn->prepare("SELECT COUNT(*) FROM queues WHERE DATE(joined_at) = ?");
$existing->execute([$today]);
if ((int)$existing->fetchColumn() > 0) {
    exit("Today already has tickets; skipping (delete data/smartqueue.db to start fresh).\n");
}

// [name, student ID, service prefix, hour:minute joined, status]
$tickets = [
    ['Juan Dela Cruz',      '123-10001', 'REG', '08:05', 'Completed'],
    ['Maria Santos',        '123-10002', 'REG', '08:20', 'Completed'],
    ['Jose Rizal Reyes',    '123-10003', 'CSH', '08:45', 'Completed'],
    ['Ana Mae Villanueva',  '123-10004', 'ADM', '09:10', 'Skipped'],
    ['Mark Anthony Bautista','123-10005', 'REG', '09:30', 'Completed'],
    ['Kristine Joy Garcia', '123-10006', 'CSH', '09:50', 'Completed'],
    ['Paolo Mendoza',       '123-10007', 'GDN', '10:15', 'Cancelled'],
    ['Angelica Ramos',      '123-10008', 'REG', '10:40', 'Serving'],
    ['Carlo Fernandez',     '123-10009', 'CSH', '11:00', 'Called'],
    ['Bea Torres',          '123-10010', 'REG', '11:20', 'Waiting'],
    ['Miguel Aquino',       '123-10011', 'ADM', '11:35', 'Waiting'],
    ['Patricia Lim',        '123-10012', 'CSH', '11:50', 'Waiting'],
    ['Rafael Navarro',      '123-10013', 'REG', '12:10', 'Waiting'],
    ['Sofia Castillo',      '123-10014', 'GDN', '12:25', 'Waiting'],
];

$serviceIds = $conn->query("SELECT prefix, id FROM services")->fetchAll(PDO::FETCH_KEY_PAIR);
$insert = $conn->prepare("INSERT INTO queues (queue_number, student_name, student_id_no, service_id, status, joined_at) VALUES (?, ?, ?, ?, ?, ?)");
$seq = [];

$conn->beginTransaction();
foreach ($tickets as [$name, $idNo, $prefix, $time, $status]) {
    $seq[$prefix] = ($seq[$prefix] ?? 0) + 1;
    $number = $prefix . '-' . str_pad($seq[$prefix], 3, '0', STR_PAD_LEFT);
    $insert->execute([$number, $name, $idNo, $serviceIds[$prefix], $status, "$today $time:00"]);
}

$conn->prepare("INSERT OR IGNORE INTO users (fullname, email, password, role) VALUES (?, ?, ?, 'staff')")
     ->execute(['Test Staff', 'test.staff@smartqueue.com', password_hash('test1234', PASSWORD_DEFAULT)]);
$conn->commit();

echo "Seeded " . count($tickets) . " tickets for $today and staff login test.staff@smartqueue.com / test1234\n";

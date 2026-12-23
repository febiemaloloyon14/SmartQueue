<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE');
header('Access-Control-Allow-Headers: Content-Type');

session_start();
require_once 'db.php';

$action = $_GET['action'] ?? '';

function requireStaff() {
    if (($_SESSION['user']['role'] ?? '') !== 'staff') {
        http_response_code(401);
        echo json_encode(["success" => false, "unauthorized" => true, "message" => "Please log in as staff."]);
        exit();
    }
}

// Queue collection and individual ticket resources
if (preg_match('~^/queues(?:/([1-9][0-9]*))?$~D', $_SERVER['PATH_INFO'] ?? '', $match)) {
    $method = $_SERVER['REQUEST_METHOD'];
    $id = (int)($match[1] ?? 0);
    if ($id && $method === 'DELETE') {
        requireStaff();
        // Keep the sequence reserved so today's next ticket cannot reuse a number.
        $stmt = $conn->prepare("UPDATE queues SET status='Deleted', student_name='', student_id_no='' WHERE id=? AND status IN ('Waiting','Called','Serving')");
        $stmt->execute([$id]);
        if (!$stmt->rowCount()) {
            http_response_code(404);
            exit(json_encode(['success'=>false,'message'=>'Active ticket not found']));
        }
        exit(json_encode(['success'=>true,'deleted_id'=>$id]));
    }
    if ($id && $method === 'PATCH') $action='update_status';
    elseif (!$id && $method === 'POST') $action='join_queue';
    elseif (!$id && $method === 'GET') $action='get_queues';
    else { http_response_code(405); exit(json_encode(['success'=>false])); }
}

// 1. GET ALL SCHOOL SERVICES
if ($action === 'get_services') {
    $services = $conn->query("SELECT * FROM services ORDER BY id ASC")->fetchAll();
    echo json_encode(["success" => true, "data" => $services]);
    exit();
}

// 2. JOIN QUEUE (Direct Guest Student Queue Generation)
if ($action === 'join_queue') {
    $input = json_decode(file_get_contents('php://input'), true);
    $student_name = trim($input['student_name'] ?? '');
    $student_id_no = trim($input['student_id_no'] ?? '');
    $service_id = intval($input['service_id'] ?? 0);

    if (empty($student_name) || empty($student_id_no) || $service_id <= 0) {
        echo json_encode(["success" => false, "message" => "Please fill up all required fields."]);
        exit();
    }

    // Get Service Prefix
    $stmtService = $conn->prepare("SELECT prefix FROM services WHERE id = ?");
    $stmtService->execute([$service_id]);
    $prefix = $stmtService->fetchColumn();

    if ($prefix === false) {
        echo json_encode(["success" => false, "message" => "Invalid service selected."]);
        exit();
    }

    try {
        // IMMEDIATE lock so two students joining at once can't get the same ticket number
        $conn->exec("BEGIN IMMEDIATE");

        // Generate Ticket Number (e.g., REG-001)
        $stmtCount = $conn->prepare("SELECT COUNT(*) FROM queues WHERE service_id = ? AND DATE(joined_at) = DATE('now', 'localtime')");
        $stmtCount->execute([$service_id]);
        $nextSeq = (int)$stmtCount->fetchColumn() + 1;

        $queue_number = $prefix . '-' . str_pad($nextSeq, 3, '0', STR_PAD_LEFT);

        // Insert Queue Ticket
        $stmtInsert = $conn->prepare("INSERT INTO queues (queue_number, student_name, student_id_no, service_id, status) VALUES (?, ?, ?, ?, 'Waiting')");
        $stmtInsert->execute([$queue_number, $student_name, $student_id_no, $service_id]);
        $conn->exec("COMMIT");

        echo json_encode([
            "success" => true,
            "message" => "Queue ticket generated successfully.",
            "queue_number" => $queue_number
        ]);
    } catch (PDOException $e) {
        if ($conn->inTransaction()) $conn->exec("ROLLBACK");
        echo json_encode(["success" => false, "message" => "Failed to generate queue ticket."]);
    }
    exit();
}

// 3. GET ACTIVE QUEUES AND HISTORY
if ($action === 'get_queues') {
    $sql = "SELECT q.id, q.queue_number, q.student_name, q.student_id_no, q.service_id, q.status, q.joined_at, s.service_name
            FROM queues q
            JOIN services s ON q.service_id = s.id
            WHERE q.status <> 'Deleted' AND DATE(q.joined_at) = DATE('now', 'localtime')
            ORDER BY q.id ASC";

    $queues = $conn->query($sql)->fetchAll();
    echo json_encode(["success" => true, "data" => $queues]);
    exit();
}

// 4. UPDATE QUEUE STATUS (Staff Action: Call, Serve, Done, Skip)
if ($action === 'update_status') {
    requireStaff();

    $input = json_decode(file_get_contents('php://input'), true);
    $queue_id = $id ?? intval($input['queue_id'] ?? 0);
    $status = trim($input['status'] ?? '');

    $validStatuses = ['Waiting', 'Called', 'Serving', 'Completed', 'Skipped', 'Cancelled'];

    if ($queue_id <= 0 || !in_array($status, $validStatuses)) {
        echo json_encode(["success" => false, "message" => "Invalid parameters."]);
        exit();
    }

    try {
        $stmt = $conn->prepare("UPDATE queues SET status = ? WHERE id = ? AND status <> 'Deleted'");
        $stmt->execute([$status, $queue_id]);
        if (!$stmt->rowCount()) { http_response_code(404); exit(json_encode(["success"=>false])); }
        echo json_encode(["success" => true, "message" => "Status updated successfully."]);
    } catch (PDOException $e) {
        echo json_encode(["success" => false, "message" => "Database update failed."]);
    }
    exit();
}

// 5. STAFF LOGIN
if ($action === 'login') {
    $input = json_decode(file_get_contents('php://input'), true);
    $email = trim($input['email'] ?? '');
    $password = trim($input['password'] ?? '');

    if (empty($email) || empty($password)) {
        echo json_encode(["success" => false, "message" => "Email and password are required."]);
        exit();
    }

    $user = null;

    // Default Hardcoded Staff Bypass para sa dali nga testing
    if ($email === 'staff@smartqueue.com' && $password === 'staff000') {
        $user = ["fullname" => "MCC Admin Staff", "email" => $email, "role" => "staff"];
    } else {
        $stmt = $conn->prepare("SELECT id, fullname, email, password, role FROM users WHERE email = ?");
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        if ($row && password_verify($password, $row['password'])) {
            unset($row['password']);
            $user = $row;
        }
    }

    if ($user) {
        session_regenerate_id(true);
        $_SESSION['user'] = $user;
        echo json_encode(["success" => true, "message" => "Login successful.", "user" => $user]);
        exit();
    }

    echo json_encode(["success" => false, "message" => "Invalid email or password."]);
    exit();
}

// 5b. STAFF LOGOUT
if ($action === 'logout') {
    $_SESSION = [];
    session_destroy();
    echo json_encode(["success" => true]);
    exit();
}

// 6. GET REAL-TIME ANALYTICS DATA FOR CHARTS
if ($action === 'get_analytics') {
    // Service Traffic Breakdown
    $serviceSql = "SELECT s.service_name, COUNT(q.id) as total
                   FROM services s
                   LEFT JOIN queues q ON s.id = q.service_id AND q.status <> 'Deleted' AND DATE(q.joined_at) = DATE('now', 'localtime')
                   GROUP BY s.id";
    $serviceData = $conn->query($serviceSql)->fetchAll();

    // Hourly Traffic Distribution
    $hourlySql = "SELECT CAST(strftime('%H', joined_at) AS INTEGER) as hour_slot, COUNT(id) as total
                  FROM queues
                  WHERE status <> 'Deleted' AND DATE(joined_at) = DATE('now', 'localtime')
                  GROUP BY hour_slot
                  ORDER BY hour_slot ASC";
    $hourlyData = $conn->query($hourlySql)->fetchAll();

    echo json_encode([
        "success" => true,
        "service_distribution" => $serviceData,
        "hourly_traffic" => $hourlyData
    ]);
    exit();
}

// 7. TODAY'S WEATHER (external component: Open-Meteo)
if ($action === 'get_weather') {
    require_once 'services/weather.php';
    try {
        echo json_encode(["success" => true, "data" => getTodayWeather()]);
    } catch (RuntimeException $e) {
        echo json_encode(["success" => false, "message" => $e->getMessage()]);
    }
    exit();
}

echo json_encode(["success" => false, "message" => "Invalid API action."]);

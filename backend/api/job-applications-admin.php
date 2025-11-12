<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

require_once __DIR__ . '/../config/database.php';

// Verify admin authentication using session
session_start();
if (!isset($_SESSION['admin_id'])) {
    http_response_code(401);
    echo json_encode(["success" => false, "error" => "Unauthorized. Please login."]);
    exit();
}

$database = new Database();
$conn = $database->getConnection();

$method = $_SERVER['REQUEST_METHOD'];
$requestUri = $_SERVER['REQUEST_URI'];

// Parse application ID from URL if present
$applicationId = null;
if (preg_match('/\/job-applications-admin\.php\/(\d+)/', $requestUri, $matches)) {
    $applicationId = intval($matches[1]);
}

try {
    switch ($method) {
        case 'GET':
            // Fetch all job applications or a specific one
            if ($applicationId) {
                // Get single application
                $stmt = $conn->prepare("
                    SELECT * FROM job_applications 
                    WHERE id = ?
                    ORDER BY created_at DESC
                ");
                $stmt->execute([$applicationId]);
                $application = $stmt->fetch(PDO::FETCH_ASSOC);
                
                if (!$application) {
                    http_response_code(404);
                    echo json_encode(["success" => false, "error" => "Application not found"]);
                    exit();
                }
                
                echo json_encode([
                    "success" => true,
                    "data" => $application
                ]);
            } else {
                // Get all applications with optional filters
                $status = isset($_GET['status']) ? $_GET['status'] : null;
                $limit = isset($_GET['limit']) ? intval($_GET['limit']) : 100;
                $offset = isset($_GET['offset']) ? intval($_GET['offset']) : 0;
                
                // Sanitize limit and offset (they're already integers)
                $limit = max(1, min(1000, $limit)); // Between 1 and 1000
                $offset = max(0, $offset);
                
                $query = "SELECT * FROM job_applications WHERE 1=1";
                $params = [];
                
                if ($status) {
                    $query .= " AND status = ?";
                    $params[] = $status;
                }
                
                // For MySQL, LIMIT and OFFSET must be literal integers, not bound parameters
                $query .= " ORDER BY created_at DESC LIMIT " . $limit . " OFFSET " . $offset;
                
                $stmt = $conn->prepare($query);
                $stmt->execute($params);
                $applications = $stmt->fetchAll(PDO::FETCH_ASSOC);
                
                // Get total count
                $countQuery = "SELECT COUNT(*) as total FROM job_applications WHERE 1=1";
                $countParams = [];
                if ($status) {
                    $countQuery .= " AND status = ?";
                    $countParams[] = $status;
                }
                $countStmt = $conn->prepare($countQuery);
                $countStmt->execute($countParams);
                $total = $countStmt->fetch(PDO::FETCH_ASSOC)['total'];
                
                echo json_encode([
                    "success" => true,
                    "data" => $applications,
                    "total" => intval($total),
                    "limit" => $limit,
                    "offset" => $offset
                ]);
            }
            break;
            
        case 'PUT':
            // Update application status or other fields
            if (!$applicationId) {
                http_response_code(400);
                echo json_encode(["success" => false, "error" => "Application ID required"]);
                exit();
            }
            
            $input = json_decode(file_get_contents('php://input'), true);
            
            if (!$input) {
                http_response_code(400);
                echo json_encode(["success" => false, "error" => "Invalid JSON"]);
                exit();
            }
            
            // Validate status if provided
            if (isset($input['status'])) {
                $validStatuses = ['new', 'reviewed', 'shortlisted', 'contacted', 'rejected', 'archived'];
                if (!in_array($input['status'], $validStatuses)) {
                    http_response_code(400);
                    echo json_encode([
                        "success" => false, 
                        "error" => "Invalid status. Must be one of: " . implode(', ', $validStatuses)
                    ]);
                    exit();
                }
            }
            
            // Build update query dynamically based on provided fields
            $allowedFields = ['status', 'notes'];
            $updates = [];
            $params = [];
            
            foreach ($allowedFields as $field) {
                if (isset($input[$field])) {
                    $updates[] = "$field = ?";
                    $params[] = $input[$field];
                }
            }
            
            if (empty($updates)) {
                http_response_code(400);
                echo json_encode(["success" => false, "error" => "No valid fields to update"]);
                exit();
            }
            
            $params[] = $applicationId;
            
            $query = "UPDATE job_applications SET " . implode(", ", $updates) . " WHERE id = ?";
            $stmt = $conn->prepare($query);
            
            if (!$stmt->execute($params)) {
                http_response_code(500);
                echo json_encode([
                    "success" => false,
                    "error" => "Failed to update application",
                    "details" => $stmt->errorInfo()
                ]);
                exit();
            }
            
            echo json_encode([
                "success" => true,
                "message" => "Application updated successfully",
                "updated_fields" => array_keys($input)
            ]);
            break;
            
        case 'DELETE':
            // Delete application
            if (!$applicationId) {
                http_response_code(400);
                echo json_encode(["success" => false, "error" => "Application ID required"]);
                exit();
            }
            
            // First get the resume path to delete the file
            $stmt = $conn->prepare("SELECT resume_path FROM job_applications WHERE id = ?");
            $stmt->execute([$applicationId]);
            $application = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($application && file_exists($application['resume_path'])) {
                unlink($application['resume_path']);
            }
            
            // Delete from database
            $stmt = $conn->prepare("DELETE FROM job_applications WHERE id = ?");
            $stmt->execute([$applicationId]);
            
            echo json_encode([
                "success" => true,
                "message" => "Application deleted successfully"
            ]);
            break;
            
        default:
            http_response_code(405);
            echo json_encode(["success" => false, "error" => "Method not allowed"]);
            break;
    }
} catch (PDOException $e) {
    error_log("Database error in job-applications-admin.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "error" => "Database error: " . $e->getMessage()
    ]);
}
?>

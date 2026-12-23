<?php
// Router for PHP's built-in server (php -S localhost:8000 router.php).
// Blocks the data/ folder, which data/.htaccess only protects on Apache.
// Not parse_url(): it reads "//data/..." as a hostname and lets the file through.
$path = strtolower(rawurldecode(strtok($_SERVER['REQUEST_URI'], '?')));
if (preg_match('#/data(/|$)#', $path)) { // lowercase: macOS paths are case-insensitive
    http_response_code(403);
    exit('Forbidden');
}
return false; // serve everything else normally

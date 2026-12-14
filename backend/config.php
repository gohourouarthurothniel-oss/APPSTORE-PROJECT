<?php
declare(strict_types=1);

use Dotenv\Dotenv;

require_once dirname(__DIR__) . '/vendor/autoload.php';

$racineProjet = dirname(__DIR__);

if (is_file($racineProjet . '/.env')) {
    $dotenv = Dotenv::createImmutable($racineProjet);
    $dotenv->safeLoad();
}

$host       = trim((string) ($_ENV['DB_HOST'] ?? 'localhost'));
$dbName     = trim((string) ($_ENV['DB_NAME'] ?? 'appstore'));
$dbUser     = trim((string) ($_ENV['DB_USER'] ?? 'root'));
$dbPassword = (string) ($_ENV['DB_PASSWORD'] ?? '');

$dsn = 'mysql:host=' . $host . ';dbname=' . $dbName . ';charset=utf8mb4';

try {
    $db = new PDO($dsn, $dbUser, $dbPassword, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
} catch (PDOException $e) {
    error_log('APPSTORE — connexion MySQL impossible : ' . $e->getMessage());

    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: text/plain; charset=utf-8');
    }

    echo "Erreur de connexion à la base de données.\n";
    echo "Vérifiez que MySQL est démarré et que la base « " . $dbName . " » existe (importez appstore.sql).\n";
    exit;
}

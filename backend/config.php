<?php

use Dotenv\Dotenv;

require dirname(__DIR__ ). '/vendor/autoload.php';
$dotenv = Dotenv::createImmutable(dirname(__DIR__));
$dotenv->load();

$host = $_ENV['DB_HOST'] ;
$db_name = $_ENV['DB_NAME'];
$db_password = $_ENV['DB_PASSWORD'];
$db_user = $_ENV['DB_USER'];

$communique = 'mysql:host='. $host . ';dbname='. $db_name . ';charset=utf8mb4';

try {
    $db =  new PDO($communique, $db_user, $db_password);

} catch (PDOException $e) {
    echo "Erreur lors de la connexion a la base de donnee". $e->getMessage();
}

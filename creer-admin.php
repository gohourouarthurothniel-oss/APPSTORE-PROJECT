<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Script réservé à l’exécution en ligne de commande (php creer-admin.php).\n";
    exit;
}

require_once __DIR__ . '/backend/config.php';

$nomComplet     = 'Koffi Jean-Eudes';
$dateNaissance  = '2006-05-15';
$email          = 'admin@appstore.local';
$motDePasse     = 'Admin@2026';
$contact        = '+225 07 00 00 00 00';

$hash = password_hash($motDePasse, PASSWORD_DEFAULT);

$verif = $db->prepare('SELECT Id_Admin FROM administrateur WHERE Email_Admin = :email');
$verif->execute([':email' => $email]);

if ($verif->fetch()) {
    $maj = $db->prepare('
        UPDATE administrateur
        SET NomComplet_Admin = :nom,
            DateNaissance_Admin = :dnaiss,
            Mdp_Admin = :mdp,
            Contact_Admin = :contact
        WHERE Email_Admin = :email
    ');
    $maj->execute([
        ':nom'    => $nomComplet,
        ':dnaiss' => $dateNaissance,
        ':mdp'    => $hash,
        ':contact'=> $contact,
        ':email'  => $email,
    ]);
    echo 'Administrateur mis à jour avec succès.';
} else {
    $ins = $db->prepare('
        INSERT INTO administrateur (
            NomComplet_Admin,
            DateNaissance_Admin,
            Email_Admin,
            Mdp_Admin,
            Contact_Admin
        )
        VALUES (:nom, :dnaiss, :email, :mdp, :contact)
    ');
    $ins->execute([
        ':nom'    => $nomComplet,
        ':dnaiss' => $dateNaissance,
        ':email'  => $email,
        ':mdp'    => $hash,
        ':contact'=> $contact,
    ]);
    echo 'Administrateur inséré avec succès.';
}
<?php
declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../backend/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Méthode non autorisée.']);
    exit;
}

// Vérifie la session client (adapte la clé de session si tu utilises un autre nom)
$idClient = isset($_SESSION['client_id']) ? (int) $_SESSION['client_id'] : 0;
if ($idClient <= 0) {
    http_response_code(401);
    echo json_encode([
        'ok' => false,
        'message' => 'Veuillez vous connecter à votre compte client avant de valider la commande.',
        'redirect' => 'connexion.php?retour=' . urlencode('commande.php'),
    ]);
    exit;
}

$raw = file_get_contents('php://input');
$raw = preg_replace('/^\xEF\xBB\xBF/', '', $raw ?? '');
$data = json_decode($raw ?: '', true);

if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'Données JSON invalides.']);
    exit;
}

$nom      = trim((string) ($data['nom'] ?? ''));
$contact  = trim((string) ($data['contact'] ?? ''));
$ville    = trim((string) ($data['ville'] ?? ''));
$adresse  = trim((string) ($data['adresse'] ?? ''));
$panier   = $data['panier'] ?? [];

if ($nom === '' || $contact === '' || $ville === '' || $adresse === '') {
    http_response_code(422);
    echo json_encode(['ok' => false, 'message' => 'Tous les champs de livraison sont obligatoires.']);
    exit;
}

if (!is_array($panier) || count($panier) === 0) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'message' => 'Votre panier est vide.']);
    exit;
}

$panierNormalise = [];
foreach ($panier as $item) {
    $idProd = isset($item['id_produit']) ? (int) $item['id_produit'] : 0;
    $qte    = isset($item['quantite']) ? (int) $item['quantite'] : 0;
    if ($idProd <= 0 || $qte <= 0) {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'Article du panier invalide.']);
        exit;
    }
    $panierNormalise[] = [
        'id_produit' => $idProd,
        'quantite'   => $qte,
    ];
}

// Adresse complète combinant rue/repère, ville et contact de réception
$adresseComplete = sprintf('%s — %s (Contact : %s)', $adresse, $ville, $contact);
$panierJson = json_encode($panierNormalise, JSON_UNESCAPED_UNICODE);

try {
    $stmt = $db->prepare('CALL sp_passer_commande(:id_client, :adresse, :panier)');
    $stmt->bindValue(':id_client', $idClient, PDO::PARAM_INT);
    $stmt->bindValue(':adresse', $adresseComplete, PDO::PARAM_STR);
    $stmt->bindValue(':panier', $panierJson, PDO::PARAM_STR);
    $stmt->execute();

    $resultat = $stmt->fetch(PDO::FETCH_ASSOC);
    while ($stmt->nextRowset()) {
        // Vide les jeux de résultats supplémentaires de la procédure stockée
    }
    $stmt->closeCursor();

    if (!$resultat) {
        throw new RuntimeException('Aucune confirmation retournée par la base de données.');
    }

    echo json_encode([
        'ok' => true,
        'commande' => [
            'id_commande' => (int) $resultat['Id_Commande'],
            'prix_total'  => (int) $resultat['PrixTotal_Commande'],
            'statut'      => (string) $resultat['Statut_Commande'],
            'nom'         => $nom,
            'contact'     => $contact,
            'ville'       => $ville,
            'adresse'     => $adresse,
        ],
    ]);
} catch (PDOException $e) {
    http_response_code(400);
    // Nettoie le préfixe SQLSTATE si présent pour afficher un message clair
    $msg = $e->getMessage();
    if (preg_match('/1644\s+(.+)$/', $msg, $m)) {
        $msg = $m[1];
    } elseif (preg_match('/SQLSTATE\[45000\]:.*:\s*\d+\s+(.+)$/', $msg, $m)) {
        $msg = $m[1];
    }
    echo json_encode(['ok' => false, 'message' => $msg]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'message' => 'Erreur serveur lors de l’enregistrement de la commande.']);
}
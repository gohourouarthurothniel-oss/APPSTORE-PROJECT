<?php
declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../backend/config.php';

function messageErreurCommande(Throwable $e): string
{
    $msg = $e->getMessage();
    if (preg_match('/1644\s+(.+)$/', $msg, $m)) {
        return trim($m[1]);
    }
    if (preg_match('/SQLSTATE\[45000\]:.*:\s*\d+\s+(.+)$/', $msg, $m)) {
        return trim($m[1]);
    }
    if (!$e instanceof PDOException) {
        return $msg;
    }
    return 'Erreur lors du traitement de la commande.';
}

if (empty($_SESSION['client_id'])) {
    http_response_code(401);
    echo json_encode([
        'ok'       => false,
        'message'  => 'Veuillez vous connecter à votre compte client.',
        'redirect' => 'connexion.php?retour=' . urlencode('commandes.php'),
    ]);
    exit;
}

$idClient = (int) $_SESSION['client_id'];
$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($methode === 'GET') {
        $stmtCmd = $db->prepare('CALL sp_mes_commandes(:id_client)');
        $stmtCmd->bindValue(':id_client', $idClient, PDO::PARAM_INT);
        $stmtCmd->execute();
        $commandesRows = $stmtCmd->fetchAll(PDO::FETCH_ASSOC);
        while ($stmtCmd->nextRowset()) {
        }
        $stmtCmd->closeCursor();

        $stmtLignes = $db->prepare('CALL sp_lignes_commande(:id_commande, :id_client)');
        $commandesFormatees = [];

        foreach ($commandesRows as $row) {
            $idCmd = (int) ($row['Id_Commande'] ?? 0);
            $stmtLignes->bindValue(':id_commande', $idCmd, PDO::PARAM_INT);
            $stmtLignes->bindValue(':id_client', $idClient, PDO::PARAM_INT);
            $stmtLignes->execute();
            $lignesRows = $stmtLignes->fetchAll(PDO::FETCH_ASSOC);
            while ($stmtLignes->nextRowset()) {
            }
            $stmtLignes->closeCursor();

            $commandesFormatees[] = [
                'id_commande' => $idCmd,
                'reference'   => 'CMD-' . str_pad((string) $idCmd, 5, '0', STR_PAD_LEFT),
                'date'        => (string) ($row['Date_Commande'] ?? ''),
                'prixTotal'   => (int) ($row['PrixTotal_Commande'] ?? 0),
                'statut'      => (string) ($row['Statut_Commande'] ?? 'en_attente'),
                'lignesCommande' => array_map(static function (array $l): array {
                    return [
                        'idProduit'      => (int) ($l['Id_Produit'] ?? 0),
                        'nomProduit'     => (string) ($l['Nom_Produit'] ?? ''),
                        'imageProduit'   => (string) ($l['Image_Produit'] ?? ''),
                        'quantite'       => (int) ($l['Quantite_LigneCommande'] ?? 0),
                        'prixUnitaire'   => (int) ($l['Prix_UnitaireAchat'] ?? 0),
                        'prixTotalLigne' => (int) ($l['PrixTotal_LigneCommande'] ?? 0),
                    ];
                }, $lignesRows),
            ];
        }

        echo json_encode(['ok' => true, 'commandes' => $commandesFormatees]);
        exit;
    }

    if ($methode === 'POST') {
        $brut = file_get_contents('php://input');
        $brut = preg_replace('/^\xEF\xBB\xBF/', '', $brut ?? '');
        $donnees = json_decode($brut ?: '', true);
        if (!is_array($donnees)) {
            $donnees = $_POST;
        }

        $action = trim((string) ($donnees['action'] ?? ''));
        if ($action !== 'annuler') {
            http_response_code(400);
            echo json_encode(['ok' => false, 'message' => 'Action non reconnue.']);
            exit;
        }

        $idCommande = isset($donnees['id_commande']) ? (int) $donnees['id_commande'] : 0;
        if ($idCommande <= 0) {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'Commande invalide.']);
            exit;
        }

        $stmt = $db->prepare('CALL sp_annuler_commande(:id_commande, :acteur, :id_client)');
        $stmt->bindValue(':id_commande', $idCommande, PDO::PARAM_INT);
        $stmt->bindValue(':acteur', 'client', PDO::PARAM_STR);
        $stmt->bindValue(':id_client', $idClient, PDO::PARAM_INT);
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        while ($stmt->nextRowset()) {
        }
        $stmt->closeCursor();

        echo json_encode([
            'ok'      => true,
            'message' => 'Commande annulée et stock rétabli.',
            'commande' => [
                'id_commande' => (int) ($res['Id_Commande'] ?? $idCommande),
                'statut'      => (string) ($res['Statut_Commande'] ?? 'annulee'),
            ],
        ]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Méthode non autorisée.']);
} catch (Throwable $e) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => messageErreurCommande($e)]);
}

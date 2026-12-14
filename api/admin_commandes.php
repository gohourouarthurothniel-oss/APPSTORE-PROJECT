<?php
declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../backend/config.php';

if (empty($_SESSION['admin_id'])) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'message' => 'Accès administrateur requis.']);
    exit;
}

function nettoyerErreurSQL(Throwable $e): string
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
    return 'Erreur lors de l’opération en base de données.';
}

function chargerCommandes(?string $statut, PDO $db): array
{
    $statutFiltre = ($statut !== null && $statut !== '' && $statut !== 'tous') ? $statut : null;

    $stmt = $db->prepare('CALL sp_liste_commandes(:statut)');
    if ($statutFiltre !== null) {
        $stmt->bindValue(':statut', $statutFiltre, PDO::PARAM_STR);
    } else {
        $stmt->bindValue(':statut', null, PDO::PARAM_NULL);
    }
    $stmt->execute();
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    while ($stmt->nextRowset()) {
    }
    $stmt->closeCursor();

    $stmtLignes = $db->prepare('CALL sp_lignes_commande(:id_commande, :id_client)');
    $resultat = [];

    foreach ($rows as $row) {
        $idCmd = (int) $row['Id_Commande'];
        $stmtLignes->bindValue(':id_commande', $idCmd, PDO::PARAM_INT);
        $stmtLignes->bindValue(':id_client', null, PDO::PARAM_NULL);
        $stmtLignes->execute();
        $lignesRows = $stmtLignes->fetchAll(PDO::FETCH_ASSOC);
        while ($stmtLignes->nextRowset()) {
        }
        $stmtLignes->closeCursor();

        $resultat[] = [
            'id_commande' => $idCmd,
            'reference'   => 'CMD-' . str_pad((string) $idCmd, 5, '0', STR_PAD_LEFT),
            'date'        => (string) ($row['Date_Commande'] ?? ''),
            'client'      => (string) ($row['Nom_Client'] ?? 'Client'),
            'livreur'     => (string) ($row['Nom_Livreur'] ?? ''),
            'prixTotal'   => (int) ($row['PrixTotal_Commande'] ?? 0),
            'statut'      => (string) ($row['Statut_Commande'] ?? 'en_attente'),
            'lignesCommande' => array_map(static function (array $l): array {
                return [
                    'idProduit'      => (int) ($l['Id_Produit'] ?? 0),
                    'nomProduit'     => (string) ($l['Nom_Produit'] ?? ''),
                    'quantite'       => (int) ($l['Quantite_LigneCommande'] ?? 0),
                    'prixUnitaire'   => (int) ($l['Prix_UnitaireAchat'] ?? 0),
                    'prixTotalLigne' => (int) ($l['PrixTotal_LigneCommande'] ?? 0),
                ];
            }, $lignesRows),
        ];
    }

    return $resultat;
}

$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($methode === 'GET') {
        $statut = trim((string) ($_GET['statut'] ?? 'tous'));
        echo json_encode([
            'ok' => true,
            'commandes' => chargerCommandes($statut, $db),
        ]);
        exit;
    }

    if ($methode === 'POST') {
        $raw = file_get_contents('php://input');
        $raw = preg_replace('/^\xEF\xBB\xBF/', '', $raw ?? '');
        $data = json_decode($raw ?: '', true);
        if (!is_array($data)) {
            $data = $_POST;
        }

        $action = trim((string) ($data['action'] ?? ''));
        $idCommande = isset($data['id_commande']) ? (int) $data['id_commande'] : 0;

        if ($idCommande <= 0) {
            throw new InvalidArgumentException('Identifiant de commande invalide.');
        }

        if ($action === 'valider') {
            $idLivreur = isset($data['id_livreur']) ? (int) $data['id_livreur'] : 0;
            if ($idLivreur <= 0) {
                throw new InvalidArgumentException('Veuillez sélectionner un livreur actif.');
            }

            $stmt = $db->prepare('CALL sp_valider_commande(:id_commande, :id_livreur)');
            $stmt->bindValue(':id_commande', $idCommande, PDO::PARAM_INT);
            $stmt->bindValue(':id_livreur', $idLivreur, PDO::PARAM_INT);
            $stmt->execute();
            $res = $stmt->fetch(PDO::FETCH_ASSOC);
            while ($stmt->nextRowset()) {
            }
            $stmt->closeCursor();

            echo json_encode(['ok' => true, 'resultat' => $res]);
            exit;
        }

        if ($action === 'annuler') {
            $stmt = $db->prepare('CALL sp_annuler_commande(:id_commande, :acteur, :id_client)');
            $stmt->bindValue(':id_commande', $idCommande, PDO::PARAM_INT);
            $stmt->bindValue(':acteur', 'admin', PDO::PARAM_STR);
            $stmt->bindValue(':id_client', null, PDO::PARAM_NULL);
            $stmt->execute();
            $res = $stmt->fetch(PDO::FETCH_ASSOC);
            while ($stmt->nextRowset()) {
            }
            $stmt->closeCursor();

            echo json_encode(['ok' => true, 'resultat' => $res]);
            exit;
        }

        throw new InvalidArgumentException('Action de commande non reconnue.');
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Méthode non autorisée.']);
} catch (Throwable $e) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => nettoyerErreurSQL($e)]);
}

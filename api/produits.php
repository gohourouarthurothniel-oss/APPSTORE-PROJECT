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
        return $m[1];
    }
    if (preg_match('/SQLSTATE\[45000\]:.*:\s*\d+\s+(.+)$/', $msg, $m)) {
        return $m[1];
    }
    return 'Erreur lors de l’opération en base de données.';
}

function enregistrerImageUpload(?array $fichier): ?string
{
    if (!$fichier || ($fichier['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    if (($fichier['error'] ?? UPLOAD_ERR_OK) !== UPLOAD_ERR_OK) {
        throw new RuntimeException('Erreur lors du téléversement de l’image.');
    }

    $tailleMax = 2 * 1024 * 1024; // 2 Mo comme indiqué dans le formulaire
    if (($fichier['size'] ?? 0) > $tailleMax) {
        throw new RuntimeException('L’image dépasse la taille maximale autorisée de 2 Mo.');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file((string) $fichier['tmp_name']);
    $extensionsAutorisees = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
    ];

    if (!isset($extensionsAutorisees[$mime])) {
        throw new RuntimeException('Format d’image non supporté (JPG, PNG ou WebP uniquement).');
    }

    $dossierRelatif = 'uploads/produits';
    $dossierAbsolu = dirname(__DIR__) . '/' . $dossierRelatif;
    if (!is_dir($dossierAbsolu) && !mkdir($dossierAbsolu, 0755, true) && !is_dir($dossierAbsolu)) {
        throw new RuntimeException('Impossible de créer le dossier de destination des images.');
    }

    $nomFichier = 'prod_' . bin2hex(random_bytes(8)) . '.' . $extensionsAutorisees[$mime];
    $cheminAbsolu = $dossierAbsolu . '/' . $nomFichier;

    if (!move_uploaded_file((string) $fichier['tmp_name'], $cheminAbsolu)) {
        throw new RuntimeException('Échec de l’enregistrement du fichier image.');
    }

    return $dossierRelatif . '/' . $nomFichier;
}

$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($methode === 'GET') {
        $recherche = trim((string) ($_GET['q'] ?? ''));
        $stmt = $db->prepare('CALL sp_lister_produits(:cat, :recherche)');
        $stmt->bindValue(':cat', null, PDO::PARAM_NULL);
        $stmt->bindValue(':recherche', $recherche !== '' ? $recherche : null, $recherche !== '' ? PDO::PARAM_STR : PDO::PARAM_NULL);
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        while ($stmt->nextRowset()) {
        }
        $stmt->closeCursor();

        echo json_encode(['ok' => true, 'produits' => $rows]);
        exit;
    }

    if ($methode === 'POST') {
        $action = trim((string) ($_POST['action'] ?? 'create'));

        if ($action === 'stock') {
            $idProduit = isset($_POST['id']) ? (int) $_POST['id'] : 0;
            $nouveauStock = isset($_POST['stock']) ? (int) $_POST['stock'] : -1;

            $stmt = $db->prepare('CALL sp_maj_stock(:id_produit, :nouveau_stock)');
            $stmt->bindValue(':id_produit', $idProduit, PDO::PARAM_INT);
            $stmt->bindValue(':nouveau_stock', $nouveauStock, PDO::PARAM_INT);
            $stmt->execute();
            $res = $stmt->fetch(PDO::FETCH_ASSOC);
            while ($stmt->nextRowset()) {
            }
            $stmt->closeCursor();

            echo json_encode(['ok' => true, 'produit' => $res]);
            exit;
        }

        if ($action === 'delete') {
            $idProduit = isset($_POST['id']) ? (int) $_POST['id'] : 0;

            $stmt = $db->prepare('CALL sp_supprimer_produit(:id_produit)');
            $stmt->bindValue(':id_produit', $idProduit, PDO::PARAM_INT);
            $stmt->execute();
            while ($stmt->nextRowset()) {
            }
            $stmt->closeCursor();

            echo json_encode(['ok' => true, 'id' => $idProduit]);
            exit;
        }

        $nom = trim((string) ($_POST['nom'] ?? ''));
        $categorie = trim((string) ($_POST['categorie'] ?? ''));
        $description = trim((string) ($_POST['description'] ?? ''));
        $prix = isset($_POST['prix']) ? (int) $_POST['prix'] : 0;
        $stock = isset($_POST['stock']) ? (int) $_POST['stock'] : 0;
        $seuil = isset($_POST['seuil']) ? (int) $_POST['seuil'] : 5;
        $imagePath = enregistrerImageUpload($_FILES['image'] ?? null);

        if ($action === 'update') {
            $idProduit = isset($_POST['id']) ? (int) $_POST['id'] : 0;
            $stmt = $db->prepare('CALL sp_modifier_produit(:id_produit, :nom, :categorie, :description, :image, :seuil, :prix)');
            $stmt->bindValue(':id_produit', $idProduit, PDO::PARAM_INT);
            $stmt->bindValue(':nom', $nom, PDO::PARAM_STR);
            $stmt->bindValue(':categorie', $categorie, PDO::PARAM_STR);
            $stmt->bindValue(':description', $description, PDO::PARAM_STR);
            $stmt->bindValue(':image', $imagePath, $imagePath !== null ? PDO::PARAM_STR : PDO::PARAM_NULL);
            $stmt->bindValue(':seuil', $seuil, PDO::PARAM_INT);
            $stmt->bindValue(':prix', $prix, PDO::PARAM_INT);
            $stmt->execute();
            $res = $stmt->fetch(PDO::FETCH_ASSOC);
            while ($stmt->nextRowset()) {
            }
            $stmt->closeCursor();

            echo json_encode(['ok' => true, 'produit' => $res]);
            exit;
        }

        // Création par défaut (sp_ajouter_produit)
        $stmt = $db->prepare('CALL sp_ajouter_produit(:nom, :categorie, :description, :image, :stock, :seuil, :prix)');
        $stmt->bindValue(':nom', $nom, PDO::PARAM_STR);
        $stmt->bindValue(':categorie', $categorie, PDO::PARAM_STR);
        $stmt->bindValue(':description', $description, PDO::PARAM_STR);
        $stmt->bindValue(':image', $imagePath ?? '', PDO::PARAM_STR);
        $stmt->bindValue(':stock', $stock, PDO::PARAM_INT);
        $stmt->bindValue(':seuil', $seuil, PDO::PARAM_INT);
        $stmt->bindValue(':prix', $prix, PDO::PARAM_INT);
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        while ($stmt->nextRowset()) {
        }
        $stmt->closeCursor();

        echo json_encode(['ok' => true, 'id' => (int) ($res['Id_Produit'] ?? 0)]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Méthode non autorisée.']);
} catch (Throwable $e) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => nettoyerErreurSQL($e)]);
}
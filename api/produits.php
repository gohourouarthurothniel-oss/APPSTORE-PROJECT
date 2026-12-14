<?php
declare(strict_types=1);

session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../backend/config.php';

function nettoyerErreurSQL(Throwable $e): string
{
    $msg = $e->getMessage();
    if (preg_match('/1644\s+(.+)$/', $msg, $m)) {
        return $m[1];
    }
    if (preg_match('/SQLSTATE\[45000\]:.*:\s*\d+\s+(.+)$/', $msg, $m)) {
        return $m[1];
    }
    if (!$e instanceof PDOException) {
        return $msg;
    }
    return 'Erreur lors de l’opération en base de données.';
}

function formaterProduitApi(array $row): array
{
    $id = (int) (
        $row['Id_Produit']
        ?? $row['id_produit']
        ?? $row['id']
        ?? 0
    );
    $nom = (string) (
        $row['Nom_Produit']
        ?? $row['nom_produit']
        ?? $row['nom']
        ?? 'Produit'
    );
    $categorie = (string) (
        $row['Categorie_Produit']
        ?? $row['Categorie']
        ?? $row['categorie']
        ?? 'Général'
    );
    $description = (string) (
        $row['Description_Produit']
        ?? $row['Description']
        ?? $row['description']
        ?? ''
    );
    $prix = (int) (
        $row['PrixUnitaire_Produit']
        ?? $row['Prix_Unitaire']
        ?? $row['prix_unitaire']
        ?? $row['Prix']
        ?? $row['prix']
        ?? 0
    );
    $stock = (int) (
        $row['Stock_Produit']
        ?? $row['Quantite_Stock']
        ?? $row['quantite_stock']
        ?? $row['Stock']
        ?? $row['stock']
        ?? 0
    );
    $seuil = (int) (
        $row['SeuilAlerte_Produit']
        ?? $row['seuilAlerte']
        ?? 5
    );
    $image = (string) (
        $row['Image_Produit']
        ?? $row['Image_URL']
        ?? $row['image_url']
        ?? $row['Image']
        ?? $row['image']
        ?? ''
    );

    return [
        'id'            => $id,
        'id_produit'    => $id,
        'nom'           => $nom,
        'nom_produit'   => $nom,
        'categorie'     => $categorie,
        'description'   => $description,
        'prix'          => $prix,
        'prixUnitaire'  => $prix,
        'stock'         => $stock,
        'quantiteStock' => $stock,
        'seuilAlerte'   => $seuil,
        'image'         => $image,
        'imageUrl'      => $image,
        'actif'         => 1,
    ];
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
        // Lecture publique : catalogue, filtres et fiche produit.
        $idProduit = isset($_GET['id']) ? (int) $_GET['id'] : 0;

        if ($idProduit > 0) {
            $stmt = $db->prepare(
                'SELECT Id_Produit, Nom_Produit, Categorie_Produit, Description_Produit,
                        Image_Produit, Stock_Produit, SeuilAlerte_Produit, PrixUnitaire_Produit
                 FROM produit
                 WHERE Id_Produit = :id
                 LIMIT 1'
            );
            $stmt->bindValue(':id', $idProduit, PDO::PARAM_INT);
            $stmt->execute();
            $row = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$row) {
                http_response_code(404);
                echo json_encode(['ok' => false, 'message' => 'Produit introuvable.']);
                exit;
            }

            $produit = formaterProduitApi($row);

            $stmtSim = $db->prepare(
                'SELECT Id_Produit, Nom_Produit, Categorie_Produit, Description_Produit,
                        Image_Produit, Stock_Produit, SeuilAlerte_Produit, PrixUnitaire_Produit
                 FROM produit
                 WHERE Id_Produit <> :id AND Categorie_Produit = :cat
                 ORDER BY Id_Produit DESC
                 LIMIT 4'
            );
            $stmtSim->bindValue(':id', $idProduit, PDO::PARAM_INT);
            $stmtSim->bindValue(':cat', $produit['categorie'], PDO::PARAM_STR);
            $stmtSim->execute();
            $simRows = $stmtSim->fetchAll(PDO::FETCH_ASSOC) ?: [];

            if (count($simRows) < 4) {
                // Complète avec les autres produits du catalogue.
                $stmtPlus = $db->prepare(
                    'SELECT Id_Produit, Nom_Produit, Categorie_Produit, Description_Produit,
                            Image_Produit, Stock_Produit, SeuilAlerte_Produit, PrixUnitaire_Produit
                     FROM produit
                     WHERE Id_Produit <> :id
                     ORDER BY Id_Produit DESC
                     LIMIT 4'
                );
                $stmtPlus->bindValue(':id', $idProduit, PDO::PARAM_INT);
                $stmtPlus->execute();
                $dejaVus = array_map(static fn(array $r): int => (int) ($r['Id_Produit'] ?? 0), $simRows);
                foreach ($stmtPlus->fetchAll(PDO::FETCH_ASSOC) as $autre) {
                    if (count($simRows) >= 4) {
                        break;
                    }
                    if (!in_array((int) $autre['Id_Produit'], $dejaVus, true)) {
                        $simRows[] = $autre;
                    }
                }
            }

            echo json_encode([
                'ok'         => true,
                'produit'    => $produit,
                'similaires' => array_map('formaterProduitApi', $simRows),
            ]);
            exit;
        }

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
        // Écriture réservée aux administrateurs connectés.
        if (empty($_SESSION['admin_id'])) {
            http_response_code(401);
            echo json_encode(['ok' => false, 'message' => 'Accès administrateur requis.']);
            exit;
        }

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

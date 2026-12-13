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
    return 'Erreur lors de l’opération sur les livreurs en base de données.';
}

function chargerLivreurs(PDO $db): array
{
    $stmt = $db->prepare('CALL sp_liste_livreurs(:actifs_seulement)');
    $stmt->bindValue(':actifs_seulement', 0, PDO::PARAM_INT);
    $stmt->execute();
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    while ($stmt->nextRowset()) {
    }
    $stmt->closeCursor();

    return array_map(static function (array $row): array {
        $actifVal = $row['Actif'] ?? $row['Actif_Livreur'] ?? 1;
        return [
            'id'           => (int) $row['Id_Livreur'],
            'nom'          => (string) $row['NomComplet_Livreur'],
            'email'        => (string) ($row['Email_Livreur'] ?? ''),
            'contact'      => (string) $row['Contact_Livreur'],
            'localisation' => (string) $row['Localisation_Livreur'],
            'description'  => (string) ($row['Description_Livreur'] ?? ''),
            'niveauEtude'  => (string) ($row['NiveauEtude_Livreur'] ?? ''),
            'profession'   => (string) ($row['Profession_Livreur'] ?? ''),
            'actif'        => (int) $actifVal === 1,
            'nbEnCours'    => (int) ($row['Nb_En_Cours'] ?? 0),
            'nbLivrees'    => (int) ($row['Nb_Livrees'] ?? 0),
        ];
    }, $rows);
}

$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($methode === 'GET') {
        echo json_encode([
            'ok' => true,
            'livreurs' => chargerLivreurs($db),
        ]);
        exit;
    }

    if ($methode === 'POST') {
        $raw = file_get_contents('php://input');
        $data = json_decode($raw ?: '', true);
        if (!is_array($data)) {
            $data = $_POST;
        }

        $action = trim((string) ($data['action'] ?? 'create'));

        if ($action === 'toggle') {
            $idLivreur = isset($data['id']) ? (int) $data['id'] : 0;
            if ($idLivreur <= 0) {
                throw new InvalidArgumentException('Identifiant de livreur invalide.');
            }

            $stmt = $db->prepare('CALL sp_basculer_statut_livreur(:id_livreur)');
            $stmt->bindValue(':id_livreur', $idLivreur, PDO::PARAM_INT);
            $stmt->execute();
            $res = $stmt->fetch(PDO::FETCH_ASSOC);
            while ($stmt->nextRowset()) {
            }
            $stmt->closeCursor();

            echo json_encode([
                'ok' => true,
                'livreur' => $res,
                'livreurs' => chargerLivreurs($db),
            ]);
            exit;
        }

        $nom          = trim((string) ($data['nom'] ?? ''));
        $email        = strtolower(trim((string) ($data['email'] ?? '')));
        $localisation = trim((string) ($data['localisation'] ?? ''));
        $contact      = trim((string) ($data['contact'] ?? ''));
        $cni          = trim((string) ($data['cni'] ?? ''));
        $description  = trim((string) ($data['description'] ?? ''));
        $niveauEtude  = trim((string) ($data['niveau_etude'] ?? ''));
        $profession   = trim((string) ($data['profession'] ?? ''));
        $motDePasse   = (string) ($data['mot_de_passe'] ?? '');

        // Clé de chiffrement AES côté serveur (idéalement définie dans backend/config.php)
        $cleAes = defined('APPSTORE_AES_KEY') && APPSTORE_AES_KEY !== ''
            ? (string) APPSTORE_AES_KEY
            : (string) ($_ENV['APPSTORE_AES_KEY'] ?? 'APPSTORE_CLE_AES_LOCALE_2026');

        if ($action === 'update') {
            $idLivreur = isset($data['id']) ? (int) $data['id'] : 0;
            if ($idLivreur <= 0) {
                throw new InvalidArgumentException('Identifiant de livreur invalide.');
            }
            if ($nom === '' || $email === '' || $contact === '' || $localisation === '') {
                throw new InvalidArgumentException('Le nom, l’e-mail, le contact et la zone sont obligatoires.');
            }

            $hash = $motDePasse !== '' ? password_hash($motDePasse, PASSWORD_DEFAULT) : null;

            $stmt = $db->prepare('CALL sp_modifier_livreur(:id_livreur, :nom, :contact, :localisation, :mdp)');
            $stmt->bindValue(':id_livreur', $idLivreur, PDO::PARAM_INT);
            $stmt->bindValue(':nom', $nom, PDO::PARAM_STR);
            $stmt->bindValue(':contact', $contact, PDO::PARAM_STR);
            $stmt->bindValue(':localisation', $localisation, PDO::PARAM_STR);
            $stmt->bindValue(':mdp', $hash, $hash !== null ? PDO::PARAM_STR : PDO::PARAM_NULL);
            $stmt->execute();
            $res = $stmt->fetch(PDO::FETCH_ASSOC);
            while ($stmt->nextRowset()) {
            }
            $stmt->closeCursor();

            echo json_encode([
                'ok' => true,
                'livreur' => $res,
                'livreurs' => chargerLivreurs($db),
            ]);
            exit;
        }

        // Création via sp_creer_livreur (10 paramètres)
        if ($nom === '' || $email === '') {
            throw new InvalidArgumentException('Le nom et l’e-mail sont obligatoires.');
        }
        if ($cni === '') {
            throw new InvalidArgumentException('Le numéro de CNI est obligatoire.');
        }
        if (mb_strlen($motDePasse) < 4) {
            throw new InvalidArgumentException('Le mot de passe initial du livreur doit contenir au moins 4 caractères.');
        }

        $mdpHash = password_hash($motDePasse, PASSWORD_DEFAULT);

        $stmt = $db->prepare('
            CALL sp_creer_livreur(
                :nom,
                :email,
                :localisation,
                :mdp_hash,
                :cni,
                :cle,
                :description,
                :niveau_etude,
                :profession,
                :contact
            )
        ');
        $stmt->bindValue(':nom', $nom, PDO::PARAM_STR);
        $stmt->bindValue(':email', $email, PDO::PARAM_STR);
        $stmt->bindValue(':localisation', $localisation, PDO::PARAM_STR);
        $stmt->bindValue(':mdp_hash', $mdpHash, PDO::PARAM_STR);
        $stmt->bindValue(':cni', $cni, PDO::PARAM_STR);
        $stmt->bindValue(':cle', $cleAes, PDO::PARAM_STR);
        $stmt->bindValue(':description', $description !== '' ? $description : null, $description !== '' ? PDO::PARAM_STR : PDO::PARAM_NULL);
        $stmt->bindValue(':niveau_etude', $niveauEtude !== '' ? $niveauEtude : null, $niveauEtude !== '' ? PDO::PARAM_STR : PDO::PARAM_NULL);
        $stmt->bindValue(':profession', $profession !== '' ? $profession : null, $profession !== '' ? PDO::PARAM_STR : PDO::PARAM_NULL);
        $stmt->bindValue(':contact', $contact, PDO::PARAM_STR);
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        while ($stmt->nextRowset()) {
        }
        $stmt->closeCursor();

        echo json_encode([
            'ok' => true,
            'id' => (int) ($res['Id_Livreur'] ?? 0),
            'livreurs' => chargerLivreurs($db),
        ]);
        exit;
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Méthode non autorisée.']);
} catch (Throwable $e) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => nettoyerErreurSQL($e)]);
}
<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

if (empty($_SESSION['livreur_id'])) {
    header('Location: connexion.php?retour=' . urlencode('livreur.php'));
    exit;
}

$idLivreur = (int) $_SESSION['livreur_id'];

$stmtLiv = $db->prepare('
    SELECT Id_Livreur, NomComplet_Livreur, Contact_Livreur, Localisation_Livreur, Actif
    FROM livreur
    WHERE Id_Livreur = ?
    LIMIT 1
');
$stmtLiv->execute([$idLivreur]);
$livreurInfo = $stmtLiv->fetch(PDO::FETCH_ASSOC);

if (!$livreurInfo || (int) ($livreurInfo['Actif'] ?? 0) !== 1) {
    unset($_SESSION['livreur_id'], $_SESSION['livreur_nom']);
    header('Location: connexion.php');
    exit;
}

$nomLivreur = (string) $livreurInfo['NomComplet_Livreur'];
$_SESSION['livreur_nom'] = $nomLivreur;

// Mise à jour du statut d'une commande attribuée à ce livreur -> 'livree'
if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'marquer_livree') {
    header('Content-Type: application/json; charset=utf-8');
    $idCommande = isset($_POST['id_commande']) ? (int) $_POST['id_commande'] : 0;

    if ($idCommande <= 0) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'message' => 'Identifiant de commande invalide.']);
        exit;
    }

    try {
        $stmt = $db->prepare('CALL sp_marquer_livree(:id_commande, :acteur, :id_livreur)');
        $stmt->bindValue(':id_commande', $idCommande, PDO::PARAM_INT);
        $stmt->bindValue(':acteur', 'livreur', PDO::PARAM_STR);
        $stmt->bindValue(':id_livreur', $idLivreur, PDO::PARAM_INT);
        $stmt->execute();
        $res = $stmt->fetch(PDO::FETCH_ASSOC);
        while ($stmt->nextRowset()) {
        }
        $stmt->closeCursor();
    } catch (Throwable $e) {
        http_response_code(400);
        $message = $e->getMessage();
        if (preg_match('/1644\s+(.+)$/', $message, $m)) {
            $message = $m[1];
        } else {
            $message = 'Impossible de marquer cette commande comme livrée.';
        }
        echo json_encode(['ok' => false, 'message' => $message]);
        exit;
    }

    echo json_encode([
        'ok'          => true,
        'id_commande' => (int) ($res['Id_Commande'] ?? $idCommande),
        'statut'      => (string) ($res['Statut_Commande'] ?? 'livree'),
    ]);
    exit;
}

// Récupération des commandes attribuées à ce livreur
$stmtCmd = $db->prepare('
    SELECT
        c.Id_Commande,
        c.Date_Commande,
        c.PrixTotal_Commande,
        c.Statut_Commande,
        c.AdresseLivraison_Commande,
        c.Id_Client,
        c.Id_Livreur,
        cl.Nom_Complet AS Nom_Client,
        cl.Contact_Client,
        cl.Localisation_Client
    FROM commande c
    LEFT JOIN client cl ON cl.Id_Client = c.Id_Client
    WHERE c.Id_Livreur = :id_livreur
    ORDER BY c.Date_Commande DESC, c.Id_Commande DESC
');
$stmtCmd->bindValue(':id_livreur', $idLivreur, PDO::PARAM_INT);
$stmtCmd->execute();
$commandesRows = $stmtCmd->fetchAll(PDO::FETCH_ASSOC);

// Récupération des lignes de commande associées
$lignesParCommande = [];
if (!empty($commandesRows)) {
    $ids = array_values(array_filter(array_map(
        static fn(array $r): int => (int) ($r['Id_Commande'] ?? 0),
        $commandesRows
    ), static fn(int $id): bool => $id > 0));

    if (!empty($ids)) {
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmtLignes = $db->prepare("
            SELECT
                lc.Id_LigneCommande,
                lc.Id_Commande,
                lc.Id_Produit,
                lc.Quantite_LigneCommande,
                lc.Prix_UnitaireAchat,
                lc.PrixTotal_LigneCommande,
                p.Nom_Produit
            FROM ligne_commande lc
            LEFT JOIN produit p ON p.Id_Produit = lc.Id_Produit
            WHERE lc.Id_Commande IN ($placeholders)
            ORDER BY lc.Id_LigneCommande ASC
        ");
        $stmtLignes->execute($ids);
        foreach ($stmtLignes->fetchAll(PDO::FETCH_ASSOC) as $ligne) {
            $idC = (int) ($ligne['Id_Commande'] ?? 0);
            $lignesParCommande[$idC][] = [
                'idLigne'      => (int) ($ligne['Id_LigneCommande'] ?? 0),
                'idProduit'    => (int) ($ligne['Id_Produit'] ?? 0),
                'nomProduit'   => (string) ($ligne['Nom_Produit'] ?? 'Produit'),
                'quantite'     => (int) ($ligne['Quantite_LigneCommande'] ?? 1),
                'prixUnitaire' => (float) ($ligne['Prix_UnitaireAchat'] ?? 0),
                'prixTotal'    => (float) ($ligne['PrixTotal_LigneCommande'] ?? 0),
            ];
        }
    }
}

$livraisonsFormatees = array_map(static function (array $row) use ($lignesParCommande): array {
    $idCmd = (int) ($row['Id_Commande'] ?? 0);
    return [
        'id'               => $idCmd,
        'dateCommande'     => (string) ($row['Date_Commande'] ?? ''),
        'statut'           => (string) ($row['Statut_Commande'] ?? 'en attente'),
        'adresseLivraison' => (string) ($row['AdresseLivraison_Commande'] ?? $row['Localisation_Client'] ?? ''),
        'montantTotal'     => (float) ($row['PrixTotal_Commande'] ?? 0),
        'clientNom'        => (string) ($row['Nom_Client'] ?? 'Client'),
        'clientContact'    => (string) ($row['Contact_Client'] ?? ''),
        'lignes'           => $lignesParCommande[$idCmd] ?? [],
    ];
}, $commandesRows);
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Espace livreur — Commandes à livrer — APPSTORE</title>
  <meta name="description" content="Interface livreur APPSTORE : liste des commandes attribuées à livrer.">
  <meta name="theme-color" content="#0b1b33">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🚚</text></svg>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <a class="skip-link" href="#contenu">Aller au contenu principal</a>

  <header class="header">
    <div class="container header__inner">
      <a class="logo" href="index.php">APPSTORE<span>.</span></a>
      <nav class="nav" aria-label="Navigation livreur">
        <ul class="nav__list">
          <li><a href="livreur.php" aria-current="page">Mes livraisons</a></li>
          <li><button class="nav__logout" type="button" data-deconnexion>Déconnexion</button></li>
        </ul>
      </nav>
      <div class="header__actions">
        <a class="icon-btn" href="livreur.php" data-lien-compte aria-label="Espace livreur" title="Espace livreur"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></a>
        <button class="icon-btn" type="button" id="menu-btn" data-ouvrir-menu aria-expanded="false" aria-controls="menu-mobile" aria-label="Ouvrir le menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
        </button>
      </div>
    </div>
  </header>

  <main id="contenu">
    <div class="container">
      <header class="page-head">
        <div>
          <h1>Commandes à livrer</h1>
          <p id="compte-livraisons">Chargement…</p>
        </div>
      </header>

      <div class="notice notice--info" style="margin-bottom:var(--sp-5);">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex:none;margin-top:2px;"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
        <span>Espace synchronisé avec la session du livreur <strong><?= htmlspecialchars($nomLivreur, ENT_QUOTES, 'UTF-8') ?></strong>. Seules les commandes qui vous sont attribuées en base apparaissent ici.</span>
      </div>

      <div id="liste-livraisons" style="display:grid;gap:var(--sp-3);"></div>

      <div class="empty" id="livraisons-vide" hidden>
        <strong>Aucune commande à livrer</strong>
        <p>Toutes vos livraisons sont à jour. Les nouvelles commandes attribuées par l'administrateur apparaîtront ici.</p>
      </div>
    </div>
  </main>

  <footer class="footer" data-footer-role="livreur">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.</p>
        </div>
        <nav aria-label="Navigation du rôle">
          <h3>Espace livreur</h3>
          <ul>
            <li><a href="livreur.php">Mes livraisons</a></li>
          </ul>
        </nav>
        <nav aria-label="Assistance">
          <h3>Assistance</h3>
          <ul>
            <li><a href="index.php">Retour à la boutique</a></li>
            <li><a href="contact.php">Contact</a></li>
          </ul>
        </nav>
        <div>
          <h3>Rappels</h3>
          <ul>
            <li>Paiement encaissé à la livraison</li>
            <li>Contactez le client avant de passer</li>
            <li>Mettez à jour le statut après remise</li>
          </ul>
        </div>
      </div>
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique · Synchronisé MySQL</p>
    </div>
  </footer>

  <script>
    window.LIVREUR_ACTUEL = <?= json_encode([
        'id'           => $idLivreur,
        'nom'          => $nomLivreur,
        'contact'      => (string) ($livreurInfo['Contact_Livreur'] ?? ''),
        'localisation' => (string) ($livreurInfo['Localisation_Livreur'] ?? ''),
    ], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
    window.LIVRAISONS_BDD = <?= json_encode($livraisonsFormatees, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/livreur.js" defer></script>
</body>
</html>
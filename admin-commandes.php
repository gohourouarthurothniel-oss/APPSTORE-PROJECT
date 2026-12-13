<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

if (empty($_SESSION['admin_id'])) {
    header('Location: connexion.php?retour=' . urlencode('admin-commandes.php'));
    exit;
}

$stmt = $db->prepare('CALL sp_liste_commandes(:statut)');
$stmt->bindValue(':statut', null, PDO::PARAM_NULL);
$stmt->execute();
$commandesRows = $stmt->fetchAll(PDO::FETCH_ASSOC);
while ($stmt->nextRowset()) {
}
$stmt->closeCursor();

$stmtLignes = $db->prepare('CALL sp_lignes_commande(:id_commande, :id_client)');
$commandesFormatees = [];

foreach ($commandesRows as $row) {
    $idCmd = (int) ($row['Id_Commande'] ?? 0);
    $stmtLignes->bindValue(':id_commande', $idCmd, PDO::PARAM_INT);
    $stmtLignes->bindValue(':id_client', null, PDO::PARAM_NULL);
    $stmtLignes->execute();
    $lignesRows = $stmtLignes->fetchAll(PDO::FETCH_ASSOC);
    while ($stmtLignes->nextRowset()) {
    }
    $stmtLignes->closeCursor();

    $commandesFormatees[] = [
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

$stmtLivreurs = $db->prepare('CALL sp_liste_livreurs(:actifs_seulement)');
$stmtLivreurs->bindValue(':actifs_seulement', 1, PDO::PARAM_INT);
$stmtLivreurs->execute();
$livreursRows = $stmtLivreurs->fetchAll(PDO::FETCH_ASSOC);
while ($stmtLivreurs->nextRowset()) {
}
$stmtLivreurs->closeCursor();

$livreursActifs = array_map(static function (array $l): array {
    return [
        'id'           => (int) ($l['Id_Livreur'] ?? 0),
        'nom'          => (string) ($l['NomComplet_Livreur'] ?? ''),
        'contact'      => (string) ($l['Contact_Livreur'] ?? ''),
        'localisation' => (string) ($l['Localisation_Livreur'] ?? ''),
        'nbEnCours'    => (int) ($l['Nb_En_Cours'] ?? 0),
    ];
}, $livreursRows);
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Administration — Commandes — APPSTORE</title>
  <meta name="description" content="Gestion des commandes APPSTORE : validation, attribution d'un livreur et suivi des statuts.">
  <meta name="theme-color" content="#0b1b33">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🛍️</text></svg>">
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
      <nav class="nav" aria-label="Navigation administration">
        <ul class="nav__list">
          <li><a href="admin.php">Tableau de bord</a></li>
          <li><a href="admin-produits.php">Produits</a></li>
          <li><a href="admin-commandes.php" aria-current="page">Commandes</a></li>
          <li><a href="admin-livreurs.php">Livreurs</a></li>
          <li><button class="nav__logout" type="button" data-deconnexion>Déconnexion</button></li>
        </ul>
      </nav>
      <div class="header__actions">
        <a class="icon-btn" href="admin.php" data-lien-compte aria-label="Administration" title="Administration">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
        </a>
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
          <h1>Gestion des commandes</h1>
          <p id="compte-admin-commandes">Chargement des commandes…</p>
        </div>
        <div class="chips" role="group" aria-label="Filtrer par statut" data-chips-admin style="padding:0;"></div>
      </header>

      <div id="liste-admin-commandes" style="display:grid;gap:var(--sp-4);"></div>

      <div class="empty" id="admin-commandes-vide" hidden>
        <strong>Aucune commande</strong>
        <p>Aucune commande ne correspond à ce filtre. Les commandes passées
        depuis le site public apparaîtront ici.</p>
      </div>

      <p class="notice notice--info" style="margin-top:var(--sp-4);">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex:none;margin-top:2px;"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
        <span>Valider une commande l'attribue à un livreur actif (statut « En cours ») via <code>sp_valider_commande</code>. Annuler une commande rétablit automatiquement le stock via <code>sp_annuler_commande</code>.</span>
      </p>
    </div>
  </main>

  <footer class="footer" data-footer-role="admin">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.</p>
        </div>
        <nav aria-label="Navigation du rôle">
          <h3>Rôle</h3>
          <ul>
            <li><a href="admin.php">Tableau de bord</a></li>
            <li><a href="admin-produits.php">Produits</a></li>
            <li><a href="admin-commandes.php">Commandes</a></li>
            <li><a href="admin-livreurs.php">Livreurs</a></li>
          </ul>
        </nav>
        <nav aria-label="Assistance">
          <h3>Assistance</h3>
          <ul>
            <li><a href="index.php">Retour à la boutique</a></li>
            <li><a href="contact.html">Contact</a></li>
          </ul>
        </nav>
        <div>
          <h3>Informations</h3>
          <ul>
            <li>Paiement à la livraison uniquement</li>
            <li>Prix en francs CFA (XOF)</li>
            <li>Administration synchronisée MySQL</li>
          </ul>
        </div>
      </div>
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique</p>
    </div>
  </footer>

  <dialog class="confirm-dialog confirm-dialog--large" id="dialog-livreur" aria-labelledby="titre-dialog-livreur">
    <h2 id="titre-dialog-livreur">Attribuer un livreur</h2>
    <p id="dialog-livreur-texte"></p>
    <div id="liste-livreurs-dispo" class="livreurs-dispo"></div>
    <div class="confirm-dialog__actions">
      <button class="btn btn--ghost" type="button" data-fermer-dialog>Fermer</button>
    </div>
  </dialog>

  <script>
    window.ADMIN_COMMANDES_BDD = <?= json_encode($commandesFormatees, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
    window.LIVREURS_ACTIFS_BDD = <?= json_encode($livreursActifs, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/admin-commandes.js" defer></script>
</body>
</html>
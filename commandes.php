<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

if (empty($_SESSION['client_id'])) {
    header('Location: connexion.php?retour=' . urlencode('commandes.php'));
    exit;
}

$idClient = (int) $_SESSION['client_id'];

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
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mes commandes — APPSTORE</title>
  <meta name="description" content="Consultez l'historique de vos commandes APPSTORE et suivez leur statut : en attente, en cours, livrée ou annulée.">
  <meta name="theme-color" content="#f3f5f9">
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
      <nav class="nav" aria-label="Navigation principale">
        <ul class="nav__list">
          <li><a href="index.php">Accueil</a></li>
          <li><a href="catalogue.php">Catalogue</a></li>
          <li><a href="contact.php">Contact</a></li>
          <?php if (!empty($_SESSION['client_id'])): ?>
            <li><a href="commandes.php" aria-current="page">Mes commandes</a></li>
          <?php endif; ?>
        </ul>
      </nav>
      <div class="header__actions">
        <a class="icon-btn" href="profil.php" data-lien-compte aria-label="Espace client" title="Espace client"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></a>
        <button class="icon-btn" type="button" data-ouvrir-tiroir aria-haspopup="dialog" aria-label="Ouvrir le panier">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
          <span class="badge" data-badge-panier hidden>0</span>
        </button>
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
          <h1>Mes commandes</h1>
          <p id="compte-commandes">Historique et suivi de vos commandes.</p>
        </div>
      </header>

      <div class="chips" role="group" aria-label="Filtrer par statut" data-chips-statut style="margin-bottom:var(--sp-5);"></div>

      <div class="recap" id="liste-commandes" style="gap:var(--sp-3);"></div>

      <div class="empty" id="commandes-vide" hidden>
        <strong>Aucune commande</strong>
        <p>Vous n'avez pas encore passé de commande. Découvrez le catalogue
        et faites-vous plaisir — le paiement se fait à la livraison.</p>
        <a class="btn btn--primary" href="catalogue.php" style="margin-top:var(--sp-3);">Découvrir le catalogue</a>
      </div>
    </div>
  </main>

  <footer class="footer" data-footer-role="client">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.</p>
        </div>
        <nav aria-label="Espace client du pied de page">
          <h3>Espace client</h3>
          <ul>
            <li><a href="profil.php">Mon profil</a></li>
            <li><a href="commandes.php">Mes commandes</a></li>
            <li><a href="panier.php">Mon panier</a></li>
            <li><a href="contact.php">Contact</a></li>
          </ul>
        </nav>
        <nav aria-label="Navigation du pied de page">
          <h3>Navigation</h3>
          <ul>
            <li><a href="index.php">Accueil</a></li>
            <li><a href="catalogue.php">Catalogue</a></li>
            <li><a href="contact.php">Contact</a></li>
          </ul>
        </nav>
        <div>
          <h3>Informations</h3>
          <ul>
            <li>Paiement à la livraison uniquement</li>
            <li>Prix en francs CFA (XOF)</li>
            <li>Livraison 24 – 48 h</li>
          </ul>
        </div>
      </div>
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique · Synchronisé MySQL</p>
    </div>
  </footer>

  <script>
    window.MES_COMMANDES_BDD = <?= json_encode($commandesFormatees, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/commandes.js" defer></script>
</body>
</html>
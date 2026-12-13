<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

if (empty($_SESSION['admin_id'])) {
    header('Location: connexion.php?retour=' . urlencode('admin.php'));
    exit;
}

// Nombre total de produits au catalogue
$stmtTotalProduits = $db->prepare('SELECT COUNT(*) AS nb FROM produit');
$stmtTotalProduits->execute();
$nbProduitsCatalogue = (int) ($stmtTotalProduits->fetchColumn() ?? 0);

// Indicateurs globaux via sp_tableau_de_bord()
$stmtKpi = $db->prepare('CALL sp_tableau_de_bord()');
$stmtKpi->execute();
$kpiRow = $stmtKpi->fetch(PDO::FETCH_ASSOC) ?: [];
while ($stmtKpi->nextRowset()) {
}
$stmtKpi->closeCursor();

$kpis = [
    'produits_catalogue'      => $nbProduitsCatalogue,
    'commandes_en_attente'    => (int) ($kpiRow['Commandes_En_Attente'] ?? 0),
    'commandes_en_cours'      => (int) ($kpiRow['Commandes_En_Cours'] ?? 0),
    'commandes_livrees'       => (int) ($kpiRow['Commandes_Livrees'] ?? 0),
    'commandes_annulees'      => (int) ($kpiRow['Commandes_Annulees'] ?? 0),
    'chiffre_affaires'        => (int) ($kpiRow['Chiffre_Affaires'] ?? 0),
    'nb_clients'              => (int) ($kpiRow['Nb_Clients'] ?? 0),
    'nb_livreurs_actifs'      => (int) ($kpiRow['Nb_Livreurs_Actifs'] ?? 0),
    'nb_produits_sous_seuil'  => (int) ($kpiRow['Nb_Produits_Sous_Seuil'] ?? 0),
    'messages_non_lus'        => (int) ($kpiRow['Messages_Non_Lus'] ?? 0),
];

// Produits sous le seuil d'alerte via sp_produits_sous_seuil()
$stmtSeuil = $db->prepare('CALL sp_produits_sous_seuil()');
$stmtSeuil->execute();
$produitsSousSeuil = $stmtSeuil->fetchAll(PDO::FETCH_ASSOC);
while ($stmtSeuil->nextRowset()) {
}
$stmtSeuil->closeCursor();

// Liste des commandes via sp_liste_commandes(NULL)
$stmtCmd = $db->prepare('CALL sp_liste_commandes(:statut)');
$stmtCmd->bindValue(':statut', null, PDO::PARAM_NULL);
$stmtCmd->execute();
$commandesRows = $stmtCmd->fetchAll(PDO::FETCH_ASSOC);
while ($stmtCmd->nextRowset()) {
}
$stmtCmd->closeCursor();

$commandesFormatees = array_map(static function (array $row): array {
    $idCmd = (int) $row['Id_Commande'];
    return [
        'id_commande' => $idCmd,
        'reference'   => 'CMD-' . str_pad((string) $idCmd, 5, '0', STR_PAD_LEFT),
        'date'        => (string) $row['Date_Commande'],
        'client'      => (string) ($row['Nom_Client'] ?? 'Client'),
        'livreur'     => (string) ($row['Nom_Livreur'] ?? ''),
        'prixTotal'   => (int) ($row['PrixTotal_Commande'] ?? 0),
        'statut'      => (string) ($row['Statut_Commande'] ?? 'en_attente'),
    ];
}, $commandesRows);

$sousSeuilFormates = array_map(static function (array $row): array {
    return [
        'id'          => (int) $row['Id_Produit'],
        'nom'         => (string) $row['Nom_Produit'],
        'categorie'   => (string) $row['Categorie_Produit'],
        'stock'       => (int) $row['Stock_Produit'],
        'seuilAlerte' => (int) $row['SeuilAlerte_Produit'],
    ];
}, $produitsSousSeuil);
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Administration — Tableau de bord — APPSTORE</title>
  <meta name="description" content="Tableau de bord administrateur APPSTORE : indicateurs de ventes, alertes de stock et gestion rapide.">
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
          <li><a href="admin.php" aria-current="page">Tableau de bord</a></li>
          <li><a href="admin-produits.php">Produits</a></li>
          <li><a href="admin-commandes.php">Commandes</a></li>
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
          <h1>Tableau de bord</h1>
          <p>Vue d'ensemble du magasin — données synchronisées avec MySQL.</p>
        </div>
      </header>

      <div class="kpi-grid">
        <div class="kpi">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
          <span class="kpi__valeur num" id="kpi-produits"><?= $kpis['produits_catalogue'] ?></span>
          <span class="kpi__libelle">Produits au catalogue</span>
        </div>
        <div class="kpi">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>
          <span class="kpi__valeur num" id="kpi-attente"><?= $kpis['commandes_en_attente'] ?></span>
          <span class="kpi__libelle">Commandes en attente</span>
        </div>
        <div class="kpi">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35a1 1 0 0 0-.78-.38H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>
          <span class="kpi__valeur num" id="kpi-cours"><?= $kpis['commandes_en_cours'] ?></span>
          <span class="kpi__libelle">Livraisons en cours</span>
        </div>
        <div class="kpi">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1v22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          <span class="kpi__valeur num" id="kpi-ca"><?= number_format($kpis['chiffre_affaires'], 0, '', ' ') ?> F CFA</span>
          <span class="kpi__libelle">Chiffre d'affaires encaissé</span>
        </div>
      </div>

      <div class="charts-grid">
        <section class="chart-card" aria-labelledby="titre-chart-statuts">
          <div class="chart-card__head">
            <h2 id="titre-chart-statuts">Commandes par statut</h2>
            <p>Répartition du volume total.</p>
          </div>
          <div id="chart-statuts" class="chart" role="img" aria-label="Répartition des commandes par statut"></div>
        </section>
        <section class="chart-card" aria-labelledby="titre-chart-revenus">
          <div class="chart-card__head">
            <h2 id="titre-chart-revenus">Revenus des 7 derniers jours</h2>
            <p>Commandes livrées, encaissées à la réception.</p>
          </div>
          <div id="chart-revenus" class="chart" role="img" aria-label="Revenus encaissés sur les sept derniers jours"></div>
        </section>
      </div>

      <div class="notice notice--warning" style="margin-top:var(--sp-5);" id="alerte-stock">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;margin-top:2px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.46 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"/><path d="M12 9v4M12 17h.01"/></svg>
        <span id="alerte-stock-texte"></span>
      </div>

      <div class="checkout" style="grid-template-columns:minmax(0, 1fr);">
        <section aria-labelledby="titre-dernieres">
          <div class="page-head" style="margin-block:var(--sp-5) var(--sp-3);">
            <h2 id="titre-dernieres" style="font-family:var(--font-display);font-size:1.25rem;">Dernières commandes</h2>
            <a href="admin-commandes.php" style="color:var(--clr-primary);font-weight:600;font-size:.9rem;">Gérer les commandes →</a>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th scope="col">Référence</th>
                  <th scope="col">Date</th>
                  <th scope="col">Client</th>
                  <th scope="col">Total</th>
                  <th scope="col">Statut</th>
                </tr>
              </thead>
              <tbody id="dernieres-commandes"></tbody>
            </table>
          </div>
        </section>
      </div>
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

  <script>
    window.ADMIN_DASHBOARD = {
      kpis: <?= json_encode($kpis, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>,
      sousSeuil: <?= json_encode($sousSeuilFormates, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>,
      commandes: <?= json_encode($commandesFormatees, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>
    };
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/admin.js" defer></script>
</body>
</html>
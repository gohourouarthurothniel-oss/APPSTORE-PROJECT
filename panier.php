<?php
declare(strict_types=1);

session_start();
require_once './backend/config.php';

$stmt = $db->prepare('
    SELECT
        Id_Produit,
        Nom_Produit,
        Categorie_Produit,
        Description_Produit,
        Image_Produit,
        Stock_Produit,
        SeuilAlerte_Produit,
        PrixUnitaire_Produit
    FROM produit
    ORDER BY Id_Produit DESC
');
$stmt->execute();
$produitsBDD = $stmt->fetchAll(PDO::FETCH_ASSOC);

$produitsFormates = array_map(static function (array $row): array {
    return [
        'id'          => (int) $row['Id_Produit'],
        'nom'         => (string) $row['Nom_Produit'],
        'categorie'   => (string) $row['Categorie_Produit'],
        'description' => (string) ($row['Description_Produit'] ?? ''),
        'image'       => (string) ($row['Image_Produit'] ?? ''),
        'stock'       => (int) ($row['Stock_Produit'] ?? 0),
        'seuilAlerte' => (int) ($row['SeuilAlerte_Produit'] ?? 5),
        'prix'        => (int) ($row['PrixUnitaire_Produit'] ?? 0),
    ];
}, $produitsBDD);
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mon panier — APPSTORE</title>
  <meta name="description" content="Gérez votre panier : modifiez les quantités, retirez des articles et vérifiez le total avant de commander.">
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
            <li><a href="commandes.php">Mes commandes</a></li>
          <?php endif; ?>
        </ul>
      </nav>

      <div class="header__actions">
        <a class="icon-btn" href="connexion.php" data-lien-compte aria-label="Espace client" title="Espace client">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>
          </svg>
        </a>
        <button class="icon-btn" type="button" data-ouvrir-tiroir aria-haspopup="dialog" aria-label="Ouvrir le panier">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
          </svg>
          <span class="badge" data-badge-panier hidden>0</span>
        </button>
        <button class="icon-btn" type="button" id="menu-btn" data-ouvrir-menu aria-expanded="false" aria-controls="menu-mobile" aria-label="Ouvrir le menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18"/>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main id="contenu">
    <div class="container">
      <header class="section-head" style="margin-top:var(--sp-5);">
        <h1 style="font-family:var(--font-display);font-size:clamp(1.5rem,4vw,2rem);letter-spacing:-.02em;">Mon panier</h1>
        <p id="compte-panier" class="num" style="color:var(--clr-muted);font-size:.9rem;"></p>
      </header>

      <!-- Vue principale : liste + récapitulatif (F-05) -->
      <div class="cart-layout" id="vue-panier">
        <section aria-label="Articles du panier">
          <ul class="cart-list" id="liste-panier"></ul>
        </section>

        <aside class="cart-summary" id="recap-panier" aria-label="Récapitulatif du panier"></aside>
      </div>

      <!-- État vide -->
      <div class="empty" id="panier-vide" hidden>
        <strong>Votre panier est vide</strong>
        <p>Ajoutez des produits au panier depuis le catalogue, ils apparaîtront ici.</p>
        <a class="btn btn--primary" href="catalogue.php" style="margin-top:var(--sp-3);">Découvrir le catalogue</a>
      </div>
    </div>
  </main>

  <footer class="footer" data-footer-role="public">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.</p>
        </div>
        <nav aria-label="Navigation du pied de page">
          <h3>Navigation</h3>
          <ul>
            <li><a href="index.php">Accueil</a></li>
            <li><a href="catalogue.php">Catalogue</a></li>
            <li><a href="panier.php">Panier</a></li>
            <li><a href="contact.php">Contact</a></li>
          </ul>
        </nav>
        <nav aria-label="Catégories du pied de page">
          <h3>Catégories</h3>
          <ul>
            <li><a href="catalogue.php?cat=audio">Audio</a></li>
            <li><a href="catalogue.php?cat=informatique">Informatique</a></li>
            <li><a href="catalogue.php?cat=gaming">Gaming</a></li>
            <li><a href="catalogue.php?cat=accessoires">Accessoires</a></li>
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
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique</p>
    </div>
  </footer>

  <script>
    window.PRODUITS_BDD = <?= json_encode($produitsFormates, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/panier.js" defer></script>
</body>
</html>
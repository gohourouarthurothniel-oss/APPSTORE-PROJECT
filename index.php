<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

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
    ORDER BY Id_Produit ASC
');
$stmt->execute();
$produitsRows = $stmt->fetchAll(PDO::FETCH_ASSOC);

$produitsFormates = array_map(static function (array $row): array {
    return [
        'id'          => (int) ($row['Id_Produit'] ?? 0),
        'nom'         => (string) ($row['Nom_Produit'] ?? ''),
        'categorie'   => (string) ($row['Categorie_Produit'] ?? ''),
        'description' => (string) ($row['Description_Produit'] ?? ''),
        'image'       => (string) ($row['Image_Produit'] ?? ''),
        'stock'       => (int) ($row['Stock_Produit'] ?? 0),
        'seuilAlerte' => (int) ($row['SeuilAlerte_Produit'] ?? 5),
        'prix'        => (int) ($row['PrixUnitaire_Produit'] ?? 0),
    ];
}, $produitsRows);
?>
<!doctype html>
<html lang="fr">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>APPSTORE — Électronique & matériel informatique</title>
  <meta name="description"
    content="APPSTORE : casques, claviers, ordinateurs et accessoires tech. Paiement à la livraison, prix en francs CFA.">
  <meta name="theme-color" content="#f3f5f9">
  <link rel="icon"
    href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🛍️</text></svg>">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link
    href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
    rel="stylesheet">
  <link rel="stylesheet" href="css/style.css">
</head>

<body>
  <a class="skip-link" href="#contenu">Aller au contenu principal</a>

  <!-- =======================================================
       EN-TÊTE (identique sur toutes les pages)
       ======================================================= -->
  <header class="header">
    <div class="container header__inner">
      <a class="logo" href="index.php">APPSTORE<span>.</span></a>

      <nav class="nav" aria-label="Navigation principale">
        <ul class="nav__list">
          <li><a href="index.php" aria-current="page">Accueil</a></li>
          <li><a href="catalogue.php">Catalogue</a></li>
          <li><a href="contact.php">Contact</a></li>
          <?php if (!empty($_SESSION['client_id'])): ?>
            <li><a href="commandes.php">Mes commandes</a></li>
          <?php endif; ?>
        </ul>
      </nav>

      <div class="header__actions">
        <a class="icon-btn" href="profil.php" data-lien-compte aria-label="Espace client" title="Espace client"><svg
            width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg></a>
        <button class="icon-btn" type="button" data-ouvrir-tiroir aria-haspopup="dialog" aria-label="Ouvrir le panier">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
          <span class="badge" data-badge-panier hidden>0</span>
        </button>
        <button class="icon-btn" type="button" id="menu-btn" data-ouvrir-menu aria-expanded="false"
          aria-controls="menu-mobile" aria-label="Ouvrir le menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main id="contenu">
    <!--  HÉRO (landing) — la promesse de la plateforme, avec
       appel à l'inscription et accès à un catalogue complet. -->
    <section class="hero hero--showcase" aria-labelledby="titre-hero">
      <div class="container hero__inner">
        <p class="hero__eyebrow">Électronique · Paiement à la livraison</p>
        <h1 class="hero__title" id="titre-hero">
          La tech essentielle,<br />livrée chez vous.
        </h1>
        <p class="hero__text">
          Casques, ordinateurs et accessoires sélectionnés pour durer.
          Livraison en 24 – 48 h partout en Côte d'Ivoire, réglée en espèces
          à la réception.
        </p>
        <div class="hero__cta">
          <a class="btn btn--primary hero__btn" href="catalogue.php">Voir le catalogue</a>
          <a class="btn btn--ghost hero__btn-ghost" href="#bloc-promo-video">Voir la démo</a>
        </div>
        <p class="hero__note" id="hero-notif-compte" hidden></p>

        <div class="hero__showcase">
          <span class="hero__tag hero__tag--audio">Audio</span>
          <span class="hero__tag hero__tag--gaming">Gaming</span>
          <span class="hero__tag hero__tag--info">Informatique</span>
          <div class="hero__fan" id="hero-fan" role="group" aria-label="Sélection de produits APPSTORE"></div>
        </div>
      </div>
    </section>

    <div class="container">
      <div class="strip">
        <p class="strip__item">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path
              d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1 1 0 0 1 1.52 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          <span><strong>Paiement à la livraison</strong>Réglez en espèces à la réception</span>
        </p>
        <p class="strip__item">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
            <path d="M15 18H9" />
            <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35a1 1 0 0 0-.78-.38H14" />
            <circle cx="17" cy="18" r="2" />
            <circle cx="7" cy="18" r="2" />
          </svg>
          <span><strong>Livraison 24 – 48 h</strong>Abidjan et villes environnantes</span>
        </p>
        <p class="strip__item">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 14v-3a9 9 0 0 1 18 0v3" />
            <path
              d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
          </svg>
          <span><strong>Support 7 j / 7</strong>Une question ? Contactez-nous</span>
        </p>
      </div>

      <!-- =====================================================
         UNIVERS — les 4 familles de produits ; chaque carte
         mène au catalogue pré-filtré (catalogue.php?cat=…).
         ===================================================== -->
      <section class="container univers" aria-labelledby="titre-univers">
        <div class="section-head">
          <div>
            <h2 id="titre-univers">Nos univers</h2>
            <p>
              Quatre familles de produits, une même promesse : commander sans
              avancer d'argent.
            </p>
          </div>
        </div>
        <div class="univers__grid" id="univers-grille"></div>
      </section>

      <!-- =====================================================
         VEDETTES — quelques produits choisis ; le bouton amène
         vers la page catalogue complète (recherche + filtres).
         ===================================================== -->
      <section class="container accueil-vedette" aria-labelledby="titre-vedette">
        <div class="section-head">
          <div>
            <h2 id="titre-vedette">Le meilleur de notre catalogue</h2>
          </div>
          <p id="compte-vedette" class="num" style="color: var(--clr-muted); font-size: 0.9rem"></p>
        </div>
        <div class="product-grid" id="vedette-grille"></div>
        <div class="section-foot">
          <a class="btn btn--outline" href="catalogue.php" id="apprecie-cta-tout">Voir tout le catalogue</a>
        </div>
      </section>

      <!-- =====================================================
         VIDÉO DE PROMOTION — lecteur optimisé.
         ===================================================== -->
      <section class="container promo" aria-labelledby="titre-promo">
        <div class="section-head">
          <div>
            <h2 id="titre-promo">APPSTORE en vidéo</h2>
            <p>
              Une visite guidée : commander, payer à la livraison, suivre son
              colis.
            </p>
          </div>
        </div>
        <div class="promo-video" id="bloc-promo-video">
          <video id="promo-video" preload="none" playsinline muted width="1280" height="720"
            poster="assets/videos/promo-apercu.jpg" aria-label="Vidéo de présentation APPSTORE, 30 secondes"
            data-mobile-src="assets/videos/promo-540.mp4">
            <source src="assets/videos/promo.mp4" type="video/mp4">
            Votre navigateur ne prend pas en charge la vidéo HTML5.
          </video>
          <button class="promo-video__lancer" type="button" id="promo-lancer"
            aria-label="Voir la démo · 30 s · avec son — vidéo de présentation APPSTORE">
            <span class="promo-video__play" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5.14v13.72a1 1 0 0 0 1.5.87l11-6.86a1 1 0 0 0 0-1.74l-11-6.86A1 1 0 0 0 8 5.14z" />
              </svg>
            </span>
            <span class="promo-video__legende">Voir la démo</span>
            <span class="promo-video__meta">30 s · avec son</span>
          </button>
          <button class="promo-video__son" type="button" id="promo-son" hidden aria-label="Activer le son de la vidéo">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
              stroke-linejoin="round" aria-hidden="true">
              <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"></path>
              <path d="m16 9 5 6"></path>
              <path d="m21 9-5 6"></path>
            </svg>
            <span>Activer le son</span>
          </button>
        </div>
      </section>

      <!-- =====================================================
         APPEL À L'INSCRIPTION — pour les visiteurs non
         connectés : création de compte + accès catalogue.
         ===================================================== -->
      <section class="container" aria-labelledby="titre-cta">
        <div class="cta-band">
          <div class="cta-band__texte">
            <h2 class="cta-band__titre" id="titre-cta">Un compte pour suivre vos commandes</h2>
            <p>
              Créez votre compte pour retrouver vos commandes et vos adresses.
              Le paiement se fait à la livraison, sans frais d'avance.
            </p>
          </div>
          <div class="cta-band__actions" id="cta-band-actions">
            <a class="btn btn--blanc" href="connexion.php">
              <?= empty($_SESSION['client_id']) ? 'Créer mon compte' : 'Mon espace client' ?>
            </a>
            <a class="btn btn--contour-blanc" href="catalogue.php">Voir le catalogue</a>
          </div>
        </div>
      </section>
    </div>
  </main>

  <!-- =======================================================
       PIED DE PAGE (identique sur toutes les pages)
       ======================================================= -->
  <footer class="footer" data-footer-role="public">
    <div class="container">
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="logo" href="index.php" style="color:#fff;">APPSTORE<span>.</span></a>
          <p>Boutique en ligne d'électronique et de matériel informatique. Commandez simplement, payez à la livraison.
          </p>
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
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique · Synchronisé MySQL</p>
    </div>
  </footer>

  <script>
    window.PRODUITS_BDD = <?= json_encode($produitsFormates, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
    window.SESSION_CLIENT = <?= json_encode([
        'connecte' => !empty($_SESSION['client_id']),
        'nom'      => (string) ($_SESSION['nom'] ?? $_SESSION['client_nom'] ?? ''),
    ], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/data.js" defer></script>
  <script src="js/ui.js" defer></script>
  <script src="js/accueil.js" defer></script>
</body>

</html>

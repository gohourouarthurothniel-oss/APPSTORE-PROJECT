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
        'id'          => (int) ($row['Id_Produit'] ?? 0),
        'nom'         => (string) ($row['Nom_Produit'] ?? ''),
        'categorie'   => (string) ($row['Categorie_Produit'] ?? ''),
        'description' => (string) ($row['Description_Produit'] ?? ''),
        'image'       => (string) ($row['Image_Produit'] ?? ''),
        'stock'       => (int) ($row['Stock_Produit'] ?? 0),
        'seuilAlerte' => (int) ($row['SeuilAlerte_Produit'] ?? 5),
        'prix'        => (int) ($row['PrixUnitaire_Produit'] ?? 0),
    ];
}, $produitsBDD);

$clientPrefill = [
    'connecte' => !empty($_SESSION['client_id']),
    'nom'      => (string) ($_SESSION['nom'] ?? $_SESSION['client_nom'] ?? ''),
    'contact'  => (string) ($_SESSION['contact'] ?? $_SESSION['client_contact'] ?? ''),
    'ville'    => (string) ($_SESSION['residence'] ?? $_SESSION['client_ville'] ?? ''),
    'adresse'  => (string) ($_SESSION['adresse'] ?? $_SESSION['client_adresse'] ?? ''),
];
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Valider ma commande — APPSTORE</title>
  <meta name="description" content="Finalisez votre commande : adresse de livraison et paiement à la livraison, avec récapitulatif détaillé.">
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
      <header class="page-head">
        <div>
          <h1>Finaliser ma commande</h1>
          <p>Vérifiez vos informations de livraison avant de confirmer.</p>
        </div>
      </header>

      <ol class="stepper" aria-label="Étapes de la commande" id="etapes" tabindex="0">
        <li aria-current="step"><span class="stepper__dot num">1</span> Panier</li>
        <li><span class="stepper__dot num">2</span> Livraison</li>
        <li><span class="stepper__dot num">3</span> Confirmation</li>
      </ol>

      <div class="checkout" id="vue-commande">
        <form class="form-card" id="form-commande" novalidate method="POST" action="api/passer_commande.php">
          <h2>Adresse de livraison</h2>

          <div class="field">
            <label for="nom">Nom complet</label>
            <input id="nom" aria-describedby="erreur-nom" name="nom" type="text" autocomplete="name" required
                   value="<?= htmlspecialchars($clientPrefill['nom'], ENT_QUOTES, 'UTF-8') ?>"
                   placeholder="Ex. Koffi Jean-Eudes">
            <p class="error-msg" role="alert" id="erreur-nom"></p>
          </div>

          <div class="form-row">
            <div class="field">
              <label for="contact">Contact (téléphone)</label>
              <input id="contact" aria-describedby="erreur-contact" name="contact" type="tel" inputmode="tel" autocomplete="tel" required
                     value="<?= htmlspecialchars($clientPrefill['contact'], ENT_QUOTES, 'UTF-8') ?>"
                     placeholder="Ex. +225 07 07 07 07 07" spellcheck="false">
              <p class="error-msg" role="alert" id="erreur-contact"></p>
            </div>
            <div class="field">
              <label for="ville">Ville / Commune</label>
              <input id="ville" aria-describedby="erreur-ville" name="ville" type="text" autocomplete="address-level2" required
                     value="<?= htmlspecialchars($clientPrefill['ville'], ENT_QUOTES, 'UTF-8') ?>"
                     placeholder="Ex. Yamoussoukro / Cocody">
              <p class="error-msg" role="alert" id="erreur-ville"></p>
            </div>
          </div>

          <div class="field">
            <label for="adresse">Adresse de livraison</label>
            <textarea id="adresse" aria-describedby="erreur-adresse" name="adresse" autocomplete="street-address" required
                      placeholder="Ex. Quartier Dioulakro, rue principale, repère pharmacie"><?= htmlspecialchars($clientPrefill['adresse'], ENT_QUOTES, 'UTF-8') ?></textarea>
            <p class="hint">Décrivez votre quartier et donnez un repère facile à trouver pour le livreur.</p>
            <p class="error-msg" role="alert" id="erreur-adresse"></p>
          </div>

          <p class="pay-note">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1 1 0 0 1 1.52 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
            Paiement à la livraison uniquement — vous réglez en espèces à la réception de votre commande.
          </p>

          <div class="form-actions">
            <button class="btn btn--primary" type="submit" id="btn-confirmer">Confirmer la commande</button>
            <a class="btn btn--ghost" href="panier.php">Retour au panier</a>
          </div>
        </form>

        <aside class="cart-summary checkout__recap" id="recap-commande" aria-label="Récapitulatif de la commande"></aside>
      </div>

      <div class="checkout checkout--full" id="vue-confirmation" hidden></div>

      <div class="empty" id="commande-vide" hidden>
        <strong>Aucune commande à valider</strong>
        <p>Votre panier est vide. Ajoutez d'abord des produits au panier, puis revenez valider votre commande.</p>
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
    window.CLIENT_SESSION = <?= json_encode($clientPrefill, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/commande.js" defer></script>
</body>
</html>
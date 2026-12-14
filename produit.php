<?php
declare(strict_types=1);

session_start();
require_once __DIR__ . '/backend/config.php';

$pdoConn = null;
foreach (['db', 'pdo', 'conn', 'connexion', 'bdd'] as $varName) {
    if (isset($$varName) && $$varName instanceof PDO) {
        $pdoConn = $$varName;
        break;
    }
}

$idProduit = isset($_GET['id']) ? (int) $_GET['id'] : 0;
$slugParam = trim((string) ($_GET['slug'] ?? ''));

function normaliserCategorieSlug(string $categorie): string
{
    $c = strtolower(trim($categorie));
    $conv = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $c);
    if ($conv !== false && $conv !== '') {
        $c = $conv;
    }
    $c = preg_replace('/[^a-z0-9]+/', '-', $c) ?? $c;
    return trim($c, '-');
}

function formaterProduitAppstore(array $row): array
{
    $id = (int) ($row['Id_Produit'] ?? $row['id_produit'] ?? $row['Id'] ?? $row['id'] ?? 0);
    $nom = (string) ($row['Nom_Produit'] ?? $row['nom_produit'] ?? $row['Nom'] ?? $row['nom'] ?? 'Produit');
    $categorie = (string) (
        $row['Categorie_Produit']
        ?? $row['Categorie']
        ?? $row['categorie']
        ?? $row['Nom_Categorie']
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
    $seuil = (int) ($row['SeuilAlerte_Produit'] ?? $row['seuilAlerte'] ?? 5);
    $image = (string) (
        $row['Image_Produit']
        ?? $row['Image_URL']
        ?? $row['image_url']
        ?? $row['Image']
        ?? $row['image']
        ?? ''
    );
    $actif = isset($row['Actif']) ? (int) $row['Actif'] : (isset($row['actif']) ? (int) $row['actif'] : 1);

    return [
        'id'            => $id,
        'id_produit'    => $id,
        'nom'           => $nom,
        'nom_produit'   => $nom,
        'categorie'     => $categorie,
        'categorieSlug' => normaliserCategorieSlug($categorie),
        'description'   => $description,
        'prix'          => $prix,
        'prixUnitaire'  => $prix,
        'stock'         => $stock,
        'quantiteStock' => $stock,
        'seuilAlerte'   => $seuil,
        'image'         => $image,
        'imageUrl'      => $image,
        'actif'         => $actif,
    ];
}

function trouverTableProduit(PDO $pdo): ?string
{
    foreach (['produit', 'produits'] as $table) {
        try {
            $stmt = $pdo->query("SELECT * FROM `{$table}` LIMIT 1");
            if ($stmt !== false) {
                return $table;
            }
        } catch (Throwable) {
            // Essayer la table suivante
        }
    }
    return null;
}

function colonneIdProduit(array $sampleRow): string
{
    foreach (['Id_Produit', 'id_produit', 'Id', 'id'] as $col) {
        if (array_key_exists($col, $sampleRow)) {
            return $col;
        }
    }
    return 'Id_Produit';
}

$produitData = null;
$similairesData = [];
$produitsTous = [];
$debugErreur = '';

try {
    if (!$pdoConn) {
        throw new RuntimeException('Aucune instance PDO trouvée dans backend/config.php.');
    }

    $tableProduit = trouverTableProduit($pdoConn);
    if (!$tableProduit) {
        throw new RuntimeException('Table produit introuvable dans la base connectée.');
    }

    $stmtSample = $pdoConn->query("SELECT * FROM `{$tableProduit}` LIMIT 1");
    $sampleRow = $stmtSample ? $stmtSample->fetch(PDO::FETCH_ASSOC) : false;

    if (!$sampleRow) {
        throw new RuntimeException("La table `{$tableProduit}` est vide.");
    }

    $colId = colonneIdProduit($sampleRow);
    $foundRow = false;

    if ($idProduit > 0) {
        $stmt = $pdoConn->prepare("SELECT * FROM `{$tableProduit}` WHERE `{$colId}` = :id LIMIT 1");
        $stmt->bindValue(':id', $idProduit, PDO::PARAM_INT);
        $stmt->execute();
        $foundRow = $stmt->fetch(PDO::FETCH_ASSOC);
    } elseif ($slugParam !== '') {
        $stmtAll = $pdoConn->query("SELECT * FROM `{$tableProduit}` ORDER BY `{$colId}` ASC");
        $allRows = $stmtAll ? $stmtAll->fetchAll(PDO::FETCH_ASSOC) : [];
        foreach ($allRows as $r) {
            $item = formaterProduitAppstore($r);
            if (normaliserCategorieSlug($item['nom']) === strtolower($slugParam)) {
                $foundRow = $r;
                break;
            }
        }
    } else {
        $stmtFirst = $pdoConn->query("SELECT * FROM `{$tableProduit}` ORDER BY `{$colId}` ASC LIMIT 1");
        $foundRow = $stmtFirst ? $stmtFirst->fetch(PDO::FETCH_ASSOC) : false;
    }

    if ($foundRow) {
        $produitData = formaterProduitAppstore($foundRow);

        $stmtSim = $pdoConn->prepare(
            "SELECT * FROM `{$tableProduit}`
             WHERE `{$colId}` <> :id
             ORDER BY `{$colId}` DESC
             LIMIT 4"
        );
        $stmtSim->bindValue(':id', (int) $produitData['id'], PDO::PARAM_INT);
        $stmtSim->execute();
        $simRows = $stmtSim->fetchAll(PDO::FETCH_ASSOC) ?: [];

        foreach ($simRows as $sRow) {
            $similairesData[] = formaterProduitAppstore($sRow);
        }

        // Catalogue complet : nécessaire au panier local (badge, totaux).
        $stmtTous = $pdoConn->query("SELECT * FROM `{$tableProduit}` ORDER BY `{$colId}` ASC");
        $tousRows = $stmtTous ? $stmtTous->fetchAll(PDO::FETCH_ASSOC) : [];
        foreach ($tousRows as $tRow) {
            $produitsTous[] = formaterProduitAppstore($tRow);
        }
    }
} catch (Throwable $e) {
    $debugErreur = $e->getMessage();
    $produitData = null;
    $similairesData = [];
}

$titrePage = $produitData
    ? htmlspecialchars($produitData['nom'], ENT_QUOTES, 'UTF-8') . ' — APPSTORE'
    : 'Produit introuvable — APPSTORE';
?>
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= $titrePage ?></title>
  <meta name="description" content="Fiche produit détaillée : description, stock disponible, prix en francs CFA et ajout au panier.">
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
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
        </a>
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
      <h1 class="visually-hidden" id="titre-produit">
        <?= $produitData ? htmlspecialchars($produitData['nom'], ENT_QUOTES, 'UTF-8') : 'Fiche produit' ?>
      </h1>
    </div>
    <div class="container">
      <nav class="breadcrumb" aria-label="Fil d'Ariane">
        <ol style="list-style:none;padding:0;display:flex;flex-wrap:wrap;">
          <li><a href="index.php">Accueil</a></li>
          <li><a href="catalogue.php">Catalogue</a></li>
          <li id="fil-categorie"><?= $produitData ? htmlspecialchars($produitData['categorie'], ENT_QUOTES, 'UTF-8') : 'Produit' ?></li>
        </ol>
      </nav>

      <!-- La fiche est rendue par js/produit.js à partir de window.PRODUIT_BDD -->
      <article class="pdp" id="fiche-produit" aria-live="polite"></article>

      <section id="similaires" hidden aria-labelledby="titre-similaires">
        <div class="section-head">
          <h2 id="titre-similaires">Vous aimerez aussi</h2>
        </div>
        <div class="product-grid" id="grille-similaires"></div>
      </section>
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
      <p class="footer__legal">© 2026 APPSTORE — Projet étudiant L2 Informatique · Synchronisé MySQL</p>
    </div>
  </footer>

  <?php if ($debugErreur !== ''): ?>
  <!-- DEBUG PRODUIT.PHP: <?= htmlspecialchars($debugErreur, ENT_QUOTES, 'UTF-8') ?> -->
  <?php endif; ?>
  <script>
    window.PRODUIT_BDD = <?= json_encode($produitData, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
    window.PRODUITS_SIMILAIRES_BDD = <?= json_encode($similairesData, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
    window.PRODUITS_BDD = <?= json_encode($produitsTous, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
    window.PRODUIT_DEBUG_ERR = <?= json_encode($debugErreur, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
  </script>
  <script src="js/ui.js" defer></script>
  <script src="js/produit.js" defer></script>
</body>
</html>
-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Hôte : 127.0.0.1:3306
-- Généré le : jeu. 10 déc. 2026 à 08:58
-- Version du serveur : 8.4.7
-- Version de PHP : 8.5.0

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

--
-- Base de données : `appstore`
-- La collation est imposée pour rester cohérente avec les tables
-- et les paramètres des procédures stockées (utf8mb4_unicode_ci).
--
CREATE DATABASE IF NOT EXISTS `appstore`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE `appstore`;

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci */;

--
-- Base de données : `appstore`
--

DELIMITER $$
--
-- Procédures
--
DROP PROCEDURE IF EXISTS `sp_ajouter_produit`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_ajouter_produit` (IN `p_nom` VARCHAR(150), IN `p_categorie` VARCHAR(100), IN `p_description` TEXT, IN `p_image` VARCHAR(255), IN `p_stock` INT, IN `p_seuil` INT, IN `p_prix` INT)   BEGIN
    IF TRIM(COALESCE(p_nom, '')) = '' OR TRIM(COALESCE(p_categorie, '')) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le nom et la catégorie sont obligatoires.';
    END IF;

    IF p_prix IS NULL OR p_prix <= 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le prix doit être supérieur à 0.';
    END IF;

    IF p_stock IS NULL OR p_stock < 0 OR p_seuil IS NULL OR p_seuil < 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le stock et le seuil ne peuvent pas être négatifs.';
    END IF;

    INSERT INTO produit (Nom_Produit, Categorie_Produit, Description_Produit,
                         Image_Produit, Stock_Produit, SeuilAlerte_Produit,
                         PrixUnitaire_Produit)
    VALUES (p_nom, p_categorie, p_description,
            p_image, p_stock, p_seuil, p_prix);

    SELECT LAST_INSERT_ID() AS Id_Produit;
END$$

DROP PROCEDURE IF EXISTS `sp_annuler_commande`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_annuler_commande` (IN `p_id_commande` INT, IN `p_acteur` VARCHAR(10), IN `p_id_client` INT)   BEGIN
    DECLARE v_statut    VARCHAR(20) DEFAULT NULL;
    DECLARE v_id_client INT DEFAULT NULL;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_acteur NOT IN ('client', 'admin') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Acteur inconnu (client ou admin).';
    END IF;

    START TRANSACTION;

    -- FOR UPDATE verrouille la commande le temps de la transaction
    SELECT Statut_Commande, Id_Client INTO v_statut, v_id_client
    FROM commande
    WHERE Id_Commande = p_id_commande
    FOR UPDATE;

    IF v_statut IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Commande introuvable.';
    END IF;

    IF p_acteur = 'client'
       AND (p_id_client IS NULL OR p_id_client <> v_id_client) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cette commande ne vous appartient pas.';
    END IF;

    IF p_acteur = 'client' AND v_statut <> 'en_attente' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Annulation impossible : commande plus en attente.';
    END IF;

    IF v_statut IN ('livree', 'annulee') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cette commande est déjà livrée ou annulée.';
    END IF;

    -- On remet les quantités en stock
    UPDATE produit p
    JOIN ligne_commande lc ON lc.Id_Produit = p.Id_Produit
    SET p.Stock_Produit = p.Stock_Produit + lc.Quantite_LigneCommande
    WHERE lc.Id_Commande = p_id_commande;

    UPDATE commande
    SET Statut_Commande = 'annulee'
    WHERE Id_Commande = p_id_commande;

    COMMIT;

    SELECT Id_Commande, Statut_Commande
    FROM commande
    WHERE Id_Commande = p_id_commande;
END$$

DROP PROCEDURE IF EXISTS `sp_changer_mdp`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_changer_mdp` (IN `p_role` VARCHAR(10), IN `p_email` VARCHAR(190), IN `p_mdp_hash` VARCHAR(255))   BEGIN
    -- Si l'e'mail n'existe pas, on ne dit rien (on ne révèle pas qui a un compte)
    IF p_role = 'client' THEN
        UPDATE client SET Mdp_Client = p_mdp_hash
        WHERE Email_Client = p_email;
    ELSEIF p_role = 'admin' THEN
        UPDATE administrateur SET Mdp_Admin = p_mdp_hash
        WHERE Email_Admin = p_email;
    ELSEIF p_role = 'livreur' THEN
        UPDATE livreur SET Mdp_Livreur = p_mdp_hash
        WHERE Email_Livreur = p_email;
    ELSE
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Rôle inconnu (client, admin ou livreur).';
    END IF;
END$$

DROP PROCEDURE IF EXISTS `sp_commandes_du_livreur`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_commandes_du_livreur` (IN `p_id_livreur` INT, IN `p_statut` VARCHAR(20))   BEGIN
    SELECT c.Id_Commande, c.Date_Commande, c.Statut_Commande,
           c.PrixTotal_Commande AS Montant_A_Encaisser,
           c.AdresseLivraison_Commande,
           cl.Nom_Complet AS Nom_Client, cl.Contact_Client
    FROM commande c
    JOIN client cl ON cl.Id_Client = c.Id_Client
    WHERE c.Id_Livreur = p_id_livreur
      AND (p_statut IS NULL OR p_statut = '' OR c.Statut_Commande = p_statut)
    ORDER BY c.Date_Commande DESC, c.Id_Commande DESC;
END$$

DROP PROCEDURE IF EXISTS `sp_connexion_admin`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_connexion_admin` (IN `p_email` VARCHAR(190))   BEGIN
    SELECT Id_Admin, NomComplet_Admin, Email_Admin, Mdp_Admin
    FROM administrateur
    WHERE Email_Admin = p_email;
END$$

DROP PROCEDURE IF EXISTS `sp_connexion_client`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_connexion_client` (IN `p_email` VARCHAR(190))   BEGIN
    SELECT Id_Client, Nom_Complet, Email_Client, Mdp_Client
    FROM client
    WHERE Email_Client = p_email;
END$$

DROP PROCEDURE IF EXISTS `sp_connexion_livreur`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_connexion_livreur` (IN `p_email` VARCHAR(190))   BEGIN
    SELECT Id_Livreur, NomComplet_Livreur, Email_Livreur, Mdp_Livreur
    FROM livreur
    WHERE Email_Livreur = p_email
      AND Actif = 1;
END$$

DROP PROCEDURE IF EXISTS `sp_creer_livreur`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_creer_livreur` (IN `p_nom` VARCHAR(150), IN `p_email` VARCHAR(190), IN `p_localisation` VARCHAR(255), IN `p_mdp_hash` VARCHAR(255), IN `p_cni` VARCHAR(50), IN `p_cle` VARCHAR(100), IN `p_description` TEXT, IN `p_niveau_etude` VARCHAR(100), IN `p_profession` VARCHAR(100), IN `p_contact` VARCHAR(20))   BEGIN
    IF TRIM(COALESCE(p_nom, '')) = '' OR TRIM(COALESCE(p_email, '')) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le nom et l''e-mail sont obligatoires.';
    END IF;

    IF TRIM(COALESCE(p_cni, '')) = '' OR TRIM(COALESCE(p_cle, '')) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le numéro de CNI et la clé sont obligatoires.';
    END IF;

    IF EXISTS (SELECT 1 FROM livreur WHERE Email_Livreur = p_email) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cette adresse e-mail est déjà utilisée.';
    END IF;

    INSERT INTO livreur (NomComplet_Livreur, Email_Livreur, Localisation_Livreur,
                         Mdp_Livreur, NumeroCNI_Livreur, Description_Livreur,
                         NiveauEtude_Livreur, Profession_Livreur,
                         Contact_Livreur, Actif)
    VALUES (p_nom, p_email, p_localisation,
            p_mdp_hash, AES_ENCRYPT(p_cni, p_cle), p_description,
            p_niveau_etude, p_profession,
            p_contact, 1);

    SELECT LAST_INSERT_ID() AS Id_Livreur;
END$$

DROP PROCEDURE IF EXISTS `sp_desactiver_livreur`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_desactiver_livreur` (IN `p_id_livreur` INT)   BEGIN
    IF NOT EXISTS (SELECT 1 FROM livreur WHERE Id_Livreur = p_id_livreur) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Livreur introuvable.';
    END IF;

    IF EXISTS (SELECT 1 FROM commande
               WHERE Id_Livreur = p_id_livreur
                 AND Statut_Commande = 'en_cours') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Impossible : ce livreur a des commandes en cours.';
    END IF;

    UPDATE livreur SET Actif = 0 WHERE Id_Livreur = p_id_livreur;

    SELECT Id_Livreur, NomComplet_Livreur, Actif
    FROM livreur
    WHERE Id_Livreur = p_id_livreur;
END$$

DROP PROCEDURE IF EXISTS `sp_detail_commande`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_detail_commande` (IN `p_id_commande` INT, IN `p_id_client` INT)   BEGIN
    SELECT c.Id_Commande, c.Date_Commande, c.PrixTotal_Commande,
           c.Statut_Commande, c.AdresseLivraison_Commande,
           cl.Nom_Complet AS Nom_Client, cl.Contact_Client,
           l.NomComplet_Livreur AS Nom_Livreur, l.Contact_Livreur
    FROM commande c
    JOIN client cl ON cl.Id_Client = c.Id_Client
    LEFT JOIN livreur l ON l.Id_Livreur = c.Id_Livreur
    WHERE c.Id_Commande = p_id_commande
      AND (p_id_client IS NULL OR c.Id_Client = p_id_client);
END$$

DROP PROCEDURE IF EXISTS `sp_detail_livraison`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_detail_livraison` (IN `p_id_livreur` INT, IN `p_id_commande` INT)   BEGIN
    SELECT c.Id_Commande, c.Date_Commande, c.Statut_Commande,
           c.PrixTotal_Commande AS Montant_A_Encaisser,
           c.AdresseLivraison_Commande,
           cl.Nom_Complet AS Nom_Client, cl.Contact_Client
    FROM commande c
    JOIN client cl ON cl.Id_Client = c.Id_Client
    WHERE c.Id_Commande = p_id_commande
      AND c.Id_Livreur  = p_id_livreur;
END$$

DROP PROCEDURE IF EXISTS `sp_detail_livreur`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_detail_livreur` (IN `p_id_livreur` INT, IN `p_cle` VARCHAR(100))   BEGIN
    SELECT Id_Livreur, NomComplet_Livreur, Email_Livreur, Localisation_Livreur,
           CONVERT(AES_DECRYPT(NumeroCNI_Livreur, p_cle) USING utf8mb4)
               AS NumeroCNI_Livreur,
           Description_Livreur, NiveauEtude_Livreur, Profession_Livreur,
           Contact_Livreur, Actif
    FROM livreur
    WHERE Id_Livreur = p_id_livreur;
END$$

DROP PROCEDURE IF EXISTS `sp_detail_produit`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_detail_produit` (IN `p_id_produit` INT)   BEGIN
    SELECT Id_Produit, Nom_Produit, Categorie_Produit, Description_Produit,
           Image_Produit, PrixUnitaire_Produit, Stock_Produit,
           CASE WHEN Stock_Produit > 0
                THEN 'Disponible' ELSE 'Rupture de stock' END AS Disponibilite
    FROM produit
    WHERE Id_Produit = p_id_produit;
END$$

DROP PROCEDURE IF EXISTS `sp_envoyer_message`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_envoyer_message` (IN `p_nom` VARCHAR(150), IN `p_email` VARCHAR(190), IN `p_sujet` VARCHAR(150), IN `p_message` TEXT)   BEGIN
    IF TRIM(COALESCE(p_nom, '')) = '' OR TRIM(COALESCE(p_sujet, '')) = ''
       OR TRIM(COALESCE(p_message, '')) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le nom, le sujet et le message sont obligatoires.';
    END IF;

    IF p_email IS NULL OR p_email NOT LIKE '%_@_%' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Adresse e-mail invalide.';
    END IF;

    INSERT INTO message_contact (Nom, Email, Sujet, Message)
    VALUES (p_nom, p_email, p_sujet, p_message);

    SELECT LAST_INSERT_ID() AS Id_Message;
END$$

DROP PROCEDURE IF EXISTS `sp_inscrire_client`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_inscrire_client` (IN `p_nom` VARCHAR(150), IN `p_date_naissance` DATE, IN `p_email` VARCHAR(190), IN `p_localisation` VARCHAR(255), IN `p_contact` VARCHAR(20), IN `p_mdp_hash` VARCHAR(255))   BEGIN
    IF TRIM(COALESCE(p_nom, '')) = '' OR TRIM(COALESCE(p_email, '')) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le nom et l''e-mail sont obligatoires.';
    END IF;

    IF EXISTS (SELECT 1 FROM client WHERE Email_Client = p_email) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cette adresse e-mail est déjà utilisée.';
    END IF;

    INSERT INTO client (Nom_Complet, Date_Naissance_Client, Email_Client,
                        Localisation_Client, Contact_Client, Mdp_Client)
    VALUES (p_nom, p_date_naissance, p_email,
            p_localisation, p_contact, p_mdp_hash);

    SELECT LAST_INSERT_ID() AS Id_Client;
END$$

DROP PROCEDURE IF EXISTS `sp_lignes_commande`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_lignes_commande` (IN `p_id_commande` INT, IN `p_id_client` INT)   BEGIN
    SELECT lc.Id_LigneCommande, lc.Id_Produit, pr.Nom_Produit, pr.Image_Produit,
           lc.Quantite_LigneCommande, lc.Prix_UnitaireAchat,
           lc.PrixTotal_LigneCommande
    FROM ligne_commande lc
    JOIN commande c  ON c.Id_Commande = lc.Id_Commande
    JOIN produit  pr ON pr.Id_Produit = lc.Id_Produit
    WHERE lc.Id_Commande = p_id_commande
      AND (p_id_client IS NULL OR c.Id_Client = p_id_client)
    ORDER BY lc.Id_LigneCommande;
END$$

DROP PROCEDURE IF EXISTS `sp_lister_categories`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_lister_categories` ()   BEGIN
    SELECT DISTINCT Categorie_Produit
    FROM produit
    ORDER BY Categorie_Produit;
END$$

DROP PROCEDURE IF EXISTS `sp_lister_produits`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_lister_produits` (IN `p_categorie` VARCHAR(100), IN `p_recherche` VARCHAR(150))   BEGIN
    SELECT Id_Produit, Nom_Produit, Categorie_Produit, Image_Produit,
           PrixUnitaire_Produit, Stock_Produit,
           CASE WHEN Stock_Produit > 0
                THEN 'Disponible' ELSE 'Rupture de stock' END AS Disponibilite
    FROM produit
    WHERE (p_categorie IS NULL OR p_categorie = ''
           OR Categorie_Produit = p_categorie)
      AND (p_recherche IS NULL OR p_recherche = ''
           OR Nom_Produit LIKE CONCAT('%', p_recherche, '%'))
    ORDER BY Nom_Produit;
END$$

DROP PROCEDURE IF EXISTS `sp_liste_commandes`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_liste_commandes` (IN `p_statut` VARCHAR(20))   BEGIN
    SELECT c.Id_Commande, c.Date_Commande, c.PrixTotal_Commande,
           c.Statut_Commande, cl.Nom_Complet AS Nom_Client,
           l.NomComplet_Livreur AS Nom_Livreur
    FROM commande c
    JOIN client cl ON cl.Id_Client = c.Id_Client
    LEFT JOIN livreur l ON l.Id_Livreur = c.Id_Livreur
    WHERE p_statut IS NULL OR p_statut = '' OR c.Statut_Commande = p_statut
    ORDER BY c.Date_Commande DESC, c.Id_Commande DESC;
END$$

DROP PROCEDURE IF EXISTS `sp_liste_livreurs`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_liste_livreurs` (IN `p_actifs_seulement` TINYINT)   BEGIN
    SELECT l.Id_Livreur, l.NomComplet_Livreur, l.Email_Livreur,
           l.Localisation_Livreur, l.Contact_Livreur, l.Profession_Livreur,
           l.NiveauEtude_Livreur, l.Description_Livreur, l.Actif,
           (SELECT COUNT(*)
            FROM commande c
            WHERE c.Id_Livreur = l.Id_Livreur
              AND c.Statut_Commande = 'en_cours') AS Nb_En_Cours,
           (SELECT COUNT(*)
            FROM commande c
            WHERE c.Id_Livreur = l.Id_Livreur
              AND c.Statut_Commande = 'livree') AS Nb_Livrees
    FROM livreur l
    WHERE p_actifs_seulement = 0 OR l.Actif = 1
    ORDER BY l.NomComplet_Livreur;
END$$

DROP PROCEDURE IF EXISTS `sp_liste_messages`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_liste_messages` (IN `p_non_lus_seulement` TINYINT)   BEGIN
    SELECT Id_Message, Nom, Email, Sujet, Message, Date_envoi, Lu
    FROM message_contact
    WHERE p_non_lus_seulement = 0 OR Lu = 0
    ORDER BY Date_envoi DESC, Id_Message DESC;
END$$

DROP PROCEDURE IF EXISTS `sp_maj_stock`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_maj_stock` (IN `p_id_produit` INT, IN `p_nouveau_stock` INT)   BEGIN
    IF NOT EXISTS (SELECT 1 FROM produit WHERE Id_Produit = p_id_produit) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Produit introuvable.';
    END IF;

    IF p_nouveau_stock IS NULL OR p_nouveau_stock < 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le stock ne peut pas être négatif.';
    END IF;

    UPDATE produit
    SET Stock_Produit = p_nouveau_stock
    WHERE Id_Produit = p_id_produit;

    SELECT Id_Produit, Nom_Produit, Stock_Produit
    FROM produit
    WHERE Id_Produit = p_id_produit;
END$$

DROP PROCEDURE IF EXISTS `sp_marquer_livree`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_marquer_livree` (IN `p_id_commande` INT, IN `p_acteur` VARCHAR(10), IN `p_id_livreur` INT)   BEGIN
    DECLARE v_statut     VARCHAR(20) DEFAULT NULL;
    DECLARE v_id_livreur INT DEFAULT NULL;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_acteur NOT IN ('livreur', 'admin') THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Acteur inconnu (livreur ou admin).';
    END IF;

    START TRANSACTION;

    SELECT Statut_Commande, Id_Livreur INTO v_statut, v_id_livreur
    FROM commande
    WHERE Id_Commande = p_id_commande
    FOR UPDATE;

    IF v_statut IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Commande introuvable.';
    END IF;

    IF p_acteur = 'livreur'
       AND (p_id_livreur IS NULL OR v_id_livreur IS NULL
            OR p_id_livreur <> v_id_livreur) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cette commande ne vous est pas attribuée.';
    END IF;

    IF v_statut <> 'en_cours' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Seule une commande en cours peut être livrée.';
    END IF;

    UPDATE commande
    SET Statut_Commande = 'livree'
    WHERE Id_Commande = p_id_commande;

    COMMIT;

    SELECT Id_Commande, Statut_Commande
    FROM commande
    WHERE Id_Commande = p_id_commande;
END$$

DROP PROCEDURE IF EXISTS `sp_marquer_message_lu`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_marquer_message_lu` (IN `p_id_message` INT)   BEGIN
    IF NOT EXISTS (SELECT 1 FROM message_contact
                   WHERE Id_Message = p_id_message) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Message introuvable.';
    END IF;

    UPDATE message_contact SET Lu = 1 WHERE Id_Message = p_id_message;
END$$

DROP PROCEDURE IF EXISTS `sp_mes_commandes`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_mes_commandes` (IN `p_id_client` INT)   BEGIN
    SELECT Id_Commande, Date_Commande, PrixTotal_Commande, Statut_Commande
    FROM commande
    WHERE Id_Client = p_id_client
    ORDER BY Date_Commande DESC, Id_Commande DESC;
END$$

DROP PROCEDURE IF EXISTS `sp_modifier_produit`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modifier_produit` (IN `p_id_produit` INT, IN `p_nom` VARCHAR(150), IN `p_categorie` VARCHAR(100), IN `p_description` TEXT, IN `p_image` VARCHAR(255), IN `p_seuil` INT, IN `p_prix` INT)   BEGIN
    IF NOT EXISTS (SELECT 1 FROM produit WHERE Id_Produit = p_id_produit) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Produit introuvable.';
    END IF;

    IF TRIM(COALESCE(p_nom, '')) = '' OR TRIM(COALESCE(p_categorie, '')) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Le nom et la catégorie sont obligatoires.';
    END IF;

    IF p_prix IS NULL OR p_prix <= 0 OR p_seuil IS NULL OR p_seuil < 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Prix (supérieur à 0) ou seuil (0 ou plus) invalide.';
    END IF;

    UPDATE produit
    SET Nom_Produit          = p_nom,
        Categorie_Produit    = p_categorie,
        Description_Produit  = p_description,
        Image_Produit        = COALESCE(p_image, Image_Produit),
        SeuilAlerte_Produit  = p_seuil,
        PrixUnitaire_Produit = p_prix
    WHERE Id_Produit = p_id_produit;

    SELECT Id_Produit, Nom_Produit, PrixUnitaire_Produit
    FROM produit
    WHERE Id_Produit = p_id_produit;
END$$

DROP PROCEDURE IF EXISTS `sp_modifier_profil_client`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_modifier_profil_client` (IN `p_id_client` INT, IN `p_nom` VARCHAR(150), IN `p_date_naissance` DATE, IN `p_localisation` VARCHAR(255), IN `p_contact` VARCHAR(20))   BEGIN
    IF NOT EXISTS (SELECT 1 FROM client WHERE Id_Client = p_id_client) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Client introuvable.';
    END IF;

    IF TRIM(COALESCE(p_nom, '')) = '' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le nom est obligatoire.';
    END IF;

    UPDATE client
    SET Nom_Complet           = p_nom,
        Date_Naissance_Client = p_date_naissance,
        Localisation_Client   = p_localisation,
        Contact_Client        = p_contact
    WHERE Id_Client = p_id_client;

    SELECT Id_Client, Nom_Complet, Localisation_Client, Contact_Client
    FROM client
    WHERE Id_Client = p_id_client;
END$$

DROP PROCEDURE IF EXISTS `sp_passer_commande`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_passer_commande` (IN `p_id_client` INT, IN `p_adresse` VARCHAR(255), IN `p_panier` JSON)   BEGIN
    DECLARE v_nb_lignes   INT DEFAULT 0;
    DECLARE v_nb_trouves  INT DEFAULT 0;
    DECLARE v_manquants   VARCHAR(500) DEFAULT NULL;
    DECLARE v_msg         VARCHAR(128);
    DECLARE v_id_commande INT DEFAULT 0;
    DECLARE v_total       BIGINT DEFAULT 0;

    -- En cas d'erreur : on annule tout et on renvoie l'erreur à PHP
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        DROP TEMPORARY TABLE IF EXISTS tmp_panier;
        RESIGNAL;
    END;

    -- 1) Vérifications simples
    IF NOT EXISTS (SELECT 1 FROM client WHERE Id_Client = p_id_client) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Client introuvable.';
    END IF;

    IF TRIM(COALESCE(p_adresse, '')) = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'L''adresse de livraison est obligatoire.';
    END IF;

    IF p_panier IS NULL OR JSON_TYPE(p_panier) <> 'ARRAY'
       OR JSON_LENGTH(p_panier) = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le panier est vide.';
    END IF;

    IF EXISTS (SELECT 1
               FROM JSON_TABLE(p_panier, '$[*]' COLUMNS (
                        id_produit INT PATH '$.id_produit',
                        quantite   INT PATH '$.quantite')) AS jt
               WHERE jt.id_produit IS NULL
                  OR jt.quantite IS NULL
                  OR jt.quantite <= 0) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Panier invalide : id_produit et quantite (> 0) requis.';
    END IF;

    START TRANSACTION;

    -- 2) On range le panier dans une table temporaire (un produit = une ligne)
    DROP TEMPORARY TABLE IF EXISTS tmp_panier;
    CREATE TEMPORARY TABLE tmp_panier (
        Id_Produit INT NOT NULL PRIMARY KEY,
        Quantite   INT NOT NULL
    );

    INSERT INTO tmp_panier (Id_Produit, Quantite)
    SELECT jt.id_produit, SUM(jt.quantite)
    FROM JSON_TABLE(p_panier, '$[*]' COLUMNS (
             id_produit INT PATH '$.id_produit',
             quantite   INT PATH '$.quantite')) AS jt
    GROUP BY jt.id_produit;

    -- 3) Tous les produits existent-ils ?
    SELECT COUNT(*) INTO v_nb_lignes FROM tmp_panier;

    SELECT COUNT(*) INTO v_nb_trouves
    FROM tmp_panier t
    JOIN produit p ON p.Id_Produit = t.Id_Produit;

    IF v_nb_trouves <> v_nb_lignes THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un produit du panier n''existe plus.';
    END IF;

    -- 4) RG 6 : la quantité ne doit pas dépasser le stock
    SELECT GROUP_CONCAT(p.Nom_Produit SEPARATOR ', ') INTO v_manquants
    FROM tmp_panier t
    JOIN produit p ON p.Id_Produit = t.Id_Produit
    WHERE p.Stock_Produit < t.Quantite;

    IF v_manquants IS NOT NULL THEN
        SET v_msg = LEFT(CONCAT('Stock insuffisant pour : ', v_manquants), 128);
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
    END IF;

    -- 5) On retire le stock. Le WHERE protège si un autre client vient de
    --    prendre le dernier exemplaire au même moment.
    UPDATE produit p
    JOIN tmp_panier t ON t.Id_Produit = p.Id_Produit
    SET p.Stock_Produit = p.Stock_Produit - t.Quantite
    WHERE p.Stock_Produit >= t.Quantite;

    IF ROW_COUNT() <> v_nb_lignes THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Stock insuffisant, un autre client vient de commander.';
    END IF;

    -- 6) La commande (statut en_attente, total calculé plus bas)
    INSERT INTO commande (PrixTotal_Commande, Statut_Commande,
                          AdresseLivraison_Commande, Id_Client)
    VALUES (0, 'en_attente', p_adresse, p_id_client);

    SET v_id_commande = LAST_INSERT_ID();

    -- 7) Les lignes, avec le prix du catalogue figé à cet instant
    INSERT INTO ligne_commande (Id_Commande, Id_Produit, Quantite_LigneCommande,
                                Prix_UnitaireAchat, PrixTotal_LigneCommande)
    SELECT v_id_commande, p.Id_Produit, t.Quantite,
           p.PrixUnitaire_Produit, p.PrixUnitaire_Produit * t.Quantite
    FROM tmp_panier t
    JOIN produit p ON p.Id_Produit = t.Id_Produit;

    -- 8) Le total est calculé côté serveur
    SELECT SUM(PrixTotal_LigneCommande) INTO v_total
    FROM ligne_commande
    WHERE Id_Commande = v_id_commande;

    UPDATE commande
    SET PrixTotal_Commande = v_total
    WHERE Id_Commande = v_id_commande;

    COMMIT;
    DROP TEMPORARY TABLE IF EXISTS tmp_panier;

    SELECT v_id_commande AS Id_Commande,
           v_total       AS PrixTotal_Commande,
           'en_attente'  AS Statut_Commande;
END$$

DROP PROCEDURE IF EXISTS `sp_produits_sous_seuil`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_produits_sous_seuil` ()   BEGIN
    SELECT Id_Produit, Nom_Produit, Categorie_Produit,
           Stock_Produit, SeuilAlerte_Produit
    FROM produit
    WHERE Stock_Produit <= SeuilAlerte_Produit
    ORDER BY Stock_Produit ASC, Nom_Produit;
END$$

DROP PROCEDURE IF EXISTS `sp_profil_client`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_profil_client` (IN `p_id_client` INT)   BEGIN
    SELECT Id_Client, Nom_Complet, Date_Naissance_Client, Email_Client,
           Localisation_Client, Contact_Client
    FROM client
    WHERE Id_Client = p_id_client;
END$$

DROP PROCEDURE IF EXISTS `sp_reactiver_livreur`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_reactiver_livreur` (IN `p_id_livreur` INT)   BEGIN
    IF NOT EXISTS (SELECT 1 FROM livreur WHERE Id_Livreur = p_id_livreur) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Livreur introuvable.';
    END IF;

    UPDATE livreur SET Actif = 1 WHERE Id_Livreur = p_id_livreur;

    SELECT Id_Livreur, NomComplet_Livreur, Actif
    FROM livreur
    WHERE Id_Livreur = p_id_livreur;
END$$

DROP PROCEDURE IF EXISTS `sp_supprimer_produit`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_supprimer_produit` (IN `p_id_produit` INT)   BEGIN
    IF NOT EXISTS (SELECT 1 FROM produit WHERE Id_Produit = p_id_produit) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Produit introuvable.';
    END IF;

    IF EXISTS (SELECT 1 FROM ligne_commande WHERE Id_Produit = p_id_produit) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Produit déjà commandé : mets son stock à 0 à la place.';
    END IF;

    DELETE FROM produit WHERE Id_Produit = p_id_produit;
END$$

DROP PROCEDURE IF EXISTS `sp_tableau_de_bord`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_tableau_de_bord` ()   BEGIN
    SELECT
        (SELECT COUNT(*) FROM commande
          WHERE Statut_Commande = 'en_attente') AS Commandes_En_Attente,
        (SELECT COUNT(*) FROM commande
          WHERE Statut_Commande = 'en_cours')   AS Commandes_En_Cours,
        (SELECT COUNT(*) FROM commande
          WHERE Statut_Commande = 'livree')     AS Commandes_Livrees,
        (SELECT COUNT(*) FROM commande
          WHERE Statut_Commande = 'annulee')    AS Commandes_Annulees,
        (SELECT COALESCE(SUM(PrixTotal_Commande), 0) FROM commande
          WHERE Statut_Commande = 'livree')     AS Chiffre_Affaires,
        (SELECT COUNT(*) FROM client)           AS Nb_Clients,
        (SELECT COUNT(*) FROM livreur
          WHERE Actif = 1)                      AS Nb_Livreurs_Actifs,
        (SELECT COUNT(*) FROM produit
          WHERE Stock_Produit <= SeuilAlerte_Produit) AS Nb_Produits_Sous_Seuil,
        (SELECT COUNT(*) FROM message_contact
          WHERE Lu = 0)                         AS Messages_Non_Lus;
END$$

DROP PROCEDURE IF EXISTS `sp_valider_commande`$$
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_valider_commande` (IN `p_id_commande` INT, IN `p_id_livreur` INT)   BEGIN
    DECLARE v_statut VARCHAR(20) DEFAULT NULL;
    DECLARE v_actif  TINYINT DEFAULT NULL;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT Statut_Commande INTO v_statut
    FROM commande
    WHERE Id_Commande = p_id_commande
    FOR UPDATE;

    SELECT Actif INTO v_actif
    FROM livreur
    WHERE Id_Livreur = p_id_livreur;

    IF v_statut IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Commande introuvable.';
    END IF;

    IF v_statut <> 'en_attente' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Seule une commande en attente peut être validée.';
    END IF;

    IF v_actif IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Livreur introuvable.';
    END IF;

    IF v_actif = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Ce livreur est désactivé.';
    END IF;

    UPDATE commande
    SET Statut_Commande = 'en_cours',
        Id_Livreur      = p_id_livreur
    WHERE Id_Commande = p_id_commande;

    COMMIT;

    SELECT Id_Commande, Statut_Commande, Id_Livreur
    FROM commande
    WHERE Id_Commande = p_id_commande;
END$$

DELIMITER ;

-- --------------------------------------------------------

--
-- Structure de la table `administrateur`
--

DROP TABLE IF EXISTS `administrateur`;
CREATE TABLE IF NOT EXISTS `administrateur` (
  `Id_Admin` int NOT NULL AUTO_INCREMENT,
  `NomComplet_Admin` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `DateNaissance_Admin` date NOT NULL,
  `Email_Admin` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Mdp_Admin` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Contact_Admin` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`Id_Admin`),
  UNIQUE KEY `Email_Admin` (`Email_Admin`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `client`
--

DROP TABLE IF EXISTS `client`;
CREATE TABLE IF NOT EXISTS `client` (
  `Id_Client` int NOT NULL AUTO_INCREMENT,
  `Nom_Complet` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Date_Naissance_Client` date NOT NULL,
  `Email_Client` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Localisation_Client` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `Contact_Client` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Mdp_Client` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`Id_Client`),
  UNIQUE KEY `Email_Client` (`Email_Client`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `commande`
--

DROP TABLE IF EXISTS `commande`;
CREATE TABLE IF NOT EXISTS `commande` (
  `Id_Commande` int NOT NULL AUTO_INCREMENT,
  `Date_Commande` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `PrixTotal_Commande` int UNSIGNED NOT NULL DEFAULT '0',
  `Statut_Commande` enum('en attente','en cours','livree','annulee','en_attente','en_cours') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'en_attente',
  `AdresseLivraison_Commande` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Id_Client` int NOT NULL,
  `Id_Livreur` int DEFAULT NULL,
  PRIMARY KEY (`Id_Commande`),
  KEY `idx_commande_statut` (`Statut_Commande`),
  KEY `fk_commande_client` (`Id_Client`),
  KEY `fk_commande_livreur` (`Id_Livreur`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `ligne_commande`
--

DROP TABLE IF EXISTS `ligne_commande`;
CREATE TABLE IF NOT EXISTS `ligne_commande` (
  `Id_LigneCommande` int NOT NULL AUTO_INCREMENT,
  `Id_Commande` int NOT NULL,
  `Id_Produit` int NOT NULL,
  `Quantite_LigneCommande` int UNSIGNED NOT NULL,
  `Prix_UnitaireAchat` int UNSIGNED NOT NULL,
  `PrixTotal_LigneCommande` int UNSIGNED NOT NULL,
  PRIMARY KEY (`Id_LigneCommande`),
  UNIQUE KEY `uq_commande_produit` (`Id_Commande`,`Id_Produit`),
  KEY `fk_ligne_produit` (`Id_Produit`)
) ;

-- --------------------------------------------------------

--
-- Structure de la table `livreur`
--

DROP TABLE IF EXISTS `livreur`;
CREATE TABLE IF NOT EXISTS `livreur` (
  `Id_Livreur` int NOT NULL AUTO_INCREMENT,
  `NomComplet_Livreur` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Email_Livreur` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Localisation_Livreur` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Mdp_Livreur` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `NumeroCNI_Livreur` varbinary(255) NOT NULL,
  `Description_Livreur` text COLLATE utf8mb4_unicode_ci,
  `NiveauEtude_Livreur` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Profession_Livreur` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Contact_Livreur` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Actif` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`Id_Livreur`),
  UNIQUE KEY `Email_Livreur` (`Email_Livreur`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `message_contact`
--

DROP TABLE IF EXISTS `message_contact`;
CREATE TABLE IF NOT EXISTS `message_contact` (
  `Id_Message` int UNSIGNED NOT NULL AUTO_INCREMENT,
  `Nom` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Email` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Sujet` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `Date_envoi` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `Lu` tinyint(1) NOT NULL DEFAULT '0',
  `Id_Client` int DEFAULT NULL,
  PRIMARY KEY (`Id_Message`),
  KEY `Id_Client` (`Id_Client`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Structure de la table `produit`
--

DROP TABLE IF EXISTS `produit`;
CREATE TABLE IF NOT EXISTS `produit` (
  `Id_Produit` int NOT NULL AUTO_INCREMENT,
  `Nom_Produit` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `Categorie_Produit` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Description_Produit` text COLLATE utf8mb4_unicode_ci,
  `Image_Produit` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Stock_Produit` int UNSIGNED NOT NULL DEFAULT '0',
  `SeuilAlerte_Produit` int UNSIGNED NOT NULL DEFAULT '5',
  `PrixUnitaire_Produit` int UNSIGNED NOT NULL,
  PRIMARY KEY (`Id_Produit`),
  KEY `idx_produit_categorie` (`Categorie_Produit`),
  KEY `idx_produit_nom` (`Nom_Produit`)
) ;

--
-- Contraintes pour les tables déchargées
--

--
-- Contraintes pour la table `commande`
--
ALTER TABLE `commande`
  ADD CONSTRAINT `fk_commande_client` FOREIGN KEY (`Id_Client`) REFERENCES `client` (`Id_Client`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_commande_livreur` FOREIGN KEY (`Id_Livreur`) REFERENCES `livreur` (`Id_Livreur`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Contraintes pour la table `ligne_commande`
--
ALTER TABLE `ligne_commande`
  ADD CONSTRAINT `fk_ligne_commande` FOREIGN KEY (`Id_Commande`) REFERENCES `commande` (`Id_Commande`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_ligne_produit` FOREIGN KEY (`Id_Produit`) REFERENCES `produit` (`Id_Produit`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Contraintes pour la table `message_contact`
--
ALTER TABLE `message_contact`
  ADD CONSTRAINT `message_contact_ibfk_1` FOREIGN KEY (`Id_Client`) REFERENCES `client` (`Id_Client`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

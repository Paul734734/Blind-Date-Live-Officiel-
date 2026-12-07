# État d'avancement

## Règles de la saison (validées)
- 1 jeu par jour du lundi au vendredi, 2 manches chacun : manche A (jeu principal, 70 pts) + manche B (petit jeu de complicité, 30 pts).
- Chaque jeu ouvre à 20 h (heure du Cameroun, UTC+1) la veille et ferme 24 h plus tard. Jeu du lundi : dimanche 20 h → lundi 20 h. Jeu du vendredi : jeudi 20 h → vendredi 20 h. Gel du classement : vendredi 21 h. TikTok Live : samedi.
- Modificateurs : lundi classique, mardi inversé, mercredi quitte ou double (XP), jeudi mort subite (+500 XP aux survivants), vendredi ultime (×1,5, soit 150 pts).
- Aucun jeu gratuit : tout compte dans les points des couples. Un jeu manqué vaut 0.
- 13 semaines de programme ; une mécanique principale ne revient pas avant 4 semaines.

## Migration Supabase (décembre 2026)
- Comptes : Supabase Auth (email + mot de passe, Google, confirmation et réinitialisation par email). Profil créé automatiquement (`public.profiles`).
- Base : `supabase/migrations/0001_bdl_schema.sql` (schéma complet + RLS + fonctions du duo) et `0002_storage_supabase.sql` (photos). Détails et mise en route : `docs/MIGRATION_SUPABASE.md`.
- Frontend : profil, duo (créer/rejoindre/confirmer/quitter), chat, timeline, inscriptions aux événements, historique de paiement et photos passent par Supabase ; chat et duo en temps réel.
- Serveur : plus de comptes ni de sessions maison ; il valide les jetons Supabase. Tests : 44 (serveur, dont 12 sur la migration/RLS) + 31 (interface).
- Non repris : anciennes données de test (localStorage / ancienne table `users`).

## Terminé et testé (moteur de jeu)
- Comptes, duos, fenêtre de 24 h, participation asynchrone, validation unique, classement des couples, gel, Top 6, correction admin journalisée (voir v1).
- Notation de la semaine 1 vérifiée à jeu parfait : A = 70, B = 30, jour = 100, vendredi = 150.
- Nouveaux types de manche : validation mutuelle (réponse + validation du partenaire, anti copier-coller), question du jour, vrai/faux chronométré.
- Enquête en duo : indices répartis par rôle (A/B), indices bonus et tentatives comptés par le serveur ; le client ne peut plus les modifier.
- Les clés de réponse et les fourchettes secrètes ne sont jamais envoyées aux joueurs.
- Calendrier hebdomadaire (UTC+1) et chargement idempotent d'une semaine de contenu : `npm --prefix server run seed -- AAAA-MM-JJ` (un dimanche).
- Frontend (mode test) : onglet Défi du jour jouable pour la semaine 1 : choix du jour (lundi → vendredi), les deux manches du jour, règles, compte à rebours 3-2-1, jeu complet, calcul des points avec le moteur partagé (shared/scoring.ts), récapitulatif des réponses. Deux modes : partenaire simulé, ou toi dans les deux rôles (passage d'appareil). Les scores de test restent dans le navigateur et ne vont pas au classement.
- Frontend : programme des 13 semaines (onglet Découvrir) avec bouton « Jouer ce jour » et fiches de règles de 36 mécaniques.
- Tests de l'interface : 22 (npm test à la racine) dont un joueur automatique qui parcourt les 10 manches dans les deux modes.

## Contenu (dossier content/season1)
- mechanics.json : 36 mécaniques avec règles, barème, temps et compte à rebours.
- calendar.json : les 13 semaines.
- week01.json : semaine 1 complète (45 questions, 10 manches) : 10 questions pour le Miroir, le Contre-la-montre et le Vrai ou Faux, 5 dilemmes, 5 prix. Rythme : 10 s pour se préparer, 45 s par question.
- content/tools : scripts Python qui régénèrent les fichiers JSON et le document de relecture. À relire : docs/SEMAINE_1_A_RELIRE.md.
- Semaines 2 à 13 : programme annoncé, questions à écrire.

## Non fait
- Le branchement du jeu du frontend à l'API (le mode test calcule les points dans le navigateur ; classement et Mur des 10 encore en données locales de démonstration) et le pari d'XP du mercredi (quitte ou double), qui demande le registre d'XP serveur.
- Les mentions d'horaire d'ouverture dans l'interface sont retirées pour la phase de test ; elles reviendront quand le contenu sera validé.
- Notation des mécaniques des semaines 2 à 13 (Famille en Or, Réflexes, Bluff, Memory, etc.).
- Tirage de la roue côté serveur, duel du soir entre couples, normalisation avancée.
- Administration complète, import CSV, remplaçants, notifications push, abonnements, paiements, OTP, suppression de compte, documentation OpenAPI.

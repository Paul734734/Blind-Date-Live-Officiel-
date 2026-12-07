# BLIND DATE LIVE — Guide de lancement en local (Ubuntu)

Ce guide explique comment décompresser le projet, démarrer la base de données, lancer les tests du backend, démarrer l'API puis tester le frontend avec un duo.

> **Depuis la migration, les comptes et les données sont dans Supabase.** Pour lancer l'application complète (connexion email + Google, duos, chat), suivez d'abord `docs/MIGRATION_SUPABASE.md`. Ce guide couvre les tests locaux sans Supabase et le lancement de l'interface.

## 1. Décompresser le projet

```bash
cd ~/Téléchargements        # ou ~/Downloads selon ta langue
unzip blind-date-live-supabase.zip -d ~/
cd ~/blind-date-live
npm install && npm --prefix server install
```

## 2. PostgreSQL local (uniquement pour les tests du backend)

```bash
sudo apt install -y postgresql
sudo service postgresql start
sudo -u postgres psql -c "CREATE USER bdl WITH PASSWORD 'bdl' SUPERUSER;" \
  -c "CREATE DATABASE bdl_test OWNER bdl;"
```

## 3. Lancer les tests

```bash
npm test                    # interface : 31 tests, aucune base nécessaire
npm --prefix server test    # backend + migration SQL : 44 tests, base bdl_test
```

Les tests serveur réinitialisent `bdl_test` à chaque exécution (schéma `public` et faux schéma `auth`) et exécutent la vraie migration `supabase/migrations/0001_bdl_schema.sql`.

## 4. API du moteur de jeu et contenu de la semaine 1

Avec `.env` rempli (voir `docs/MIGRATION_SUPABASE.md`) :

```bash
npm --prefix server run seed -- 2026-12-13   # programme les 10 manches (un dimanche, ouverture 20 h heure du Cameroun)
npm --prefix server start                    # API sur http://localhost:3001
```

Le contenu à relire est dans `docs/SEMAINE_1_A_RELIRE.md`. `seed` peut être relancé sans doublons.

## 5. Test rapide de l'API

L'API attend un jeton de connexion Supabase (celui d'un utilisateur connecté) :

```bash
curl localhost:3001/api/me -H "Authorization: Bearer <access_token>"
```

## 6. Lancer le frontend

Tu peux tester tous les jeux de la semaine 1 dès maintenant, sans base de données :

- **Défi du jour** (onglet Défis) : choisis le jour (Lundi → Vendredi), tu vois les deux manches, tu lis les **Règles** puis tu cliques **Jouer**. Un compte à rebours de **10 secondes** (« Préparez-vous ») précède le jeu ; chaque question laisse **45 secondes** pour répondre.
- Deux modes : **🤖 Partenaire simulé** (l'ordinateur joue l'autre) ou **👫 Je joue les deux rôles** (tu passes l'appareil entre les deux partenaires).
- **Découvrir** : programme des 13 semaines et bouton « ▶ Jouer ce jour ».
- Les scores de test restent dans ton navigateur. « Réinitialiser mes scores de test » les efface.
- Tests automatiques de l'interface : `npm test` à la racine du projet (22 tests).

```bash
cd ~/blind-date-live
npm install
npm run dev
```

Ouvre ensuite l'adresse affichée dans le terminal, en général `http://localhost:5173`.

> Le frontend utilise Supabase pour les comptes, le duo, le chat et la timeline. Le « Défi du jour » reste en mode test : il n'est pas encore branché à l'API de jeu (ses scores restent dans le navigateur).

## 7. Tester un duo dans le frontend

La page **Défis** exige un duo actif.

1. Crée un compte (email ou Google) et termine l'onboarding.
2. **Profil → Espace Nous** → « Créer mon duo » : un code à 6 caractères s'affiche (valable 48 h).
3. Sur un **autre navigateur ou appareil** (un vrai second compte, c'est désormais possible), crée un deuxième compte, va dans Espace Nous → saisis le code → « Vérifier le code » → « Envoyer la demande ».
4. Le premier compte voit la demande apparaître (temps réel) : « Accepter ». Le duo devient actif, le chat et la timeline s'ouvrent.

## Dépannage

| Problème | Solution |
|---|---|
| « Supabase n'est pas configuré » sur l'écran de connexion | Renseigne `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans `.env`, puis relance `npm run dev` |
| Retour de Google sans connexion | Vérifie les *Redirect URLs* (Supabase → Authentication → URL Configuration) et l'URI de redirection côté Google Cloud |
| « Confirmez d'abord votre adresse email » | Clique sur le lien reçu ; sinon vérifie le dossier spam et le SMTP |
| `ECONNREFUSED 127.0.0.1:5432` aux tests serveur | PostgreSQL local arrêté : `sudo service postgresql start` |
| `npm: command not found` | Installer Node 20 ou plus récent |
| Le code de duo est refusé | Code expiré (48 h) ou déjà utilisé : « Nouveau code » depuis le compte créateur |

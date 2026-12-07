# Migration vers Supabase — guide de mise en route

## Ce qui a changé

| Avant | Maintenant |
|---|---|
| Comptes et mots de passe fabriqués maison (hash dans le navigateur ou dans la table `users` / `sessions`) | **Supabase Auth** : email + mot de passe, **Google**, confirmation par email, mot de passe oublié par email |
| Données du frontend dans le `localStorage` (profil, duo, chat, souvenirs…) | Tables Supabase protégées par **RLS** : chacun ne voit que ses données et celles de son duo |
| PostgreSQL local + `schema.sql` appliqué au démarrage | Une migration versionnée : `supabase/migrations/0001_bdl_schema.sql` (+ `0002` pour les photos) |
| Photos en base64 dans le navigateur | **Supabase Storage** (bucket `media`) |
| API Express avec ses propres jetons | API Express inchangée côté jeu, mais elle **valide les jetons Supabase** |
| Chat et duo rafraîchis à la main | **Temps réel** Supabase (message du partenaire, demande de duo acceptée…) |

Schéma : `profiles` (1 par compte, créé automatiquement à l'inscription, y compris via Google), `duos`, `messages`, `posts`, `event_registrations`, `transactions`, plus les tables du moteur de jeu (`games`, `game_questions`, `competition_days`, `game_sessions`, `duo_results`, `xp_ledger`, `weekly_freezes`, `qualifications`, `audit_logs`).

**Sécurité clé** : les tables du moteur de jeu (dont `game_questions.answer_key`) n'ont **aucun accès client** ; seul le serveur Express (connexion Postgres directe) les lit. Le rôle `admin` n'est pas modifiable depuis le navigateur. Les fonctions SQL (`create_duo`, `request_join`, `respond_request`…) portent toute la logique du duo.

## 1. Créer le projet Supabase

1. supabase.com → New project (région la plus proche de vos joueurs ; notez le **mot de passe de la base**).
2. **SQL Editor** → collez et exécutez `supabase/migrations/0001_bdl_schema.sql`, puis `0002_storage_supabase.sql`.
   (Ou avec la CLI : `supabase link --project-ref <ref>` puis `supabase db push`.)

## 2. Authentification

**Authentication → Providers → Email** : activez. Gardez « Confirm email » activé (l'écran de connexion gère le message « vérifiez vos emails »).

**Authentication → URL Configuration** :
- *Site URL* : l'adresse de production (ex. `https://bdl.vercel.app`).
- *Redirect URLs* : ajoutez `http://localhost:5173/**` et l'adresse de production avec `/**`.

**Google** :
1. console.cloud.google.com → APIs & Services → *OAuth consent screen* (type External, nom de l'app, email), puis *Credentials → Create credentials → OAuth client ID* → type **Web application**.
2. *Authorized redirect URIs* : `https://<ref-du-projet>.supabase.co/auth/v1/callback` (visible dans Supabase → Providers → Google).
3. Copiez *Client ID* et *Client secret* dans **Supabase → Authentication → Providers → Google** → activez → Save.
   Le `VITE_GOOGLE_CLIENT_ID` de l'ancien `.env` n'est plus utilisé.

**Emails** : le service d'email intégré de Supabase est très limité (quelques emails par heure) — pour le lancement, configurez un SMTP (Resend, Brevo…) dans *Authentication → SMTP Settings*, et traduisez les modèles dans *Authentication → Email Templates*.

## 3. Configurer l'application

Copiez `.env.example` en `.env` à la racine :

```
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<clé anon / publishable>
SUPABASE_URL=<même URL>
SUPABASE_ANON_KEY=<même clé>
DATABASE_URL=<Settings → Database → Connection string (URI, mode Session)>
```

La clé *anon* est publique par conception (elle finit dans le navigateur). **N'ajoutez jamais** la clé `service_role` ni le mot de passe de la base dans une variable `VITE_*`.

## 4. Lancer

```bash
npm install && npm --prefix server install
npm run dev                                   # frontend  → http://localhost:5173
npm --prefix server run seed -- 2026-12-13    # charge la semaine 1 (un dimanche) dans Supabase
npm --prefix server start                     # API du moteur de jeu → http://localhost:3001
```

Test : créez un compte (email ou Google), terminez l'onboarding, créez un duo ; avec un **autre navigateur ou un autre appareil**, créez un second compte et rejoignez avec le code. Le chat et la demande de duo se mettent à jour en temps réel.

## 5. Premier administrateur

Après vous être inscrit une première fois, dans l'éditeur SQL :

```sql
update public.profiles set role = 'admin' where email = 'vous@exemple.com';
```

## 6. Tests

```bash
npm test                      # 31 tests de l'interface (aucune base nécessaire)
npm --prefix server test      # 44 tests du moteur + de la migration SQL (RLS, fonctions du duo)
```

Les tests serveur utilisent un PostgreSQL **local** `bdl_test` (voir `docs/GUIDE_LANCEMENT_LOCAL.md`) avec une imitation minimale du schéma `auth` de Supabase (`server/test/supabase-stub.sql`) : ils exécutent la vraie migration et vérifient les règles d'accès en se plaçant dans la peau du rôle `authenticated`.

## 7. À savoir

- **Anciennes données non reprises.** Les comptes du `localStorage` et de l'ancienne table `users` étaient des comptes de test, et leurs mots de passe (hash maison) ne peuvent pas être importés dans Supabase Auth : les testeurs se réinscrivent.
- **Jeu pas encore branché au frontend.** Comme avant la migration, le « Défi du jour » calcule ses points dans le navigateur ; l'API de jeu (`/api/game-sessions`, `/api/rankings/...`) est prête et accepte désormais les jetons Supabase. Le classement et le Mur des 10 affichent encore leurs données de démonstration locales. Les identifiants de semaine diffèrent (`2026-12-11` côté interface, `S1W01` côté serveur) : à unifier au moment du branchement.
- **Duo : deux chemins.** Le frontend crée/rejoint les duos via les fonctions SQL ; les routes `/api/couples` et `/api/invitations/join` du serveur existent toujours (et sont testées) mais ne sont plus utilisées par l'interface. Elles pourront être supprimées une fois le jeu branché.
- **Photos.** Le bucket `media` est public en lecture (adresses non devinables `…/<id utilisateur>/<uuid>.jpg`) ; l'écriture est limitée au dossier de chaque utilisateur, 2 Mo max.
- **Suppression de compte** : non implémentée (nécessite une fonction serveur avec la clé `service_role`). Un compte ayant joué ne peut pas être supprimé sans traiter ses duos et résultats, volontairement, pour préserver l'intégrité des classements.
- **Codes de duo** : 6 caractères, valables 48 h, confirmation obligatoire par le créateur. Si vous craignez les essais en rafale, ajoutez une limitation de débit (Supabase → Auth → Rate limits protège déjà la connexion).

// Charge ../.env (racine du projet) si présent — à importer en premier.
try { process.loadEnvFile(new URL('../../.env', import.meta.url)) } catch { /* pas de .env : variables déjà dans l'environnement */ }

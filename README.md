# Dossiers Allemagne

Application de gestion des dossiers de départ des étudiants en formation de soins infirmiers en Allemagne :
rentrées, étudiants, modèles PDF (formulaires remplissables **et** PDF plats/scannés), remplissage automatique
des documents, pièces justificatives, échéances, alertes, export Excel/ZIP et historique.

## Démarrage

### Backend (FastAPI, Python 3.11+)

```bash
cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Documentation de l'API : http://localhost:8000/docs

Variables d'environnement utiles :

| Variable | Rôle | Défaut |
|---|---|---|
| `DATA_DIR` | Dossier des PDF, pièces et base SQLite | `backend/data` |
| `DATABASE_URL` | URL SQLAlchemy | `sqlite:///DATA_DIR/app.db` |
| `SECRET_KEY` | Clé de signature JWT | clé aléatoire générée dans `DATA_DIR/.secret_key` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Compte admin créé au 1er démarrage | `admin@example.com` / `admin123` |
| `CORS_ORIGINS` | Origines CORS autorisées (séparées par des virgules) | `http://localhost:4200` |

Tests : `pip install pytest && pytest -q`

### Frontend (Angular 18)

```bash
cd frontend
npm install
npm start   # http://localhost:4200, proxy /api -> :8000
```

## Utilisation

1. **Modèles PDF** : importez chaque PDF vierge avec son nom. Les champs des formulaires remplissables sont
   détectés et liés automatiquement à la fiche étudiant (nom, date de naissance, passeport…). Pour un PDF plat
   ou scanné, dessinez les zones de texte sur la page et choisissez l'information à y écrire.
2. **Rentrées** : créez une rentrée et choisissez les modèles qui la composent.
3. **Étudiants** : créez l'étudiant dans sa rentrée ; ses documents sont créés et pré-remplis automatiquement.
4. **Documents** : complétez ou corrigez les champs, suivez le statut (à remplir → rempli → validé → envoyé),
   téléchargez le PDF ou le dossier complet en ZIP.

import os, json
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..') + os.sep
mech = {m['id']: m for m in json.load(open(root + 'content/season1/mechanics.json'))}
wk = json.load(open(root + 'content/season1/week01.json'))
mods = {'classic': 'Manche classique', 'reversed': 'Mode inversé', 'double': 'Quitte ou double', 'sudden': 'Mort subite', 'ultimate': 'Qualification ultime ×1,5'}
out = ["# Semaine 1 « Premiers regards » — à relire et corriger\n", f"_{wk['tagline']}_\n",
 "Chaque jeu s’ouvre à 20 h (heure du Cameroun) la veille et ferme 24 h plus tard. Le classement est gelé le vendredi à 21 h.\n",
 "**Rythme :** 10 secondes pour se préparer avant le départ, 45 secondes pour répondre à chaque question.\n",
 "**Relecture :** vérifie le ton, la culture locale et les réponses. Les éléments marqués ⚠️ sont à confirmer avant le lancement.\n"]
for d in wk['days']:
    out.append(f"\n---\n\n## {d['label']} — {mods[d['modifier']]}\n")
    for r in d['rounds']:
        m = mech[r['game']['mechanic']]
        out.append(f"\n### Manche {r['round']} ({r['maxPoints']} pts) — {m['emoji']} {r['game']['name']}\n\n_{m['tagline']}_\n")
        out.append("**Règles**\n" + "\n".join(f"{i+1}. {x}" for i, x in enumerate(m['rules'])))
        out.append(f"\n**Points :** {m['scoring']}  \n**Temps :** {m['seconds']} s · {m['countdown']} s pour se préparer\n")
        out.append("**Contenu**\n")
        for i, q in enumerate(r['questions'], 1):
            p = q['payload']; t = r['game']['type']
            if t == 'enigma':
                out.append(f"- **{p['title']}** — {p['intro']}\n  - Suspects : {', '.join(p['suspects'])}\n  - Indices partenaire A : " + " / ".join(p['private']['A']) + "\n  - Indices partenaire B : " + " / ".join(p['private']['B']) + "\n  - Indices bonus : " + " / ".join(p['private']['hints']) + f"\n  - **Solution : {q['key'].capitalize()}**")
            elif p.get('kind') == 'wheel':
                out.append("- Défis de la roue :\n" + "\n".join(f"  - ({x['type']}) {x['text']}" for x in p['items']))
            elif 'options' in p:
                o = " | ".join(x['label'] for x in p['options'])
                ans = f"  → **Bonne réponse : {next(x['label'] for x in p['options'] if x['id']==q['key'])}**" if q['key'] else ''
                out.append(f"{i}. {p['text']}\n   - Choix : {o}{ans}")
            elif q['meta'] and 'min' in q['meta']:
                mt = q['meta']; out.append(f"{i}. {p['text']} — fourchette {mt['min']:,}–{mt['max']:,} FCFA, cible {mt['target']:,} ⚠️ à vérifier".replace(',', ' '))
            else:
                out.append(f"{i}. {p['text']}")
        out.append("")
out.append("\n---\n\n## Points à vérifier avant le lancement\n\n- ⚠️ **Prix du Juste Budget** (mercredi) : gaz 12,5 kg, taxi collectif, sac de riz 50 kg, poisson braisé, litre de super. Ce sont des ordres de grandeur ; mets à jour les fourchettes avec les prix réels de la semaine.\n- ⚠️ **Le Grand Vrai ou Faux (mercredi)** : les 10 affirmations sont à recouper une dernière fois avant publication (régions, devise, frontières, origine du makossa).\n- ⚠️ **Dilemme du jeudi (mort subite)** : avec 5 dilemmes, une seule divergence met le duo à 0 ; très peu de duos survivront. À ajuster si c’est trop dur.\n- Aucun fichier audio ni photo protégée n’est utilisé cette semaine.\n")
open(root + 'docs/SEMAINE_1_A_RELIRE.md', 'w').write("\n".join(out))
print(len("\n".join(out).split()), "mots")

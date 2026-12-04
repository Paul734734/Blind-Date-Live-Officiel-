import os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'season1'))
import json
weeks=[
(1,"Premiers regards","miroir-parfait contre-la-montre-inverse juste-budget dilemme enquete-en-duo"),
(2,"Culture 237","qui-l-a-dit jeunes-maries prix-juste-couple reflexes bluff-verite"),
(3,"Sous pression","famille-en-or plus-probable pari-du-couple blind-test-237 emoji-code"),
(4,"Argent et projets","memory-souvenirs menu-du-couple course-de-calcul photo-mystere decathlon-etape"),
(5,"Souvenirs","proverbes qui-est-le-plus juste-budget dilemme duel-de-clans"),
(6,"Quartiers et cuisine","trivia-237 contre-la-montre-inverse prix-juste-couple reflexes tabou-express"),
(7,"Complicité","miroir-parfait jeunes-maries pari-du-couple blind-test-237 code-secret-duo"),
(8,"Semaine événement","quel-mbolo plus-probable course-de-calcul photo-mystere decathlon-etape"),
(9,"Musique et cinéma","qui-l-a-dit menu-du-couple juste-budget dilemme labyrinthe-a-deux"),
(10,"Mystère","famille-en-or qui-est-le-plus prix-juste-couple reflexes enquete-en-duo"),
(11,"Défis fous","memory-souvenirs contre-la-montre-inverse pari-du-couple blind-test-237 bluff-verite"),
(12,"Le futur à deux","proverbes jeunes-maries course-de-calcul photo-mystere emoji-code"),
(13,"Finale de saison","miroir-parfait plus-probable juste-budget dilemme grand-decathlon"),
]
Bs=["question-du-coeur","defi-du-jour","vrai-faux-express","roue-action-verite","defi-complicite","chaine-humaine","coffre-souvenirs"]
days=[("monday","Lundi","classic"),("tuesday","Mardi","reversed"),("wednesday","Mercredi","double"),("thursday","Jeudi","sudden"),("friday","Vendredi","ultimate")]
cal=dict(timezone="Africa/Douala (UTC+1)",opensAtLocal="20:00",windowHours=24,freezeLocal="vendredi 21:00",
 modifiers={"classic":"Manche classique","reversed":"Mode inversé","double":"Quitte ou double","sudden":"Mort subite","ultimate":"Qualification ultime ×1,5"},
 weeks=[])
for w,theme,ms in weeks:
    ms=ms.split()
    cal["weeks"].append(dict(week=w,theme=theme,days=[dict(day=d[0],label=d[1],modifier=d[2],roundA=ms[i],roundB=Bs[(5*(w-1)+i)%7]) for i,d in enumerate(days)]))
json.dump(cal,open("calendar.json","w"),ensure_ascii=False,indent=1)
# vérif : écart minimal entre deux retours d'une même mécanique A
last={};gap=99
for w,_,ms in weeks:
    for m in ms.split():
        if m in last and m not in("decathlon-etape",): gap=min(gap,w-last[m])
        last[m]=w
print("écart minimal de retour (semaines):",gap)

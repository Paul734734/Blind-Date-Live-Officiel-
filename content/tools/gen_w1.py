import os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'season1'))
import json
T = 45  # secondes pour répondre
def opts(*xs): return [dict(id=chr(65+i),label=x) for i,x in enumerate(xs)]
def q(payload,key=None,meta=None): return dict(payload=payload,key=key,meta=meta)
def rnd(r,pts,mech,typ,name,config,qs,edition="Premiers regards"):
    return dict(round=r,maxPoints=pts,game=dict(slug=f"{mech}-s1w1",mechanic=mech,type=typ,name=name,edition=edition,config=dict(config,maxScore=pts)),questions=qs)
def two(text,guess,*o): return q(dict(text=text,guessText=guess,options=opts(*o),seconds=T))

# ---------- LUNDI ----------
mon_A=rnd("A",70,"miroir-parfait","mirror","Le Miroir Parfait",{"points":{"prediction":3,"streakCap":5,"streakStep":2}},[
 two("Un dimanche parfait pour toi, c’est…","Pour ton partenaire, un dimanche parfait, c’est…","Grasse matinée et télé sous la couette","Sortie en ville avec les amis","Repas de famille qui s’éternise","Balade et découverte d’un nouvel endroit"),
 two("Le plat qui te fait craquer à tous les coups ?","Le plat qui le/la fait craquer à tous les coups ?","Ndolé aux crevettes","Poulet DG","Poisson braisé et bâton de manioc","Koki ou taro sauce jaune"),
 two("Le matin, tu es plutôt…","Le matin, il/elle est plutôt…","Déjà debout et en mouvement","Trois réveils et un miracle","Silencieux(se) jusqu’à la première gorgée de thé ou de café","La musique dès l’ouverture des yeux"),
 two("Ta destination de rêve à deux ?","Sa destination de rêve à deux ?","Les plages de Kribi","Paris","Dubaï","Le Mont Cameroun et Buea"),
 two("Ton argent « plaisir » part surtout dans…","Son argent « plaisir » part surtout dans…","La nourriture et les sorties","Les vêtements et l’apparence","Les téléphones et les gadgets","L’aide à la famille et aux proches"),
 two("Le souvenir qui te fait toujours sourire vient de…","Le souvenir qui le/la fait toujours sourire vient de…","L’enfance, au quartier ou au village","Une soirée entre amis","Un voyage","Un moment partagé avec quelqu’un que j’aime"),
 two("Ta peur la plus tenace au quotidien ?","Sa peur la plus tenace au quotidien ?","Parler en public","Les insectes et les bêtes qui rampent","Rater une opportunité importante","Me retrouver seul(e) la nuit"),
 two("Quand ça ne va pas, tu préfères…","Quand ça ne va pas, il/elle préfère…","En parler tout de suite","T’isoler un moment","Sortir marcher et te changer les idées","Qu’on te prépare quelque chose à manger"),
 two("Ce qui t’inquiète le plus dans un couple ?","Ce qui l’inquiète le plus dans un couple ?","La routine","Le manque d’argent","Le manque de confiance","Perdre ma liberté"),
 two("Dans un groupe d’amis, tu es plutôt…","Dans un groupe d’amis, il/elle est plutôt…","Celui ou celle qui met l’ambiance","Celui ou celle qui organise tout","Celui ou celle qui écoute et conseille","Celui ou celle qui observe en silence"),
])
mon_B=rnd("B",30,"question-du-coeur","validated_task","La Question du Cœur",{"minWords":15,"points":{"perPartner":15}},[
 q(dict(text="Raconte le moment précis où tu as senti que ce serait lui ou elle, ou que votre histoire pouvait devenir sérieuse. Où étiez-vous ? Qu’a-t-il ou qu’a-t-elle dit ou fait ? Qu’est-ce que tu as ressenti ?",minWords=15,validateLabel="Cette réponse est sincère et complète"))])

# ---------- MARDI ----------
tue_A=rnd("A",70,"contre-la-montre-inverse","reverse","Contre-la-montre inversé",{"points":{"prediction":3,"streakCap":5,"streakStep":2}},[
 two("Tu reçois 50 000 FCFA que tu n’attendais pas. Ton premier réflexe ?","Il/elle reçoit 50 000 FCFA inattendus. Son premier réflexe ?","Les mettre de côté","T’offrir un petit plaisir","Inviter quelqu’un au restaurant","En envoyer une partie à la famille"),
 two("Soirée à la maison : tu choisis…","Soirée à la maison : il/elle choisit…","Un film d’action","Une série qu’on suit à deux","Une comédie africaine","Des jeux et de la musique"),
 two("Tu attends depuis une heure à un rendez-vous. Ta réaction ?","Il/elle attend depuis une heure à un rendez-vous. Sa réaction ?","Tu appelles tout de suite","Tu attends calmement","Tu es vexé(e) mais tu ne dis rien","Tu rentres et on verra plus tard"),
 two("Quelle musique te donne envie de danser chez toi ?","Quelle musique lui donne envie de danser chez lui/elle ?","Afrobeat","Makossa ou Bikutsi","Rumba ou Coupé-décalé","RnB ou Pop"),
 two("Ton message reste « vu » sans réponse pendant 3 heures. Tu…","Son message reste « vu » 3 heures sans réponse. Il/elle…","Relances gentiment","Attends patiemment","Te poses mille questions","Fais comme si de rien n’était"),
 two("Un ami te demande un service à la dernière minute alors que tu es fatigué(e). Tu…","Un ami lui demande un service à la dernière minute alors qu’il/elle est fatigué(e). Il/elle…","Dis oui sans hésiter","Dis oui mais en râlant","Proposes une autre solution","Refuses poliment"),
 two("À une soirée où tu ne connais personne, tu…","À une soirée où il/elle ne connaît personne, il/elle…","Vas te présenter à tout le monde","Restes près de moi","Cherches un coin tranquille avec ton téléphone","Trouves vite un sujet de conversation avec quelqu’un"),
 two("Le cadeau qui te ferait le plus plaisir ?","Le cadeau qui lui ferait le plus plaisir ?","Un objet désiré depuis longtemps","Un repas préparé avec amour","Un week-end organisé en secret","Un long message sincère"),
 two("En plein désaccord, ton premier réflexe ?","En plein désaccord, son premier réflexe ?","Argumenter point par point","Te taire pour calmer les choses","Plaisanter pour détendre","Sortir prendre l’air"),
 two("Une sortie prévue est annulée au dernier moment. Tu…","Une sortie prévue est annulée au dernier moment. Il/elle…","Proposes aussitôt un plan B","Boudes un moment","Dis « ce n’est pas grave » et tu passes à autre chose","En fais une blague"),
])
tue_B=rnd("B",30,"defi-du-jour","daily_fact","Défi du jour",{"points":{"both":30,"one":15}},[
 q(dict(text="Vrai ou Faux : le Cameroun est surnommé « l’Afrique en miniature ».",options=opts("Vrai","Faux"),seconds=T,explanation="Vrai : la variété de ses paysages, de ses climats, de ses peuples et de ses langues lui vaut ce surnom."),key="A")])

# ---------- MERCREDI ----------
wed_budget=[("Une recharge de bouteille de gaz domestique de 12,5 kg",6000,7500,6500),
 ("Une course de taxi collectif en ville (trajet standard)",250,400,300),
 ("Un sac de riz de 50 kg",25000,35000,30000),
 ("Un plat de poisson braisé avec bâton de manioc dans un maquis",2500,5000,3500),
 ("Un litre de super à la pompe",650,850,750)]
wed_A=rnd("A",70,"juste-budget","budget","Le Juste Budget",{"points":{"inRange":5,"close":2,"bothMatch":0}},
 [q(dict(text=t,unit="FCFA",seconds=T),meta=dict(min=lo,max=hi,target=tg,closePct=0.05,verifyBeforeLaunch=True)) for t,lo,hi,tg in wed_budget])
tf=[("Le Cameroun compte 10 régions.",True),
("Le ndolé se prépare traditionnellement avec des feuilles de manioc.",False),
("Le Mont Cameroun dépasse 4 000 mètres d’altitude.",True),
("Yaoundé est une ville située sur la côte atlantique.",False),
("Le Congo est un fleuve plus long que le Nil.",False),
("Le koki se prépare à base de haricots niébé.",True),
("La devise du Cameroun est « Paix – Travail – Patrie ».",True),
("Le Cameroun a une frontière commune avec la Côte d’Ivoire.",False),
("Le makossa est un rythme originaire de Douala.",True),
("Garoua est la capitale économique du Cameroun.",False)]
wed_B=rnd("B",30,"vrai-faux-express","truefalse","Le Grand Vrai ou Faux",{},[q(dict(text=t,options=opts("Vrai","Faux"),seconds=T),key="A" if v else "B") for t,v in tf])

# ---------- JEUDI ----------
thu_A=rnd("A",70,"dilemme","dilemma","Dilemme sous haute tension",{"points":{"match":12,"allBonus":10,"streakCap":0}},[
 q(dict(text="5 millions de FCFA vous tombent dessus. Vous…",options=opts("Investissez tout dans un projet commun","Partez pour le voyage de vos rêves"),seconds=T)),
 q(dict(text="Vous ne pouvez manger qu’un seul de ces plats jusqu’à la fin de vos jours :",options=opts("Le ndolé","Le poulet DG"),seconds=T)),
 q(dict(text="Votre week-end parfait :",options=opts("Chez nous, zéro écran, juste nous deux","Dehors toute la nuit, musique et ambiance"),seconds=T)),
 q(dict(text="Pour votre anniversaire, vous préférez recevoir…",options=opts("Une surprise totale, même ratée","Exactement ce que vous avez demandé"),seconds=T)),
 q(dict(text="Après une dispute :",options=opts("On en parle tout de suite, même tard","On se laisse du temps, puis on en parle"),seconds=T)),
])
wheel=[("action","Fais un compliment sincère à ton partenaire en le regardant dans les yeux pendant 10 secondes."),
("action","Imite la démarche de ton partenaire jusqu’à ce qu’il la reconnaisse."),
("action","Dansez 30 secondes sur la première chanson qui vous vient en tête."),
("action","Dis « je t’aime » de trois manières : sérieux, dramatique, en chuchotant."),
("action","Raconte votre première rencontre comme un commentateur de football."),
("action","Offre à ton partenaire un massage des mains de 30 secondes."),
("verite","Quelle est la première chose que tu as remarquée chez moi ?"),
("verite","Quel petit détail de notre quotidien te fait sourire en secret ?"),
("verite","Quelle est la plus belle surprise que tu aies imaginée pour nous ?"),
("verite","Quel moment de notre histoire referais-tu sans rien changer ?"),
("verite","Qu’ai-je fait récemment qui t’a vraiment touché(e) ?"),
("verite","Quel rêve aimerais-tu qu’on réalise ensemble cette année ?")]
thu_B=rnd("B",30,"roue-action-verite","validated_task","Roue Action ou Vérité",{"minWords":0,"points":{"perPartner":15}},[
 q(dict(text="Tournez la roue !",kind="wheel",items=[dict(type=t,text=x,tone="soft",active=True) for t,x in wheel],validateLabel="Mon partenaire l’a vraiment fait"))])

# ---------- VENDREDI ----------
enigma=q(dict(title="Le gâteau a disparu",intro="Mariage de Sandrine et Rodrigue à Douala. Entre 18 h et 19 h, le gâteau à étages a disparu de la salle du fond, qui ne s’ouvre que par la cuisine. Quatre personnes y avaient accès. Qui l’a pris ?",
 suspects=["Tonton Barnabé","Mireille","Junior","Maman Estelle"],maxAttempts=3,seconds=60,
 private=dict(A=["Indice 1 : une trace de crème a été relevée sur la poignée de la porte, côté gauche, à hauteur de main gauche.","Indice 2 : le DJ Junior est resté sur scène de 18 h à 19 h 30 sans la moindre pause.","Indice 3 : la porte de la salle du fond n’est accessible que par la cuisine."],
 B=["Indice 4 : Maman Estelle, la traiteuse, est droitière : elle ne fait rien de la main gauche.","Indice 5 : Tonton Barnabé est resté à la table d’honneur toute la soirée, photographié sans arrêt.","Indice 6 : la demoiselle d’honneur est gauchère."],
 hints=["Indice bonus 1 : le voleur ne figure sur aucune des photos officielles prises à 18 h 45.","Indice bonus 2 : le prénom du voleur compte huit lettres."])),
 key="mireille",meta=dict(maxAttempts=3))
fri_A=rnd("A",70,"enquete-en-duo","enigma","Enquête en duo",{"points":{"noHint":70,"oneHint":50,"manyHints":30}},[enigma])
fri_B=rnd("B",30,"defi-complicite","validated_task","Défi Complicité",{"minWords":8,"points":{"perPartner":15}},[
 q(dict(text="Écrivez chacun un message d’au moins 8 mots qui commence par « Ce que j’ai remarqué chez toi cette semaine… ». Ne copiez pas l’autre, puis validez son message.",minWords=8,validateLabel="Ce message est sincère et complet"))])

days=[("monday","Lundi","classic",mon_A,mon_B),("tuesday","Mardi","reversed",tue_A,tue_B),("wednesday","Mercredi","double",wed_A,wed_B),("thursday","Jeudi","sudden",thu_A,thu_B),("friday","Vendredi","ultimate",fri_A,fri_B)]
week=dict(season=1,week=1,theme="Premiers regards",tagline="Avant de tout vous dire, voyons ce que vous devinez déjà l’un de l’autre.",
 days=[dict(day=d,label=l,modifier=m,rounds=[a,b]) for d,l,m,a,b in days])
json.dump(week,open("week01.json","w"),ensure_ascii=False,indent=1)
print(sum(len(r["questions"]) for d in week["days"] for r in d["rounds"]),"questions")

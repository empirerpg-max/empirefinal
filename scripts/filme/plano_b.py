"""Os cortes do Lado B, em batidas (130 bpm). A tela se divide conforme os meses enchem; quem canta aparece grande."""
import json, sys
Q, CR = [], []; G = 6
def cel(c, l, n=1, cols=3): w, h = 1920 / cols, 1080 / cols; return [round(c * w + G), round(l * h + G * .75), round(w * n - 2 * G), round(h * n - 1.5 * G)]
def cr(de, ate, mes, art, tit, caixa=None): CR.append(dict(de=de, ate=ate, mes=mes, artista=art, titulo=tit, **(dict(caixa=caixa) if caixa else {})))
def corre(t, mes, itens):
    for clipe, art, tit, cs in itens:
        a = t
        for i, n in cs: Q.append(dict(de=t, ate=t + n, clipe=clipe, cena=i, pulsa=n >= 2)); t += n
        if art: cr(a, t, mes, art, tit)
    return t
def janela(de, clipe, cs, caixa, mes="", art="", tit=""):
    t = de
    for k, (i, n) in enumerate(cs): Q.append(dict(de=t, ate=t + n, clipe=clipe, cena=i, caixas=[[t, *caixa]], nasce=k == 0)); t += n
    if art: cr(de, t, mes, art, tit, caixa)
    return t
def cresce(de, ate, clipe, cena, caixa, mes, art, tit):
    Q.append(dict(de=de, ate=ate, clipe=clipe, cena=cena, caixas=[[de, *caixa], [de + .02, 0, 0, 1920, 1080]], nasce=False)); cr(de + .5, ate, mes, art, tit)
t = corre(0, "", [("alexxa-hills-deal-with-it", "", "", [(17, 2), (14, 1), (15, 1), (7, 2), (13, 1), (9, 1)])])
t = corre(t, "Julho", [("alexxa-hills-deal-with-it", "Alexxa Hills", "deal with it", [(5, 2), (3, 2)]), ("dagny-july", "Dagny", "JULY", [(10, 1), (5, 2)]), ("mark-anne-gray-sailing", "Mark, Anne Gray", "Sailing", [(6, 2)]), ("marco-home", "Marco", "Home", [(0, 1), (6, 2)]), ("rayna-nowhere-road", "Rayna", "Nowhere Road", [(5, 2)]), ("rayna-who-would-i-be-without-you", "Rayna", "Who Would I Be Without You", [(0, 2)])]); assert t == 24, t
t = corre(t, "Agosto", [("emma-babylon", "Emma", "BABYLON", [(13, 2), (10, 2)]), ("loreena-yo-tambien-cai", "LoReina", "Yo También Caí", [(7, 1), (5, 1)]), ("loreena-el-nino", "LoReina", "El Niño", [(4, 2)]), ("loreena-hasta-la-vista", "LoReina, Marco", "Hasta La Vista", [(12, 1), (6, 2)]), ("sa5m-wisdom-tooth", "SA5M", "WISDOM TOOTH", [(0, 3)]), ("samantha-cooper-cursed-blessed", "Samantha Cooper", "CURSED BLESSED", [(1, 2)])]); assert t == 40, t
S = "Setembro"
t = corre(t, S, [("hyun-backstreetboy", "Hyun", "BackstreetBoy", [(3, 2), (5, 1), (6, 1)])])
janela(44, "hyun-backstreetboy", [(2, 4), (3, 2), (4, 2)], cel(0, 0, 2), S, "Hyun", "BackstreetBoy")
janela(45, "loreena-mi-nombre-en-su-boca", [(10, 4), (13, 3)], cel(2, 0), S, "LoReina", "Mi Nombre En Su Boca")
janela(46, "max-gorghan-fuori-rotta", [(0, 6)], cel(2, 1), S, "Max Gorghan", "Fuori Rotta")
janela(47, "annibal-paris-bad-friend", [(11, 5)], cel(0, 2), S, "Anníbal Páris", "Bad Friend")
janela(48, "rose-thompson-boulangerie", [(1, 2), (2, 2)], cel(1, 2), S, "Rose Thompson", "Boulangerie")
janela(49, "zoe-lane-zoe-osbourne", [(8, 3)], cel(2, 2), S, "Zoe Lane", "ZOE OSBOURNE")
cresce(52, 54, "zoe-lane-zoe-osbourne", 11, cel(2, 2), S, "Zoe Lane", "ZOE OSBOURNE"); Q.append(dict(de=54, ate=56, clipe="zoe-lane-zoe-osbourne", cena=7, pulsa=True)); CR[-1]["ate"] = 56
t = corre(56, S, [("eva-bahia", "EVA", "BAHIA", [(0, 1), (3, 3)]), ("emma-abaddon", "Emma", "ABADDON", [(1, 2)]), ("cowboy-fresh-el-club", "Cowboy Fresh", "El Club De Los Corazones Rotos", [(13, 2)]), ("alexxa-hills-dance-till-you-die", "Alexxa Hills", "Dance Till You Die", [(0, 1), (7, 1)]), ("samantha-cooper-fucked-up", "Samantha Cooper", "FUCKED UP", [(3, 1)]), ("marco-housewarm", "Marco", "Housewarm", [(10, 1)]), ("max-gorghan-follia", "Max Gorghan", "Follia", [(6, 1), (1, 2), (9, 1)])]); assert t == 72, t
t = corre(t, "Outubro", [("amanda-brokne-lighthouse", "Amanda Brokne", "Lighthouse", [(2, 2), (0, 2)]), ("matthew-reckoning", "Matthew, SA5M", "Reckoning", [(11, 2), (8, 1)]), ("rayna-i-am-hollywood", "Rayna", "I Am Hollywood", [(13, 2), (12, 1)]), ("loreena-alerta-rojo", "LoReina", "Alerta Rojo", [(4, 2), (8, 1)]), ("max-gorghan-alchimia", "Max Gorghan", "Alchimia", [(5, 1), (11, 2)]), ("angela-stamp-on-it", "Angela, Anne Gray", "Stamp On It", [(0, 2), (2, 1), (3, 1)]), ("brida-bastarda", "Brida", "Bastarda", [(0, 2)]), ("ted-nostalgic-traveller", "TED", "nostalgic traveller", [(1, 1), (2, 1)]), ("alexxa-hills-doppelganger", "Alexxa Hills", "Doppelgänger", [(12, 2)]), ("cowboy-fresh-el-baile-de-los-muertos", "Cowboy Fresh", "El Baile De Los Muertos", [(10, 1), (9, 1)]), ("hayley-wonderwall-beautiful-distortion", "Hayley Wonderwall", "Beautiful Distortion", [(6, 1), (5, 1)]), ("brida-bastarda-remix", "Brida", "Bastarda (FunkItalia Remix)", [(10, 1), (6, 1)])]); assert t == 104, t
N = "Novembro"
corre(104, N, [("dagny-bad-advice", "Dagny", "BAD ADVICE", [(7, 1), (6, 1), (9, 2)])])
janela(108, "dagny-bad-advice", [(3, 4), (11, 2), (2, 2)], cel(1, 1, 2), N, "Dagny", "BAD ADVICE")
janela(109, "marco-arthur-morgan", [(7, 4), (12, 3)], cel(0, 0), N, "Marco", "Arthur Morgan")
janela(110, "brida-funkitalia", [(2, 6)], cel(1, 0), N, "Brida", "FunkItalia Esperienza")
janela(111, "amanda-brokne-core", [(0, 5)], cel(2, 0), N, "Amanda Brokne", "Core")
janela(112, "samantha-cooper-its-over", [(1, 2), (6, 2)], cel(0, 1), N, "Samantha Cooper", "IT’S OVER")
janela(113, "eduarda-papper-theatrical", [(6, 3)], cel(0, 2), N, "Eduarda Papper", "Theatrical")
cresce(116, 118, "eduarda-papper-theatrical", 2, cel(0, 2), N, "Eduarda Papper", "Theatrical"); Q.append(dict(de=118, ate=120, clipe="eduarda-papper-theatrical", cena=5, pulsa=True)); CR[-1]["ate"] = 120
corre(120, N, [("hyun-ducati", "Hyun", "Ducati", [(9, 1), (11, 2), (12, 1)]), ("brida-al-la-al-larme", "Brida", "Al-la-al-larme", [(4, 1), (5, 1)]), ("tainted-ratchet-fight-song", "tainted / ratchet", "FIGHT SONG", [(12, 1), (9, 1)])])
janela(128, "hyun-ducati", [(4, 2), (12, 2), (9, 2), (11, 2)], cel(0, 0, 1, 2), N, "Hyun", "Ducati")
janela(129, "brida-al-la-al-larme", [(6, 3), (5, 2), (3, 2)], cel(1, 0, 1, 2), N, "Brida", "Al-la-al-larme")
janela(130, "tainted-ratchet-fight-song", [(11, 2), (7, 2), (10, 2)], cel(0, 1, 1, 2), N, "tainted / ratchet", "FIGHT SONG")
janela(131, "angela-man-i-need", [(0, 3), (3, 2)], cel(1, 1, 1, 2), N, "Angela", "Man I Need")
D = "Dezembro"
t = corre(136, D, [("ted-oliver", "TED", "oliver", [(0, 2), (10, 1), (8, 1)]), ("ashley-spring-clean", "Ashley Spring", "Clean", [(4, 1)]), ("rayna-dancing-with-a-stranger", "Rayna", "Dancing with a Stranger", [(1, 1)]), ("max-gorghan-paradise-artificiale", "Max Gorghan", "Paradise Artificiale", [(2, 1)]), ("kyeh-close", "KYEH", "CLOSE", [(8, 1)]), ("dagny-tied-to-the-devil", "Dagny", "TIED TO THE DEVIL", [(8, 1)]), ("marco-one-road", "Marco", "One Road", [(3, 1)]), ("clara-kant-thorns", "Clara Kant", "thorns", [(12, 1)]), ("annibal-paris-l-au-dela", "Anníbal Páris", "L’au-delà", [(6, 1)]), ("ted-speakers", "TED", "speakers", [(4, 1)]), ("ted-told-you-so", "TED", "told you so", [(2, 1)]), ("ted-oliver", "TED", "oliver", [(5, 2)])]); assert t == 152, t
json.dump(dict(alvo=130, batidas=152, quadros=Q, creditos=CR), open(sys.argv[1], "w"), ensure_ascii=False, indent=0); print("ok", len(Q), "janelas")

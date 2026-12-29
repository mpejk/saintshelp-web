#!/usr/bin/env python3
"""python3 pipeline/hr_pack.py RAW VECTORS.npy passages.jsonl   →  data/hr/vectors.bin, prior.bin, search.json   (see pack_vectors.py)

prior 0, never shown as an answer (the passage stays in its book): a word the scan may have misread, a foreign quotation,
politics and polemics, or words that could wound someone in trouble."""
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hr_words import Words, WORD
from hr_import import settings
from pack_vectors import learn, pack
COUNSEL = "nasljeduj-hrista duhovni-boj filotea ljubav-isusova duhovni-dnevnik lijek-dusevnim-bolima covjecje-duznosti pomoc-u-bolesti nasi-svakdasnji-griesi".split()
OTHER = "isus-krist zivot-katolicke-crkve sveti-dominik sveti-ignacije-lojolski gospa-sinjska".split()
# In any book but the Scriptures: suicide, beatings, other faiths and peoples, politics, cures by relics told as if they were promised, cremation.
NEVER = re.compile(r"samoub[oi]|samoumor|ubi(o|la|ti|je) (se|sam[aeu]? sebe)|\b(i[sz]?)?[šs]ib(a|u|e|om|ama|aj|ati|anje|an|ali?)\b|batin(a|e|u|om|ama|ati)|bičeva(ti|o) (djec|žen)|[žŽ]idov|[čČ]ifut|\bTur(ci|ak|čin|aka|ke|cima)\b|[mM]uslim|[mM]uhamed|krivovj?er|nev[ij]e?rni(k|ci)|razkolni|[pP]uče moj|protestan|[lL]uter|[kK]alvin|raskolni|šizmati|framazu|slobodn\w* zida|[mM]asoni|socijali|komunis|liberal|[cC]rnac|[cC]rnci|divljac|[cC]igan|spaljiva\w+ (mrtv|leš)|\brat(a|u|ni\w*)?\b.{0,60}\b(kazn|pravedn)")
# Known by book and by words that occur in the passage.
NOT_AN_ANSWER = {
    "povijest-jedne-duse": ["Ja se često ispoređujem s malom zdjelicom", "Sad nemamo više što očekivati", "No ja razumijem, da sve duše mogu biti jednake"],      # damaged by the scan
    "duhovni-boj": ["Makar dakle bila koja duša sami grijeh"],
    "duhovna-razmatranja": ["a ja snimati"],                                          # John 3:30, misread
    "bogoljubnost-za-petak-veliki": ["Od ure šeste, to jest", "Budući ondi jedan sud", "židovi vapijahu", "Nehtjeste se pokoriti"],
    "prirucnik-pocasne-straze": ["Čujmo ono što sam Gospodin"],
    "zivot-svetoga-josipa": ["Hoćemo li da prosudimo", "je svjedok rodjenja Hristova"],
    "sveti-antun-padovanski": ["Jedna pobožna žena jedino", "da im je život odveć", "divojka u gradu Napulju"],
    "propoviedi-o-nauku-krscanskom-4": ["Simon — aru noć", "tudji grieh ne pokarati", "Sdvajati o milosrdju Božjem"],
    "propoviedi-o-nauku-krscanskom-5": ["jo nau — ju", "Zašto se Krist Nazarejin", "Poviest svih vremena", "A ito se je opazilo", "da je proklet", "Još bolie može se spoznati"],
    "propoviedi-o-nauku-krscanskom-6": ["Stjepan neće prestati", "gospodovati nad tobom", "Bit će naime medju njimi"],
    "propoviedi-o-nauku-krscanskom-8": ["Bič drugi, kojim Bog"],
    "pastirski-list-za-korizmu-1915": ["naredila naravni post", "Bezbožni Voltaire", "Duhovnu Pričest u velike"],
    "zivot-gospodina-nasega-isusa-krista": ["I odgovarajući sav narod, reče", "Kao što su ostala čudesa pri smrti", "Zakon je branio dotaknut se gube", "Premda se ovo može o svih razumjeti", "Rekavši Juda: Sagriješih", "Glavari svećenički prem neizmjernu", "Trostruk sud, trostruka kazna", "Tomu nas uči svakidašnje iskustvo"],
    "zivot-isusa-hrista-gudek-3": ["Čudo na smokvi nije samo", "Kad dakle vidje Pilat, da ništa", "Pilat je kao neznabožac čuo", "Šesta ura bijaše o podne", "U Mojsijevu zakonu (V. Mojs", "Od znakova, koji će doći"],
    "zivot-isusa-hrista-gudek-1": ["Iscijeljen čovjek otišao je u hram"],
    "zivot-katolicke-crkve": ["Hudoba paklena, koja ne opstade", "ako smo prisiljeni stanovati", "Ako smo kako treba u pravom vjerozakonu", "Krivi se nauk Muhameda", "Misnik moli po primjeru Isusovu", "tatima i lupežima", "To su tvrdoglavi nevjerci", "Što se tiče odraslih krivovjeraca"],
    "katolicki-katekizam-deharbe": ["ne može u svakoj vjeri spasti", "Zapovijedani posti jesu", "Crkva zabranjuje mješovite"],
    "molitvenica-balenovic": ["Neveruj, da ti tomu možeš", "Samo jedan jediti pohod", "Zar je prosto ljudem raditi zlo"],
    "vrt-bogoljubnosti": ["me hoćeš pogubiti", "i u dno pakla"],
    "ave-maria-molitvenik": ["koliki će biti bačeni u pakao", "Papinstva"],
    "razgovor-s-bogom": ["kojom se kaljaju žene"],
    "zvoncec-nebeski": ["krvoločni", "vječni ponor"],
    "nasi-svakdasnji-griesi": ["Kano što muž, tako i žena mora", "Napokon svaka žena mora biti do groba", "pak se poteplju", "odkuda danas tolika kradja"],
    "dobro-dijete-dobar-mladic-dobar-muz": ["Neposlušno diete nikomu nije milo"],
    "zdrav-razum-i-posteno-srdce": ["Muž je jači, ima dakle upravljati", "Po njimi ženidba"],
    "vojska-srca-isusova-proti-psovki": ["silnoga dušmanina"],
    "katolicka-moralka": ["Tkonavalicesebe", "Ubistvo biva po pravu", "Nečistoća je težak i sramotan", "iglavaženi", "Žena je dužna slušati svoga muža", "Odgajati dijete mučan je posao", "U zakonu Mojsijevu bijaše"],
    "katolicka-apologetika": ["Mišljenje je Protestanata"],
    "veceri-na-zenevskom-jezeru": ["Deville:", "Hainberg:", "Semenov:"],
    "u-skoli-trpljenja": ["Kad se srebro topi", "Niče"],
    "zivoti-svetaca-1": ["Kad bi se Margarita razboljela", "Ima u naše vrijeme dosta ljudi, koji tako malo", "Ako veličinu čovječju valja mjeriti po tom"],
    "zivoti-svetaca-2": ["U ono doba toliko je bilo razbojnika", "Koliko je sv. Pashal bio blag drugim ljudima", "Ferdinando u nj kršćane od svakoga staleža"],
    "zivoti-svetaca-3": ["Kad su svetoga Aurelija srodnici nagovarali", "S odgojom djece još je mučnije", "Pustite mi ovoga danis"],
    "zivoti-svetaca-4": ["Od onoga trenutka izgubi Francisko svu volju", "Kad se Ivan napokon iz tamnice otkupi", "Na otoku Mori življahu ljudožderi"],
    "savrseno-pokajanje": ["Nije baš prava dužnost"],
    "tri-knjige-o-teznji-za-savrsenstvom": ["ne zna, je li ljubav ili srdžbu zaslužio"],
    "pucke-propoviedi-1": ["Mnogostručnih ima", "U ovoj vrsti nevjerstva", "opačino židovska", "Obazrimo se sada kršćani dragi"],
    "pucke-propoviedi-2": ["Ako imadeš sinovah, govori duh", "Bijaše u njekome mjestu vrlo zlo", "Juda znajuć", "Oh Bože, velike sramote"],
    "pucke-propoviedi-3": ["Zato crkva naredjuje i vrlo preporučuje", "No najviše zla ovakovimi nauci", "čuvajmo se dakle svih prevarah", "Tri su dužnosti ženah napram", "ako ćete u srčbi"],
    "homilije-za-sve-nedjelje": ["prorekao sv. Simeon o Židovih", "Oni se do duše mogu neko vrieme", "Čujte žalostim poviest", "Kakva se tu svetogrdja", "Blanka, pobožna francuzka kraljica", "da Bog grešnike ne sluša"],
    "sv-jeronim-poslanice-1": ["Nego oh grdobe", "Hvalim ženidbu, hvalim", "Eva u raju bi djevica", "Slušaj, kćeri, i gledaj", "Pa smiješ kuditi ženidbu", "ovaj dar uzdržljivosti", "koje mršaju od posta", "I samome meni, kad bijah u pustinji", "Ne mogu se nahvaliti otajstva", "biti jad naše Blezile", "Koliko neprilika ima za posljedicu"],
    "sv-jeronim-poslanice-2": ["Nije meni sad potrebe voditi potočić"],
    "srce-marijino": ["Kršćanska ušo, već ti je dosta", "Taj čovjek rodio se u nekom pruskom", "Mi znademo toliko, da nam je najprije", "gdje kršćanska vjera nije jošte"],
    "razmisljaj-ovo-dobro": ["medju najgorjimi možda"],
    "miomirisni-cvjetici": ["Jedan brat htjede da to sam prokuša"],
}
# Known by the heading.
NOT_IN_ANSWERS = {
    "sv-jeronim-poslanice-1": r"Inocenciju|Heliodoru|Onasu",
    "sv-jeronim-poslanice-2": r"Sabinijanu",
    "put-k-unutrasnjem-miru": r"Četvrti dio.*Glava sedma|Priprava na smrt",
    "razmisljaj-ovo-dobro": r"^Grieh|^Smrt|Vječnost|Odgadjanje pokore|Smrt griešnikova|Strahoviti sudovi",
    "kanizlic-promisljanja": r"Dan (šesti|dvadeseti|dvadeset i)|[Ss]ud",
    "miomirisni-cvjetici": r"^(1|24|26|29|38|40)\b",
    "pucke-propoviedi-1": r"Nauk XXXVII\b",
    "pucke-propoviedi-2": r"Nauk (XVIII|XIX|XX|XXI|XXII)\b",
    "pucke-propoviedi-3": r"Nauk (X|XXXI)\b",
    "u-samoci": r"^Ne idi dalje|Smrtni grijeh|O posebnom sudu",
    "tri-knjige-o-teznji-za-savrsenstvom": r"^Knjiga prva.*Glava (četvrta|šesta|petnaesta)\b|^Knjiga treća.*Glava (prva|druga|treća|četvrta|sedma)\b",
    "zivoti-svetaca-4": r"Josafat",
    "lurdska-prikazanja-i-ozdravljenja": r"[Oo]zdravljenj",
    "nasi-svakdasnji-griesi": r"ubojstvo|bludnost",
    "zdrav-razum-i-posteno-srdce": r"Neubij",
    "sto-malih-pripoviedakah-2": r"Prsten|Mali košaričar|Bolja zemlja|Dobar sin",
    "zelis-li-svoju-srecu-zvanje": r"Kušnje|Neprijatelji",
    "katolicka-apologetika": r"Rimska katolička crkva ima jedina",
    "excelsior": r"Beati mundo corde",
    "zarucnica-isusova": r"Devet najljućih|^47\. |^37\. |Tajda|Kortonka",
    "molitvenica-balenovic": r"Smutnja|izvan cerkve",
    "vrt-bogoljubnosti": r"Molitva nad umirućim",
    "zivot-i-nauka-isusa-krista-1": r"\b(6)\. |\b71\. .*\b[3]\. točka|\b77\. .*\b[2]\. točka",
    "zivot-i-nauka-isusa-krista-2": r"\b(130)\. |\b89\. .*\b[3]\. točka|\b124\. .*\b[3]\. točka|\b129\. .*\b[2]\. točka|\b131\. .*\b[2]\. točka|\b132\. .*\b[2]\. točka|\b136\. .*\b[23]\. točka",
    "zivot-i-nauka-isusa-krista-3": r"\b(260|345)\. |\b246\. .*\b[1]\. točka|\b255\. .*\b[3]\. točka|\b288\. .*\b[3]\. točka|\b331\. .*\b[3]\. točka|\b340\. .*\b[1]\. točka|\b344\. .*\b[1]\. točka|\b355\. .*\b[3]\. točka|\b360\. .*\b[2]\. točka|\b365\. .*\b[123]\. točka|\b366\. .*\b[3]\. točka|\b370\. .*\b[13]\. točka",
    "zivot-i-nauka-isusa-krista-4": r"\b(387|389|392|402)\. |\b394\. .*\b[2]\. točka|\b408\. .*\b[1]\. točka|\b409\. .*\b[2]\. točka|\b410\. .*\b[12]\. točka|\b412\. .*\b[1]\. točka|\b415\. .*\b[2]\. točka",
    "obrana-u-borbi-proti-modernom-bezvjerstvu": r"",                      # the whole book: it prints the objections of unbelievers, which mislead alone
    "katolicki-katekizam-deharbe": r"zapreke i zabrane|Građanska ženidba|Mješovita ženidba",                          # marriage law before 1918
    "zivot-gospodina-nasega-isusa-krista": r"Juda se objesi",
    "propoviedi-o-nauku-krscanskom-6": r"o sakramentu ženitbe",                                    # against mixed marriages
    "vjecno-klanjanje": r"Litanije za sjedinjenje",
    "pucki-katekizam-3": r"Dužnosti ženidbenih drugova|Ponovni pad u grijeh",
    "kateheticke-propovijedi-8": r"^(XLIII|XLIV|XLVI)\. ",                    # a wife must bear everything: not for someone who is mistreated
}

for k, v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hr-out.json"), encoding="utf8")).items():   # lists made with the books, see hr_out.py
    NOT_AN_ANSWER[k] = NOT_AN_ANSWER.get(k, []) + v

def doubtful(t, W, names):
    if re.search(r"[^\W\d_][0-9]|(?<![\d:])[0-9][^\W\d_]{2}|[|{}<>=^~\\_■•¢§£€©®™$+*]|\b[b-hjl-np-rt-tv-zč-žB-HJL-NP-RT-TV-ZČ-Ž]\b(?![.'’)])|[a-zčćšžđ][A-ZČĆŠŽĐ]|\[…\]|[a-z]\.[a-z]{3}|[,;:]{2}|(?<!\.)\.\.(?!\.)|[.,][a-zčćšžđ]{3}|\s[;:!?]\s?[;:!?,.]", t): return True
    return any(len(x) > 2 and x[0].islower() and x.lower() not in names and not W.known(x) for x in WORD.findall(t))

def hidden(rows, root):                                # which passages are never shown; they need no vector either (hr_embed.py)
    W = Words(root); S = settings(); seen = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hr-seen.json"), encoding="utf8")); names = {k: {n.lower() for n in o.get("names", [])} | set(seen.get(k, "").split()) for k, o in S.items()}; holy = {k for k, o in S.items() if o.get("shelf") == "scripture"}
    never = np.array([x["b"] not in holy and bool(NEVER.search(x["t"])) for x in rows])
    for k, v in NOT_AN_ANSWER.items():
        for w in v:
            if not any(x["b"] == k and w in x["t"] for x in rows): print("NOT FOUND, the text has changed:", k, w)
    for k, v in NOT_IN_ANSWERS.items():
        if not any(x["b"] == k and re.search(v, x["h"]) for x in rows): print("NOT FOUND, the text has changed:", k, v)
    return never | np.array([doubtful(re.sub(r" (?:" + "|".join(S.get(x["b"], {}).get("words", ["(?!)"])) + r") (?=[^\W\d_])", " ", x["t"]), W, names[x["b"]]) or bool(re.search(NOT_IN_ANSWERS.get(x["b"], r"(?!)"), x["h"])) or any(w in x["t"] for w in NOT_AN_ANSWER.get(x["b"], [])) for x in rows]), never

if __name__ == "__main__":
    root, vec, rows = sys.argv[1:4]; V = np.load(vec).astype(np.float32); rows = [json.loads(l) for l in open(rows, encoding="utf8")]; assert len(V) == len(rows)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../data/hr"); hide, never = hidden(rows, root); info = pack(V, out)
    book = np.array([x["b"] for x in rows]); pos, neg = np.isin(book, COUNSEL) & ~hide, np.isin(book, OTHER) & ~hide; m = pos | neg; y = pos[m].astype(np.float32)
    b, c = learn(V[m], y, np.where(y > 0, .5 / pos.sum(), .5 / neg.sum()).astype(np.float32)); p = 1 / (1 + np.exp(-(V @ b + c)))
    p = p * np.clip(np.array([len(x["t"].split()) for x in rows]) / 45, .3, 1)
    np.where(hide, 0, np.clip(p * 255, 1, 255)).astype(np.uint8).tofile(out + "/prior.bin")
    old = json.load(open(out + "/search.json")) if os.path.exists(out + "/search.json") else {}
    json.dump({**old, "total": len(V), **info}, open(out + "/search.json", "w"))
    for k in dict.fromkeys(book): print(f"{k}: {(book == k).sum()} passages, {100 * hide[book == k].mean():.0f}% kept out of the results")
    print(int(never.sum()), "by a word in NEVER"); print(len(V), "passages,", int(hide.sum()), "kept out; counsel mean", p[pos].mean().round(2), "other mean", p[neg].mean().round(2))

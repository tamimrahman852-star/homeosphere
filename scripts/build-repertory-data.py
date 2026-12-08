#!/usr/bin/env python3
"""Builds the compact files used by the "with Materia Medica" toggle.
Usage: python3 scripts/build-repertory-data.py kent_repertory_bilingual.json materia_medica_min.json
When data changes, bump the version in the output names and in RepertoryMM.tsx (files are cached for a year).
"""
import json, sys, unicodedata

# Hand-checked abbreviation -> Materia Medica entry. Anything not listed is deliberately left unlinked.
MAP = """
abies-c=ABIES NIGRA|abies-n=ABIES NIGRA|abrot=ABROTANUM|absin=ABSINTHIUM|acet-ac=ACETIC ACID|acon=ACONITUM NAPELLUS|act-sp=ACTEA SPICATA|aesc=AESCULUS HIPPOCASTANUM|aeth=AETHUSA CYNAPIUM|agar=AGARICUS MUSCARIUS|agn=AGNUS CASTUS|ail=AILANTHUS GLANDULOSA|all-c=ALLIUM CEPA|all-s=ALLIUM SATIVUM|alum=ALUMINA|alumn=ALUMEN|ambr=AMBRA GRISEA|am-c=AMMONIUM CARB|am-m=AMMONIUM MURIATICUM|aml-n=AMYL NITROSUM|amyl-n=AMYL NITROSUM|ang=ANGUSTURA VERA|ant-c=ANTIMONIUM CRUDUM|ant-t=ANTIMONIUM TARTARICUM|anthr=ANTHRACINUM|apis=APIS MELLIFICA|aral=ARALIA RACEMOSA|aran=ARANEA DIADEMA|arg-m=ARGENTUM METALLICUM|arg-n=ARGENTUM NITRICUM|arn=ARNICA|ars=ARSENICUM ALBUM|ars-i=ARSENICUM IODATUM|arum-t=ARUM TRIPHYLLUM|arund=ARUNDO|asaf=ASAFOETIDA|asar=ASARUM EUROPUM|aster=ASTERIAS RUBENS|aur=AURUM METALLICUM
bad=BADIAGA|bapt=BAPTISIA|bar-c=BARYTA CARB|bar-m=BARYTA MURIATICA|bell=BELLADONNA|benz-ac=BENZOICUM ACIDUM|berb=BERBERIS VULGARIS|bism=BISMUTHUM|bor=BORAX|bov=BOVISTA|brom=BROMIUM|bry=BRYONIA
cact=CACTUS GRANDIFLORUS|calad=CALADIUM SEGUINUM|calc-f=CALCAREA FLUORICA|calc-p=CALCAREA PHOSPHORICA|calc-s=CALCAREA SULPHURICA|camph=CAMPHORA|cann-i=CANNABIS INDICA|cann-s=CANNABIS SATIVA|canth=CANTHARIS|carb-ac=CARBOLICUM ACIDUM|carb-an=CARBO ANIMALIS|card-m=CARDUUS MARIANUS|caul=CAULOPHYLUM|caust=CAUSTICUM|cham=CHAMOMILLA|chel=CHELIDONIUM MAJUS|chin=CINCHONA OFFICINALIS|chin-a=CHININUM ARSENICOSUM|chin-s=CHININUM SULPHURICUM|cic=CICUTA VIROSA|cist=CISTUS CANADENSIS|clem=CLEMATIS ERECTA|cocc=COCCULUS|coc-c=COCCUS CACTI|coff=COFFEA CRUDA|colch=COLCHICUM|coloc=COLOCYNTHIS|con=CONIUM|croc=CROCUS SATIVA|crot-h=CROTALUS HORRIDUS|crot-t=CROTON TIGLIUM|cupr=CUPRUM METALLICUM|cupr-ar=CUPRUM ARSENITUM|cycl=CYCLAMEN
daph=DAPHNE INDICA|dig=DIGITALIS|dios=DIOSCOREA VILLOSA|dros=DROSERA|dulc=DULCAMARA|elaps=ELAPS CORALLINUS|eup-per=EUPATORIUM PERFOLIATUM|eup-pur=EUPATORIUM PURPUREUM|euphr=EUPHRASIA
ferr=FERRUM METALLICUM|ferr-i=FERRUM IODATUM|ferr-p=FERRUM PHOSPHORICUM|fl-ac=FLUORICUM ACIDUM|gels=GELSEMIUM|glon=GLONOINUM|graph=GRAPHITES|grat=GRATIOLA|guaj=GUAIACUM|ham=HAMAMELIS VIRGINICA|hell=HELLEBORUS|hep=HEPAR SULPHURIS CALCAREUM|hydr=HYDRASTIS|hyper=HYPERICUM|ign=IGNATIA|ip=IPECACUANHA|iris=IRIS VERSICOLOR
kali-ar=KALI ARSENICUM|kali-bi=KALI BICHROMICUM|kali-br=KALI BROMATUM|kali-c=KALI CARBONICUM|kali-chl=KALI CHLORICUM|kali-i=KALI HYDRIODICUM|kali-p=KALI PHOSPHORICUM|kali-s=KALI SULPHURICUM|kalm=KALMIA LATIFOLIA|kreos=KREOSOTUM
lac-c=LAC CANINUM|lac-d=LAC DEFLORATUM|lach=LACHESIS|lact-ac=LACTICUM ACIDUM|laur=LAUROCERASUS|led=LEDUM|lil-t=LILIUM TIGRINUM|lyc=LYCOPODIUM
mag-c=MAGNESIA CARBONICA|mag-m=MAGNESIA MURIATICA|mag-p=MAGNESIA PHOSPHORICA|med=MEDORRHINUM|meny=MENYANTHES|meph=MEPHITIS|merc-c=MERCURIUS CORROSIVUS|merc-cy=MERCURIUS CYANATUS|merc-d=MERCURIUS DULCIS|merc-i-f=MERCURIUS IODATUS FLAVUS|merc-i-r=MERCURIUS IODATUS RUBER|mez=MEZEREUM|mill=MILLEFOLIUM|mosch=MOSCHUS|mur-ac=MURIATICUM ACIDUM|murx=MUREX
naja=NAJA TRIPUDIANS|nat-a=NATRUM ARSENICUM|nat-c=NATRUM CARBONICUM|nat-m=NATRUM MURIATICUM|nat-p=NATRUM PHOSPHORICUM|nat-s=NATRUM SULPHURICUM|nit-ac=NITRICUM ACIDUM|nux-m=NUX MOSCHATA|nux-v=NUX VOMICA|olnd=OLEANDER|onos=ONOSMODIUM|ox-ac=OXALICUM ACIDUM
petr=PETROLEUM|ph-ac=PHOSPHORICUM ACIDUM|phos=PHOSPHORUS|phyt=PHYTOLACCA|pic-ac=PICRICUM ACIDUM|plat=PLATINA|plb=PLUMBUM METALLICUM|podo=PODOPHYLLUM|psor=PSORINUM|puls=PULSATILLA|pyrog=PYROGENIUM
ran-b=RANUNCULUS BULBOSUS|ran-s=RANUNCULUS SCELERATUS|rat=RATANHIA|rheum=RHEUM|rhod=RHODODENDRON|rhus-t=RHUS TOXICODENDRON|rhus-v=RHUS VENENATA|rumx=RUMEX CRISPUS|ruta=RUTA GRAVEOLENS
sabad=SABADILLA|sabin=SABINA|samb=SAMBUCUS NIGRA|sang=SANGUINARIA|sars=SARSAPARILLA|sec=SECALE CORNUTUM|sel=SELENIUM|seneg=SENEGA|sep=SEPIA|sil=SILICEA|spig=SPIGELIA|spong=SPONGIA TOSTA|squil=SQUILLA MARITIMA|stann=STANNUM|staph=STAPHISAGRIA|stram=STRAMONIUM|stront=STRONTIA|sulph=SULPHUR|sul-ac=SULPHURICUM ACIDUM|symph=SYMPHYTUM|syph=SYPHILINUM
tab=TABACUM|tarax=TARAXACUM|tell=TELLURIUM|ter=TEREBINTHINA|teucr=TEUCRIUM MARUM|ther=THERIDION|thuj=THUJA OCCIDENTALIS|tub=TUBERCULINUM|urt-u=URTICA URENS|ust=USTILAGO MAYDIS|valer=VALERIANA|verat=VERATRUM ALBUM|verat-v=VERATRUM VIRIDE|verb=VERBASCUM|viol-o=VIOLA ODORATA|viol-t=VIOLA TRICOLOR|zinc=ZINCUM METALLICUM|zing=ZINGIBER
"""
link = dict(p.split("=", 1) for p in MAP.replace("\n", "|").split("|") if p)
nfc = lambda s: unicodedata.normalize("NFC", s)
kent, mm = (json.load(open(f, encoding="utf-8")) for f in sys.argv[1:3])

def table():
    items, ids = [], {}
    def add(v):
        if v not in ids:
            ids[v] = len(items); items.append(v)
        return ids[v]
    return items, add
chapters, ch = table()
rubrics, ru = table()
rows = []
for x in kent:
    en = [x["chapter_en"], x["rubric_en"], x["sub_rubric_en"]]
    bn = [nfc(x[k]) for k in ("chapter_bn", "rubric_bn", "sub_rubric_bn")]
    bn = [b if b != e else "" for b, e in zip(bn, en)]  # store Bangla only where it differs
    rows.append([ch((en[0], bn[0])), ru((en[1], bn[1])), en[2], bn[2], "|".join(x["remedies"])])

by_name = {e["remedy_upper"]: e for e in mm}
missing = sorted(set(link.values()) - set(by_name))
if missing: print("Not in this Materia Medica file:", missing)
link = {a: n for a, n in link.items() if n in by_name}
entries = {n: {k: by_name[n][k] for k in ("remedy", "common_name", "overview", "sections")} for n in sorted(set(link.values()))}

def save(name, data):
    json.dump(data, open("public/repertory/" + name, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
save("kent-bn.v1.json", {"c": chapters, "r": rubrics, "d": rows, "link": link})
save("mm.v1.json", entries)
print(len(rows), "rubrics,", len(link), "abbreviations,", len(entries), "remedies")

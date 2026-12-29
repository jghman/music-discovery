"""Voice and type of voice of each song (columns 4 and 5 of songs.json).

The measured values are often wrong, so three sources are joined:
1. the measured voice and 63 other measurements of the sound, with a model that learned from artists of known voice;
2. all the songs of the artist: most artists nearly always sing, or never;
3. the lists below. They were written by a language model from its knowledge of the artists, and compared with MusicBrainz for about 130 singers.

python3 tools/voice/voice.py MEASUREMENTS          the test: every known artist is once treated as unknown
python3 tools/voice/voice.py MEASUREMENTS write    writes songs.json. Then run: node tools/random_lists.js

MEASUREMENTS is the folder with lowr.jsonl and high.json (extra-measurements.tgz). It is too large for this repository: ask the owner.
data/voice-measured.json has the original measured values. Needs numpy and scikit-learn. Accepted corrections of listeners must be applied again after "write"."""
import json, os, re, sys
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier as Boost

MEN="""Die Ärzte|Die Toten Hosen|Serge Gainsbourg|The Beatles|Georges Brassens|Wise Guys|Queen|Rush|Bruce Springsteen|Queensrÿche|Manic Street Preachers|Blumentopf|Steve Earle|of Montreal|Depeche Mode|Willie Nelson|Beatsteaks|Corrosion of Conformity|Bernard Lavilliers|The Peacocks|Jethro Tull|Blind Guardian|Today Is the Day|Saves the Day|Seminaarinmäen mieslaulajat|Midnight Oil|Dropkick Murphys|Edguy|Max Herre|Jonathan Coulton|R. Kelly|Dendemann|Die Fantastischen Vier|Diary of Dreams|Billy Joel|2Pac|Hubert-Félix Thiéfaine|Fountains of Wayne|Symphony X|The Acacia Strain|KRS-One|Umse|Screamin' Jay Hawkins|Mad Sin|Billy Idol|Queens of the Stone Age|They Might Be Giants|Electric Wizard|Fettes Brot|Eminem|Marvin Gaye|Muse|Bruce Springsteen & The E Street Band|Rammstein|Randy Newman|Billy Talent|Dick Annegarn|Turbostaat|Peter Tosh|…But Alive|Noir Désir|The Doors|Apoptygma Berzerk|Hot Water Music|Savatage|Bon Jovi|Claude Nougaro|The Who|Clueso|Bela B.|Freundeskreis|Massive Töne|The Cat Empire|Ramones|Millencolin|…And You Will Know Us by the Trail of Dead|Afrob|Sting|Machinae Supremacy|Mark Knopfler|The Brian Jonestown Massacre|Electric Six|ClickClickDecker|Captain PlanET|Rise Against|David Bowie|Dire Straits|Guns N' Roses|Grateful Dead|Casper|The Movement|Farin Urlaub Racing Team|Tribute to Nothing|Erste Allgemeine Verunsicherung|Those Poor Bastards|Dick Brave & The Backbeats|The Bronx|Shearwater|INXS|Main Concept|Beastie Boys|ASP|Jedi Mind Tricks|Héroes del Silencio|Aesop Rock|Ed Sheeran|Sigur Rós|Linkin Park|The Rolling Stones|Led Zeppelin|mc chris|Jacques Higelin|Joe Cocker|Alice Cooper|Revocation|Placebo|James Brown|Chris de Burgh|John Lee Hooker|Deep Purple|The Clash|Eins Zwo|AC/DC|MC Clemens|Dominici|Great Big Sea|Nick Drake|The Strokes|Nirvana|Desmond Dekker|Equilibrium|Black Rebel Motorcycle Club|Black|James Taylor|Steve Earle & The Dukes|Stabbing Westward|Farin Urlaub|Manowar|Kill Hannah|Weezer|No Use for a Name|Opeth|Jupiter Jones|Eric Fish & Friends|Iron Butterfly|Me First and the Gimme Gimmes|Radiohead|Nico Suave|Tinariwen|Terrorgruppe|Sea Wolf|The Arrogant Worms|Foo Fighters|The Hold Steady|Téléphone|SupaJan|Green Day|Alphaville|Reverend Bizarre|Favez|Our Last Night|Kanye West|In Extremo|Saltatio Mortis|Our Lady Peace|KISS|MC Frontalot|Lars Frederiksen and the Bastards|Brand New|Monster Magnet|Strapping Young Lad|Erasure|Fine Young Cannibals|Union Youth|Jason Mraz|Franz Ferdinand|Oingo Boingo|Bratze|The Busters|Usher|The Specials|Flowin Immo|Curse|Torch|Bérurier Noir|Timber Timbre|Ludacris|Madness|Kyuss|Bonfire|Bollock Brothers|Jan Delay|Fünf Sterne deluxe|Sólstafir|Jay Sean|Absolute Beginner|The Mars Volta|Manu Chao|The Darkness|VNV Nation|Gandalf Murphy and the Slambovian Circus of Dreams|Bad Boys Blue|Seeed|Leonard Cohen|Pet Shop Boys|Bob Dylan|Sister Double Happiness|Antitainment|New Order|Dream Theater|Genesis|Nine Inch Nails|Asa|"Weird Al" Yankovic|“Weird Al” Yankovic|Thees Uhlmann|Samy Deluxe|Gentleman|Michael Jackson|Bryan Adams|Nelly|Keziah Jones|Tyler, The Creator|Lupe Fiasco|Sufjan Stevens|Jimi Hendrix|Peacefull James|-M-|‐M‐|Aldebert|Vincent Malone|Chuck Ragan|Raappana|Thomas Fersen|Victor Démé|Pede B|Denyo|Hausmarke|Taj Mahal|Alain Schneider|Washboard Hank|Gorillaz"""
WOMEN="""Tori Amos|モーニング娘。|Candye Kane|Over the Rhine|Do As Infinity|Blackmore's Night|Marcia Ball|Happy Rhodes|Every Little Thing|KOKIA|eufonius|Hayley Westenra|Epica|Erin McKeown|Alanis Morissette|Victoria Spivey|the brilliant green|Cesária Évora|Cyndi Lauper|下川みくに|Edenbridge|Joss Stone|Ingrid Michaelson|Taylor Swift|moumoon|Lucinda Williams|Annett Louisan|t.A.T.u.|Christina Aguilera|Buono!|Lia|Anastacia|Celtic Woman|angela|Portishead|Fiona Apple|大塚愛|Tommy heavenly⁶|タイナカサチ|Kalafina|Within Temptation|Enya|Evanescence|Lana Del Rey|℃-ute|supercell|ABBA|Emma Shapplin|Katy Perry|Nina Simone|ステレオポニー|YUI|Musica nuda|Marilyn Monroe|Emily Loizeau|Indigo Girls|いとうかなこ|SKE48|fripSide|Michèle Bernard|Bonnie Tyler|Lady Gaga|Stream of Passion|W|UNDER17|Jack Off Jill|Lycia|Sara Bareilles|Joydrop|bôa|Mika Bomb|志方あきこ|Alizée|ノースリーブス|安倍麻美|ミニモニ。|After Forever|Tommy february⁶|Björk|KOTOKO|Jex Thoth|Blood Ceremony|Perfume|Lisa Ekdahl|霜月はるか|Amparo Sánchez|Missy Elliott|Morcheeba|alan|Garbage|吉川友|savage genius|Iris DeMent|Jenny Lewis|Barbara|Anne Sylvestre|Le Mystère des voix bulgares|Switchblade Symphony|Carla Olson|Eurythmics|Rihanna|FictionJunction YUUKA|FictionJunction|Joan Osborne|Gillian Welch|Euzen|Sinéad O’Connor|Céline Dion|中川翔子|The Butchies|The Creepshow|kukui|Amberian Dawn|PJ Harvey|MELL|タンポポ|Amy Winehouse|The Dresden Dolls|Kylie Minogue|Zap Mama|Ilona Mitrecey|Loreena McKennitt|Joni Mitchell|Ella Fitzgerald|Adele|Norah Jones|初音ミク|May'n|中島愛|みとせのりこ|Malia|P!nk|Jennifer Lopez|GUMI|竹達彩奈|深田恭子|M.I.A.|Lydia Loveless|riya|Agnes Obel|Angelzoom|Kim Wilde|Kelly Clarkson|坂本真綾|Neko Case|真野恵里菜|KAORI|安東ウメ子|Eténèsh Wassié|Josefine Cronholm"""
BOTH="""Deine Lakaien|Blutengel|The White Stripes|Dead Can Dance|Omnia|Ayreon|Lacrimosa|Belle and Sebastian|Schandmaul|Faun|Clannad|Yo La Tengo|Devin Townsend Project|Sonic Youth|Architecture in Helsinki|Arcade Fire|The Black Eyed Peas|Avantasia|van Canto|QNTAL|Blonde Redhead|Draconian|Abney Park|Trans-Siberian Orchestra|Gregorian"""
NONE="""John Williams|James Newton Howard|Thomas Newman|Howard Shore|Jerry Goldsmith|Jean Sibelius|James Horner|Ennio Morricone|Pyotr Ilyich Tchaikovsky|Ludwig van Beethoven|Basil Poledouris|Miles Davis|Dietrich Buxtehude|David Newman|Stu Phillips|植松伸夫|Alan Silvestri|Alex North|中川幸太郎|Michael Giacchino|Martin O’Donnell & Michael Salvatori|John Powell|根岸貴幸|崎元仁|中河健 & 阿知波大輔 & 土屋暁|Stephen Warbeck|Joel McNeely|Edward Shearmur|Ornette Coleman|Elmer Bernstein|浜渦正志|光田康典|Christopher Lennertz|Ramin Djawadi|Elliot Goldenthal|Carlo Siliotto|Danny Elfman|Hans Zimmer|Disasterpeace|Michael Z. Land|Josh Whelchel|Alexandre Desplat|Andreas Vollenweider|Murray Gold|Lalo Schifrin|C418|John Barry|Arms and Sleepers|Nikos Skalkottas|Ken Thorne|Franz Waxman|City of Prague Philharmonic Orchestra|Alec Holowka|ZUN|John Ottman|Howard, James Newton|中河健 & 阿知波大輔|dB soundworks|Erich Kunzel and the Cincinnati Pops Orchestra|Javier Navarrete|七瀬光|Yom|Klaus Badelt, Ian Honeyman & Christopher Carmichael|Erwin Schulhoff|Frédéric Chopin (Ohlsson)|Chris Hülsbeck|Jake Kaufman|Bruce Broughton|Claudio Arrau [APR 5631]|HyperDuck SoundWorks|Alexander Courage|Brian Tyler|Trevor Rabin|David Garrett|Gabriel Yared|Ron Jones|Edvard Grieg|Cliff Eidelman|Antonín Dvořák|Alfred Newman|JT Bruce|Joakim Sandberg|Klaus Badelt|Jesper Kyd|Frédéric Chopin|Dave Grusin|三澤康広|佐橋俊彦|Neville Marriner, Academy of St Martin in the Fields|zircon|John Williams & The Boston Pops Orchestra|Shirley Walker|岩田匡治|Hans Zimmer & James Newton Howard|Paul Badura-Skoda|Al Di Meola|Modest Mussorgsky|David Shire|John Debney|Choro Club|Eirik Suhrke|Terence Blanchard|Russell Brower & Laurence Juber|Kan R. Gao|Labeque, Katia and Marielle|Chiara Banchini, Ensemble 415|Animals as Leaders|Didier Malherbe|Geza Anda|Trevor Morris|Hitoshi Sakimoto|Mark Isham|Stephen Lavelle|Austin Wintory|Mark Mancina|Martha Argerich I|Erik Satie|Henry Mancini|Hadouk Trio|Henry Jackman|Daniel Olsén|Theodore Shapiro|中河健|Mark Holdaway|Ibrahim Maalouf|Jorge Bolet I|Antonio Rosetti|桜庭統|Stephen Rippy|Don Byas|Dizzy Gillespie|Michael Kamen|Randy Edelman|Bill Evans|Herbie Hancock|Weather Report|Boards of Canada|Aphex Twin|Apocalyptica|Ludovico Einaudi|Paco de Lucía|Liquid Tension Experiment|The Crystal Method|Eklipse"""
sp=lambda t:t.replace('\n','|').split('|')
MEN,WOMEN,BOTH,NONE=map(sp,(MEN,WOMEN,BOTH,NONE))

P = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
if len(sys.argv) < 2: sys.exit(__doc__)
S = json.load(open(P + 'songs.json', encoding='utf8')); LB = json.load(open(P + 'labels.json')); G = LB['genres']; M = np.array(LB['mask']); N = len(S)
v, f = (np.array(x, float) for x in json.load(open(P + 'data/voice-measured.json')))
low = {r[0]: r[1:] for r in map(json.loads, open(sys.argv[1] + '/lowr.jsonl'))}; high = json.load(open(sys.argv[1] + '/high.json'))
X = np.column_stack([np.array([[np.nan if a is None else a for a in low[s[0]]] + high[s[0]] for s in S], float), np.array([[ord(c) - 63 for c in s[14]] for s in S], float), v, f])
A = np.array([re.split(r'\s+(?:feat|ft)\b', s[2])[0] for s in S]); names, g = np.unique(A, return_inverse=True); n = np.bincount(g); K = len(names)
of = lambda *L: np.any([(M >> G.index(k) & 1) == 1 for k in L], 0)
main = np.array([next((k for k in range(len(G)) if m >> k & 1), len(G)) for m in M]); kind = np.zeros(K, int); kind[g] = main # the first genre of each artist
INS = re.compile(r'\binstrumental\b|\binstr\.|karaoke|off vocal|backing track', re.I)
ODD = re.compile(r'\bintro\b|interlude|outro|overture|theme|remix|dub\b|skit|prelude|reprise|instr|mix\b', re.I)
SING = re.compile(r'kantat|cantat|motett?e?\b|motet|\baria\b|arie\b|recitativ|choral\b|chorale\b|chorus|chœur|coro\b|lied(er)?\b|\bsongs?\b|missa|\bmass\b|messe\b|requiem|kyrie|gloria|credo|sanctus|agnus|magnificat|psalm|passion|vesp|stabat|ave maria|te deum|madrigal|\bduett?o?\b|oratori|weihnachts', re.I)
PLAY = re.compile(r'orgel|organ|piano|klavier|prelude|präludium|praeludium|fug[ae]|chorale? prelude|choralvorspiel|sinfoni|sonat|concert|suite|toccata|variation|quartet|without words|ohne worte|instrumental|overture|ouvert', re.I)
title, odd = (np.array([bool(r.search(s[1])) for s in S]) for r in (INS, ODD))
men, women, sing, none = (np.isin(A, L) for L in (MEN, WOMEN, MEN + WOMEN + BOTH, NONE)); every = np.ones(N, bool)

def odds(yes, no, extra=None):
    """How much more probable the sound of each song is with "yes" than with "no" (logarithm). Every artist counts with the square root of its songs, and both sides have the same total."""
    q = np.where(yes | no)[0]; y = (~no)[q] * 1; w = (np.ones(N) if extra is None else extra)[q] / np.sqrt(n[g[q]])
    for k in (0, 1): w[y == k] /= w[y == k].sum()
    p = Boost(max_iter=200, learning_rate=.06, l2_regularization=10, min_samples_leaf=60, random_state=0).fit(X[q], y, sample_weight=w * len(q) / 2).predict_proba(X)[:, 1]
    return np.clip(np.log(p / (1 - p)), -4, 4)

def pooled(l, known, weight, power, start, ends, sure, limits):
    """Joins the sound of each song with the share of "yes" songs of its artist (EM algorithm). known: 1 yes, 0 no, -1 unknown."""
    e = np.exp(l * power); th = np.full(K, start); a0 = th.copy(); m = np.bincount(g, weights=weight)
    for _ in range(60):
        t = np.bincount(g, weights=th[g] * e / (th[g] * e + 1 - th[g]) * weight)
        for k in range(len(G) + 1):
            z = (kind == k) & (m > .5)
            if z.sum() > 5: a0[z] = np.clip((t[z] / m[z]).mean(), *limits)
        th = np.clip((t + a0) / (m + 1), *ends); th[known == 1], th[known == 0] = sure
    return th[g] * e / (th[g] * e + 1 - th[g]), th

VOICE = dict(start=.6, ends=(.02, .985), sure=(.985, .03), limits=(.03, .97)); TYPE = dict(start=.4, ends=(.03, .97), sure=(.98, .02), limits=(.1, .9))
heavy = np.where(title, 8., 1.); ok = ~title & ~odd
voice_odds = lambda use: odds(use & sing & ok, use & (none | title), heavy)
type_odds = lambda use: odds(use & women & ok, use & men & ok)
def flags(yes, no): k = np.full(K, -1); k[g[yes]] = 1; k[g[no]] = 0; return k

def test():
    for nm, yes, no, sound, old, how in (('voice', sing, none, voice_odds, v, VOICE), ('women', women, men, type_odds, f, TYPE)):
        k0 = flags(yes, no); new = np.full(N, np.nan)
        for h in np.array_split(np.random.default_rng(3).permutation(np.where(k0 >= 0)[0]), 5):
            out = np.isin(g, h); k = k0.copy(); k[h] = -1; new[out] = pooled(sound(~out), k, np.ones(N), .5, **how)[0][out]
        a = yes & ok; b = no & (ok if nm == 'women' else every)
        print(f'{nm}: yes right {100 * np.mean(old[a] >= 50):.0f}% -> {100 * np.mean(new[a] >= .5):.0f}%, no right {100 * np.mean(old[b] < 50):.0f}% -> {100 * np.mean(new[b] < .5):.0f}%')

def write():
    k1 = flags(sing, none); l = voice_odds(every); p, th = pooled(l, k1, np.ones(N), .5, **VOICE); e = np.exp(l * .5)
    # Electronic music, jazz, scores: the learned examples do not represent them. Only the measured voice and the artist count there.
    care = of('electronic', 'jazz', 'new age', 'soundtrack', 'video games & anime') & ~of('classical'); classical = of('classical')
    place = np.digitize(v, [0, 5, 15, 30, 50, 70, 85, 95, 101]) - 1; share = lambda m: (np.bincount(place[m], minlength=8) + 5) / (m.sum() + 40)
    p = np.where(care, pooled(np.log(share(sing & ok) / share(none | title))[place], k1, np.ones(N), 1., **VOICE)[0], p)
    # Classical music: the measured value, except titles such as cantata or aria
    sung = np.array([bool(SING.search(s[1])) and not PLAY.search(s[1]) for s in S]); p = np.where(classical, np.where(sung, np.maximum(.75, v / 100), v / 100), p)
    weak = odd & (th[g] > .5) & ~care & ~classical; t2 = th[g] * .6; p[weak] = (t2 * e / (t2 * e + 1 - t2))[weak]; p[title] = .02 # an intro or a theme often has no voice
    q = pooled(type_odds(every), flags(women, men), (p > .5) * 1., .5, **TYPE)[0]; q = np.where(classical, f / 100, q)
    a, b = (np.clip(np.round(100 * x), 0, 100).astype(int) for x in (p, q)); same = sum(r[4] == x and r[5] == y for r, x, y in zip(S, a, b))
    for r, x, y in zip(S, a, b): r[4], r[5] = int(x), int(y)
    open(P + 'songs.json', 'w', encoding='utf8').write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in S) + '\n]\n'); print(f'{N - same} songs changed')

write() if sys.argv[2:] == ['write'] else test()

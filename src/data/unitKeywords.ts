import { toUnitSlug } from "./unitSlug";

/**
 * Extra search keywords per unit ID:
 * - Anime / franchise names & common abbreviations
 * - Full character names & alternate romanizations
 * - Common nicknames & spelling variations
 */
export const UNIT_EXTRA_KEYWORDS: Record<string, string[]> = {
  // ── New Units ──
  "trello-lady-melonswag": [
    "high school dxd", "dxd", "highschool dxd", "xenovia quarta", "xenovia",
    "durandal", "excalibur", "melonswag", "shiny xenovia",
  ],
  "trello-lady": [
    "high school dxd", "dxd", "highschool dxd", "xenovia quarta", "xenovia",
    "durandal", "excalibur",
  ],
  "ice-witch-all-seeing": [
    "konosuba", "kono suba", "gods blessing on this wonderful world",
    "wiz", "lich", "all seeing", "shiny wiz",
  ],
  "ice-witch": [
    "konosuba", "kono suba", "gods blessing on this wonderful world",
    "wiz", "lich",
  ],
  "harrison-resurrection": [
    "bleach", "tybw", "espada", "tier harribel", "tia harribel", "halibel",
    "harribel", "tres espada", "arrancar", "resurreccion",
  ],
  "harrison": [
    "bleach", "tybw", "espada", "tier harribel", "tia harribel", "halibel",
    "harribel", "tres espada", "arrancar",
  ],
  "the-guardian-team-captain": [
    "final fantasy", "final fantasy x", "ffx", "ff10", "wakka", "blitzball",
    "besaid aurochs", "team captain",
  ],
  "the-guardian": [
    "final fantasy", "final fantasy x", "ffx", "ff10", "tidus", "blitzball",
    "zanarkand",
  ],
  "prince-of-layabouts-skull-knight": [
    "berserk", "fairy tail", "ft", "skull knight", "makalov", "makarov",
    "guts", "dreyar", "guild master",
  ],
  "prince-of-layabouts": [
    "fairy tail", "ft", "makalov", "makarov", "makarov dreyar", "guild master",
  ],
  "pineapple-ts": [
    "one piece", "op", "marco", "marco the phoenix", "whitebeard pirates",
    "phoenix", "timeskip", "pineapple",
  ],
  "pineapple": [
    "one piece", "op", "marco", "marco the phoenix", "whitebeard pirates",
    "phoenix",
  ],
  "sunshine-box-3-shiny": ["box", "crate", "summer", "sunshine", "shiny box", "sb"],
  "sunshine-box-2-shiny": ["box", "crate", "summer", "sunshine", "shiny box", "sb"],
  "sunshine-box-1-shiny": ["box", "crate", "summer", "sunshine", "shiny box", "sb"],
  "sunshine-box-3": ["box", "crate", "summer", "sunshine"],
  "sunshine-box-2": ["box", "crate", "summer", "sunshine"],
  "sunshine-box-1": ["box", "crate", "summer", "sunshine"],

  // ── Top S Tier ──
  "demise": [
    "death note", "dn", "rem", "rem shinigami", "shinigami", "votw",
  ],
  "demise-pure": [
    "death note", "dn", "rem", "rem shinigami", "shinigami", "pure",
  ],
  "lucina": [
    "cyberpunk", "cyberpunk edgerunners", "edgerunners", "lucy", "lucyna",
    "lucyna kushinada", "netrunner",
  ],
  "lucina-pure": [
    "cyberpunk", "cyberpunk edgerunners", "edgerunners", "lucy", "lucyna",
    "lucyna kushinada", "pure",
  ],
  "galaxy-girl": [
    "jujutsu kaisen", "jjk", "gojo", "satoru gojo", "fem gojo", "female gojo",
    "sasaki miyo", "infinite void", "unlimited void", "hollow purple", "six eyes",
  ],
  "beardcutter": [
    "goblin slayer", "gs", "orcborg", "beard cutter", "goblin",
  ],
  "ultra-legendary-borul-alternative": [
    "dragon ball", "dragon ball z", "dbz", "dbs", "broly", "lssj", "legendary super saiyan",
    "super saiyan", "ssj", "ultra broly", "brolly", "broley",
  ],
  "death": [
    "death note", "dn", "ryuk", "shinigami", "light yagami", "kira",
  ],
  "death-pure": [
    "death note", "dn", "ryuk", "shinigami", "pure",
  ],
  "two-hands": [
    "black lagoon", "revy", "rebecca lee", "two hand",
  ],
  "legendary-borul-alternative": [
    "dragon ball", "dragon ball z", "dbz", "broly", "lssj", "legendary super saiyan",
    "brolly", "broley",
  ],
  "legendary-borul-alternative-pure": [
    "dragon ball", "dragon ball z", "dbz", "broly", "lssj", "pure",
  ],

  // ── Mid S Tier ──
  "slayer-mage": [
    "frieren", "sousou no frieren", "beyond journeys end", "frieran", "freiren",
    "elf mage", "zoltraak",
  ],
  "bunny-girl": [
    "bunny girl senpai", "rascal does not dream", "aobuta", "mai sakurajima",
    "sakurajima mai", "mai", "senpai",
  ],
  "frost-moon": [
    "demon slayer", "kimetsu no yaiba", "kny", "douma", "doma", "upper moon 2",
    "upper rank 2", "ice demon",
  ],
  "dark-wing-gold": [
    "bleach", "tybw", "espada", "ulquiorra", "ulquiora", "ulqiorra",
    "ulquiorra cifer", "cuatro espada", "arrancar", "segunda etapa", "gold ulq",
  ],
  "club-beast": [
    "one piece", "op", "kaido", "kaidou", "king of the beasts", "yonko",
    "beast pirates", "wano", "azure dragon",
  ],
  "club-beast-pure": [
    "one piece", "op", "kaido", "kaidou", "yonko", "pure",
  ],
  "old-will": [
    "bleach", "tybw", "yamamoto", "genryusai", "head captain", "yama",
    "ryujin jakka", "zanka no tachi", "gotei 13",
  ],
  "old-will-pure": [
    "bleach", "tybw", "yamamoto", "genryusai", "head captain", "yama", "pure",
  ],
  "light-rock-blaster": [
    "black rock shooter", "brs", "stella", "white rock shooter", "shiny stella",
  ],
  "first-wood-bender": [
    "naruto", "naruto shippuden", "hashirama", "hashirama senju", "first hokage",
    "wood style", "mokuton", "konoha",
  ],
  "first-wood-bender-pure": [
    "naruto", "naruto shippuden", "hashirama", "hashirama senju", "first hokage", "pure",
  ],

  // ── Low S Tier ──
  "flame-servant-gold": [
    "fate", "fate grand order", "fgo", "fate stay night", "senji muramasa",
    "muramasa", "shirou emiya", "emiya", "saber", "gold muramasa",
  ],
  "kageni": [
    "the eminence in shadow", "eminence in shadow", "kage no jitsuryokusha",
    "cid kagenou", "shadow", "atomic", "i am atomic", "ombre",
  ],
  "illusiva": [
    "fate", "fate extra", "fate grand order", "fgo", "nero claudius",
    "nero padoru", "padoru", "umu", "saber", "christmas nero",
  ],
  "illusiva-pure": [
    "fate", "fate extra", "fgo", "nero claudius", "nero padoru", "padoru", "pure",
  ],
  "jinjou-gold": [
    "dragon ball", "dragon ball heroes", "dbh", "sdbh", "cumber", "evil saiyan",
    "gold cumber",
  ],
  "ikki-anni": [
    "bleach", "tybw", "ichigo", "ichigo kurosaki", "kurosaki", "bankai",
    "shinigami", "anniversary ichigo", "anni ichigo", "mugetsu",
  ],
  "tomi-gold": [
    "naruto", "naruto shippuden", "tobi", "obito", "obito uchiha", "uchiha",
    "akatsuki", "kamui", "gold tobi",
  ],
  "ultra-kovegu": [
    "dragon ball", "dragon ball z", "dbz", "dbgt", "gt", "dbs", "gogeta",
    "ssj3", "ssj3 gogeta", "fusion", "goku", "vegeta",
  ],
  "martial-artist-gold": [
    "the god of high school", "god of high school", "goh", "jin mori",
    "mori jin", "monkey king", "sun wukong", "gold mori",
  ],
  "challenger-flaming-tiger": [
    "demon slayer", "kimetsu no yaiba", "kny", "rengoku", "kyojuro rengoku",
    "flame hashira", "pillar", "mugen train",
  ],

  // ── Top A Tier ──
  "nurse-heart": [
    "one piece", "op", "trafalgar law", "law", "female law", "fem law",
    "ope ope", "surgeon of death", "heart pirates",
  ],
  "dark-rock-blaster": [
    "black rock shooter", "brs", "stella", "mato kuroi",
  ],
  "ikki-quin": [
    "bleach", "tybw", "ichigo", "ichigo kurosaki", "quincy", "quincy ichigo",
    "yhwach", "thousand year blood war",
  ],
  "twister": [
    "one piece", "op", "monkey d dragon", "dragon", "revolutionary army",
  ],
  "flame-servant": [
    "fate", "fate grand order", "fgo", "fate stay night", "senji muramasa",
    "muramasa", "shirou emiya", "saber",
  ],
  "water-goddess": [
    "konosuba", "kono suba", "gods blessing on this wonderful world",
    "aqua", "goddess aqua", "useless goddess",
  ],
  "water-goddess-pure": [
    "konosuba", "kono suba", "aqua", "goddess aqua", "pure",
  ],
  "the-ripper": [
    "gachiakuta", "riyo", "riyo reaper", "riyou", "scissors", "cleaners",
  ],
  "zaruto-grr-iii": [
    "naruto", "naruto shippuden", "naruto uzumaki", "uzumaki", "kurama",
    "nine tails", "kyuubi", "sage mode", "grr3",
  ],
  "zaruto-grr-iii-pure": [
    "naruto", "naruto shippuden", "naruto uzumaki", "kurama", "pure",
  ],
  "dark-wing": [
    "bleach", "espada", "ulquiorra", "ulquiora", "ulquiorra cifer",
    "cuatro espada", "arrancar",
  ],
  "leaf": [
    "touhou", "touhou project", "koishi", "koishi komeji", "komeiji",
  ],
  "crimson-mommy": [
    "high school dxd", "dxd", "highschool dxd", "rias", "rias gremory",
    "gremory", "crimson", "devil",
  ],
  "koku-red-spirit-x50": [
    "dragon ball", "dragon ball z", "dbz", "dbs", "goku", "son goku",
    "kakarot", "kaioken", "red spirit", "kaioken x50",
  ],
  "godpa": [
    "dragon ball", "dragon ball super", "dbs", "champa", "god of destruction",
    "universe 6", "beerus",
  ],
  "varaq": [
    "magi", "the labyrinth of magic", "sinbad", "sindria", "djinn",
  ],
  "varaq-pure": [
    "magi", "the labyrinth of magic", "sinbad", "pure",
  ],
  "arot-supa": [
    "dragon ball", "dragon ball z", "dbz", "bardock", "super saiyan bardock",
    "ssj bardock", "goku dad",
  ],

  // ── High A Tier ──
  "perfect-insect-ballin": [
    "dragon ball", "dragon ball z", "dbz", "cell", "perfect cell", "ballin",
    "cell ballin", "meme",
  ],
  "jinjou": [
    "dragon ball", "dragon ball heroes", "dbh", "sdbh", "cumber", "evil saiyan",
  ],
  "spirit-knight": [
    "re zero", "rezero", "re:zero", "julius", "julius juukulius", "juukulius",
    "spirit knight",
  ],
  "zaruto-mecha": [
    "naruto", "naruto shippuden", "mecha naruto", "naruto uzumaki",
  ],
  "platinium-god": [
    "platinum end", "mirai kakehashi", "mirai", "platinum god", "angel",
  ],
  "green-needle": [
    "hunter x hunter", "hxh", "illumi", "illumi zoldyck", "zoldyck", "needle",
  ],
  "haaland-first-exhibition": [
    "blue lock", "bluelock", "michael kaiser", "kaiser", "bastard munchen",
    "kaiser impact", "shiny kaiser",
  ],
  "zaruto-grr-ii": [
    "naruto", "naruto shippuden", "naruto uzumaki", "kurama", "nine tails", "grr2",
  ],
  "tomi": [
    "naruto", "naruto shippuden", "tobi", "obito", "obito uchiha", "akatsuki",
  ],
  "koku-red-spirit-x25": [
    "dragon ball", "dragon ball z", "dbz", "dbs", "goku", "son goku",
    "kaioken", "kaioken x25",
  ],
  "expert-sorcerer": [
    "mob psycho", "mob psycho 100", "mp100", "reigen", "reigen arataka",
    "arataka", "esper", "mob",
  ],
  "martial-artist": [
    "the god of high school", "god of high school", "goh", "jin mori", "mori jin",
    "sun wukong",
  ],
  "spade-dark": [
    "one piece", "op", "ace", "portgas d ace", "fire fist", "dark ace",
    "whitebeard pirates", "mera mera",
  ],
  "heaven-zio": [
    "jojo", "jjba", "jojos bizarre adventure", "dio", "dio brando",
    "dio over heaven", "heaven ascension dio", "the world over heaven", "twoh",
  ],
  "oni-princess-5": [
    "one piece", "op", "yamato", "kaido daughter", "wano", "oni",
  ],

  // ── Mid A Tier ──
  "ghost-girl": [
    "one piece", "op", "perona", "thriller bark", "hollow hollow", "ghost",
  ],
  "bot-12-lab": [
    "dragon ball", "dragon ball fighterz", "dbfz", "dbz", "android 21",
    "lab coat", "a21", "majin 21",
  ],
  "masochist-lady": [
    "konosuba", "kono suba", "darkness", "lalatina", "crusader",
  ],
  "koku-red-spirit-x5": [
    "dragon ball", "dragon ball z", "dbz", "goku", "son goku", "kaioken",
  ],
  "jozu": [
    "tokyo ghoul", "tg", "juuzou", "juuzou suzuya", "suzuya", "ccg",
    "one piece", "op", "diamond jozu",
  ],
  "shadow-zio": [
    "jojo", "jjba", "jojos bizarre adventure", "dio", "dio brando",
    "shadow dio", "stardust crusaders", "the world",
  ],
  "ziego": [
    "jojo", "jjba", "jojos bizarre adventure", "steel ball run", "sbr",
    "diego", "diego brando", "scary monsters", "dio",
  ],
  "haaland-blue-rose": [
    "blue lock", "bluelock", "michael kaiser", "kaiser", "blue rose",
    "kaiser impact",
  ],
  "anti-magician-super-demon": [
    "black clover", "bc", "liebe", "asta", "anti magic", "devil",
  ],
  "kovegu-alternative": [
    "dragon ball", "dragon ball z", "dbz", "dbs", "gogeta", "fusion",
    "looksmaxxing", "mewing",
  ],
  "zaruto-grr-i": [
    "naruto", "naruto shippuden", "naruto uzumaki", "kurama", "grr1",
  ],
  "gex-d-gecko": [
    "one piece", "op", "gecko moria", "moria", "thriller bark", "warlord",
    "shichibukai",
  ],
  "tuca-donka": [
    "jujutsu kaisen", "jjk", "kinji hakari", "hakari", "idle death gamble",
    "restless gambler", "jackpot",
  ],
  "sound-o-sonic-demon": [
    "demon slayer", "kimetsu no yaiba", "kny", "tengen", "tengen uzui",
    "uzui", "sound hashira", "pillar",
  ],
  "mercury-guardian": [
    "sailor moon", "sailor mercury", "ami mizuno", "mercury",
  ],
  "fire-king": [
    "one piece", "op", "sabo", "flame emperor", "revolutionary army",
    "mera mera", "ace brother",
  ],
  "cursed-brothers-enraged": [
    "jujutsu kaisen", "jjk", "yuji itadori", "itadori", "yuji", "aoi todo",
    "todo", "boogie woogie", "black flash", "brother",
  ],
  "gankai": [
    "one piece", "op", "kaos", "usopp", "god usopp", "godus",
  ],
  "the-overlord": [
    "overlord", "ainz", "ainz ooal gown", "momonga", "nazarick", "skeleton",
  ],

  // ── Low A Tier ──
  "jangiku": [
    "bleach", "tybw", "rangiku", "rangiku matsumoto", "matsumoto",
    "haineko", "squad 10",
  ],
  "the-finger": [
    "attack on titan", "aot", "shingeki no kyojin", "snk", "pieck",
    "pieck finger", "cart titan", "marley",
  ],
  "expert-sorcerer-angry": [
    "mob psycho", "mob psycho 100", "mp100", "reigen", "reigen arataka",
  ],
  "expert-sorcerer-sad": [
    "mob psycho", "mob psycho 100", "mp100", "reigen", "reigen arataka",
  ],
  "sabre-hopper": [
    "fate", "fate apocrypha", "fate grand order", "fgo", "astolfo",
    "rider of black", "rider",
  ],
  "the-big-three": [
    "kagurabachi", "chihiro", "chihiro rokuhira", "rokuhira", "enten",
  ],
  "death-painting": [
    "jujutsu kaisen", "jjk", "choso", "blood manipulation", "piercing blood",
    "cursed womb",
  ],
  "slim-shady-killer-bee": [
    "naruto", "naruto shippuden", "killer bee", "killer b", "raikage", "ay",
    "eight tails", "gyuki", "cloud village", "eminem",
  ],
  "davi": [
    "my hero academia", "mha", "boku no hero academia", "bnha", "dabi",
    "touya todoroki", "toya todoroki", "blue flame", "league of villains",
  ],
  "future-habri": [
    "katekyo hitman reborn", "reborn", "khr", "kyoya hibari", "hibari",
    "vongola", "cloud guardian",
  ],
  "flower-trainer": [
    "demon slayer", "kimetsu no yaiba", "kny", "shinobu", "shinobu kocho",
    "kocho", "insect hashira", "pillar",
  ],
  "dark-ice-queen": [
    "bleach", "tybw", "rukia", "rukia kuchiki", "kuchiki", "sode no shirayuki",
    "bankai", "emo rukia",
  ],
  "elemental-ultimate": [
    "naruto", "naruto shippuden", "kakuzu", "akatsuki", "five hearts",
  ],
  "mysterious-x-girl": [
    "jujutsu kaisen", "jjk", "gojo", "satoru gojo", "fem gojo", "female gojo",
  ],
  "ice-x-marine": [
    "one piece", "op", "aokiji", "kuzan", "admiral", "ice admiral",
    "hie hie", "marine",
  ],
  "red-saber": [
    "fate", "fate apocrypha", "fate grand order", "fgo", "mordred",
    "saber of red", "clarent",
  ],
  "cursed-brothers": [
    "jujutsu kaisen", "jjk", "yuji itadori", "itadori", "yuji", "aoi todo",
    "todo", "boogie woogie",
  ],
  "becky": [
    "re zero", "rezero", "re:zero", "beatrice", "beako", "great spirit",
  ],
  "garnet-spear": [
    "violet evergarden", "violet", "one piece", "op", "katakuri",
  ],
  "bright-reaper": [
    "tokyo ghoul", "tg", "arima", "kishou arima", "ccg", "white reaper",
  ],
  "jujutsu-master": [
    "jujutsu kaisen", "jjk", "jjk 0", "yuta", "yuta okkotsu", "okkotsu",
    "okotsu", "rika", "copy", "special grade",
  ],
  "ice-dragon": [
    "bleach", "tybw", "toshiro", "toshiro hitsugaya", "hitsugaya",
    "hyorinmaru", "daiguren hyorinmaru", "squad 10", "captain",
  ],
  "etri": [
    "akame ga kill", "agk", "esdeath", "general esdeath", "jaegers", "ice",
  ],
  "shirtless-devil": [
    "fairy tail", "ft", "gray", "gray fullbuster", "fullbuster",
    "ice devil slayer", "ice make",
  ],

  // ── B Tier ──
  "water-bender": [
    "naruto", "naruto shippuden", "tobirama", "tobirama senju",
    "second hokage", "water style", "flying raijin",
  ],
  "ice-marine": [
    "one piece", "op", "aokiji", "kuzan", "admiral", "marine",
  ],
  "storm-dragon": [
    "tensura", "that time i got reincarnated as a slime", "slime", "veldora",
    "veldora tempest", "storm dragon", "rimuru",
  ],
  "lupin-iii": [
    "lupin", "lupin iii", "lupin the third", "arsene lupin",
  ],
  "spider-boss": [
    "hunter x hunter", "hxh", "chrollo", "chrollo lucilfer", "lucilfer",
    "phantom troupe", "spider",
  ],
  "tp": [
    "mob psycho", "mob psycho 100", "mp100", "ryo shimazaki", "shimazaki",
    "claw", "teleport",
  ],
  "elemental-water": [
    "naruto", "naruto shippuden", "kakuzu", "akatsuki",
  ],
  "elemental-wind": [
    "naruto", "naruto shippuden", "kakuzu", "akatsuki",
  ],
  "chains": [
    "chainsaw man", "csm", "denji", "pochita", "chainsaw",
  ],
  "eyezen-summer": [
    "bleach", "aizen", "sosuke aizen", "eyezen", "summer aizen", "chair sama",
  ],
  "rodoroki-winter": [
    "my hero academia", "mha", "boku no hero academia", "bnha", "todoroki",
    "shoto todoroki", "shoto", "half cold half hot", "winter todoroki",
  ],
  "mist-man": [
    "naruto", "naruto shippuden", "zabuza", "zabuza momochi", "seven swordsmen",
    "hidden mist", "executioners blade",
  ],
  "ikki-bw": [
    "bleach", "ichigo", "ichigo kurosaki", "bankai", "bw ichigo",
  ],
  "ice-jaw": [
    "bleach", "tybw", "espada", "grimmjow", "grimmjaw", "grimmjow jaegerjaquez",
    "sexta espada", "arrancar", "pantera",
  ],
  "calm-maid": [
    "re zero", "rezero", "re:zero", "ram", "maid", "oni",
  ],
  "shark-ninja": [
    "naruto", "naruto shippuden", "kisame", "kisame hoshigaki", "akatsuki",
    "samehada", "shark",
  ],
  "god": [
    "devilman", "devilman crybaby", "ryo asuka", "satan", "ryo",
  ],
  "ruffy-zambe": [
    "one piece", "op", "luffy", "monkey d luffy", "nightmare luffy",
    "zombie luffy", "thriller bark",
  ],
  "hog-eyezen-normal": [
    "bleach", "aizen", "sosuke aizen", "hogyoku", "hogyoku aizen", "eyezen",
  ],
  "hog-eyezen-anger": [
    "bleach", "aizen", "sosuke aizen", "hogyoku", "hogyoku aizen", "eyezen",
  ],
  "hog-eyezen-brave": [
    "bleach", "aizen", "sosuke aizen", "hogyoku", "hogyoku aizen", "eyezen",
  ],
  "hog-eyezen-intelligence": [
    "bleach", "aizen", "sosuke aizen", "hogyoku", "hogyoku aizen", "eyezen",
  ],
  "hog-eyezen-charm": [
    "bleach", "aizen", "sosuke aizen", "hogyoku", "hogyoku aizen", "eyezen",
  ],
  "hog-eyezen-normal-pure": [
    "bleach", "aizen", "sosuke aizen", "hogyoku", "hogyoku aizen", "pure",
  ],
  "other-hog-eyezens-pure": [
    "bleach", "aizen", "sosuke aizen", "hogyoku", "hogyoku aizen", "pure",
  ],
  "eyezen-boys": [
    "bleach", "espada", "barragan", "barragan luisenbairn", "arrancar",
  ],
  "poison-clown": [
    "black clover", "bc", "gordon", "gordon agrippa", "black bulls",
  ],
  "sword-summer": [
    "fate", "fate grand order", "fgo", "fate stay night", "saber",
    "artoria pendragon", "artoria", "excalibur", "summer saber",
  ],
  "green-huntress": [
    "fate", "fate apocrypha", "fate grand order", "fgo", "atalanta", "archer",
  ],
  "sound-o-sonic-district": [
    "demon slayer", "kimetsu no yaiba", "kny", "tengen", "tengen uzui",
    "uzui", "sound hashira", "entertainment district",
  ],
  "maid-waifu": [
    "re zero", "rezero", "re:zero", "rem", "maid", "oni",
  ],
  "shirtless-magician": [
    "fairy tail", "ft", "gray", "gray fullbuster", "ice make",
  ],
  "buddy": [
    "saiki k", "the disastrous life of saiki k", "kusuo saiki", "saiki", "psychic",
  ],
  "raizan": [
    "bleach", "espada", "barragan", "barragan luisenbairn", "respira", "arrancar",
  ],
  "raizan-second": [
    "bleach", "espada", "barragan", "barragan luisenbairn", "arrancar",
  ],
  "large-mother": [
    "one piece", "op", "big mom", "charlotte linlin", "linlin", "yonko",
    "whole cake island",
  ],
  "the-visionary": [
    "bleach", "tybw", "gremmy", "gremmy thoumeaux", "sternritter", "quincy",
  ],
  "double": [
    "my hero academia", "mha", "boku no hero academia", "bnha", "twice",
    "jin bubaigawara", "league of villains",
  ],
  "saiya-heroes": [
    "dragon ball", "dragon ball z", "dbz", "gohan", "great saiyaman", "videl",
  ],
  "miss-toro": [
    "nagatoro", "dont toy with me miss nagatoro", "hayase nagatoro",
  ],
  "gravitily": [
    "my hero academia", "mha", "boku no hero academia", "bnha", "uraraka",
    "ochaco uraraka", "ochako", "uravity", "zero gravity",
  ],
  "lightning-mommy": [
    "high school dxd", "dxd", "highschool dxd", "akeno", "akeno himejima",
    "himejima", "priestess of thunder",
  ],
  "sorcerer-evil": [
    "jujutsu kaisen", "jjk", "kenjaku", "geto", "suguru geto", "pseudo geto",
    "brain",
  ],
  "super-muge": [
    "tsukihime", "melty blood", "fate", "neco arc", "neco-arc", "ssj neco arc",
  ],
  "exotic-rexor": [
    "one piece", "op", "x drake", "drake", "allosaurus", "worst generation",
  ],
  "the-devil-assassin": [
    "kengan ashura", "kengan omega", "kengan", "kure raian", "raian", "kure",
  ],
  "legendary-leader-old": [
    "naruto", "naruto shippuden", "madara", "madara uchiha", "uchiha",
    "old madara", "sharingan", "rinnegan",
  ],
  "mafia-boss-future": [
    "katekyo hitman reborn", "reborn", "khr", "tsuna", "tsunayoshi",
    "tsunayoshi sawada", "vongola", "tenth",
  ],
  "freddie-mercury-fool": [
    "invincible", "thragg", "grand regent thragg", "viltrumite",
  ],
  "maskice": [
    "naruto", "naruto shippuden", "haku", "ice mirrors", "hidden mist",
  ],
  "bitokai": [
    "dragon ball", "dragon ball super", "dbs", "zamasu", "fused zamasu",
    "kai", "merged zamasu",
  ],
  "bug-ninja": [
    "naruto", "naruto shippuden", "shino", "shino aburame", "aburame", "konoha",
  ],
  "explosion-artist": [
    "naruto", "naruto shippuden", "deidara", "akatsuki", "art is an explosion",
  ],
  "demonside-ultimate": [
    "akira", "katsuhiro otomo", "tetsuo", "kaneda",
  ],
  "mr-green-supa": [
    "dragon ball", "dragon ball z", "dbz", "dbs", "piccolo", "orange piccolo",
    "namekian", "super hero",
  ],
  "captain-sparkle": [
    "sailor moon", "usagi tsukino", "usagi", "serena",
  ],
  "erito": [
    "sword art online", "sao", "alicization", "eugeo", "blue rose sword",
  ],
  "dungeon-queen-spirit": [
    "sword art online", "sao", "asuna", "asuna yuuki", "lightning flash",
  ],
  "dungeon-queen-shadow": [
    "sword art online", "sao", "asuna", "asuna yuuki", "lightning flash",
  ],
  "dungeon-queen-spirit-pure": [
    "sword art online", "sao", "asuna", "asuna yuuki", "pure",
  ],
  "joke-da-fool": [
    "hunter x hunter", "hxh", "hisoka", "hisoka morow", "bungee gum", "clown",
  ],
  "the-assistant": [
    "naruto", "naruto shippuden", "kabuto", "kabuto yakushi", "orochimaru",
    "sage mode",
  ],
  "weaponize": [
    "sword art online", "sao", "gun gale online", "ggo", "llenn", "llen",
    "pink devil",
  ],
  "string-mage": [
    "fate", "fate stay night", "fate kaleid", "illya", "illyasviel",
    "illyasviel von einzbern", "prisma illya",
  ],
  "jackzon-girl": [
    "demon slayer", "kimetsu no yaiba", "kny", "muzan", "muzan kibutsuji",
    "kibutsuji", "michael jackson", "demon king",
  ],
  "tadpole-witch": [
    "soul eater", "eruka", "eruka frog", "frog witch",
  ],
  "lee-chun": [
    "dragon ball", "dragon ball z", "dbz", "master roshi", "roshi",
    "turtle hermit", "kame sennin", "kamehameha",
  ],
  "clown-mage": [
    "re zero", "rezero", "re:zero", "roswaal", "roswaal mathers", "clown",
  ],
  "teen-koku": [
    "dragon ball", "dragon ball z", "dbz", "goku", "son goku", "teen goku",
  ],
  "rimimaro": [
    "naruto", "naruto shippuden", "kimimaro", "kimimaru", "sound four",
    "bone", "shikotsumyaku",
  ],
  "lava-moth": [
    "naruto", "naruto shippuden", "mei terumi", "mizukage", "fifth mizukage",
    "lava style",
  ],
  "expert-sorcerer-girl": [
    "mob psycho", "mob psycho 100", "mp100", "reigen", "female reigen",
    "fem reigen",
  ],

  // ── C Tier Classics ──
  "judar": ["magi", "the labyrinth of magic", "judal", "magi fallen"],
  "wormji": ["jujutsu kaisen", "jjk", "toji", "toji fushiguro", "fushiguro", "inventory curse"],
  "sorcerer-killer": ["jujutsu kaisen", "jjk", "toji", "toji fushiguro", "fushiguro", "zenin"],
  "sorcerer-killer-revived": ["jujutsu kaisen", "jjk", "toji", "toji fushiguro", "shibuya"],
  "4-eye-sorcerer": ["jujutsu kaisen", "jjk", "sukuna", "ryomen sukuna", "king of curses"],
  "eyezen": ["bleach", "aizen", "sosuke aizen", "soul society"],
  "elemental-lightning": ["naruto", "naruto shippuden", "kakuzu", "akatsuki"],
  "elemental-fire": ["naruto", "naruto shippuden", "kakuzu", "akatsuki"],
  "legendary-leader": ["naruto", "naruto shippuden", "madara", "madara uchiha", "uchiha"],
  "sui-after": ["naruto", "naruto shippuden", "shisui", "shisui uchiha", "kotoamatsukami"],
  "toad-master": ["naruto", "naruto shippuden", "jiraiya", "pervy sage", "sannin"],
  "wood-master": ["naruto", "naruto shippuden", "yamato", "tenzo", "hashirama"],
  "zazashi-drip": ["naruto", "naruto shippuden", "kakashi", "kakashi hatake", "copy ninja"],
  "thorn-princess": ["spy x family", "spyxfamily", "yor", "yor forger", "briar"],
  "mafia-boss": ["katekyo hitman reborn", "reborn", "khr", "tsuna", "tsunayoshi"],
  "spade": ["one piece", "op", "ace", "portgas d ace", "fire fist"],
  "zorro": ["one piece", "op", "zoro", "roronoa zoro", "straw hat", "santoryu"],
  "large-mother-prime": ["one piece", "op", "big mom", "charlotte linlin", "linlin"],
  "ruffy-huge": ["one piece", "op", "luffy", "monkey d luffy", "gear 3", "straw hat"],
  "king-ruffy": ["one piece", "op", "luffy", "monkey d luffy", "gear 4", "straw hat"],
  "smoker": ["one piece", "op", "marine", "vice admiral", "smoke"],
  "bunny": ["one piece", "op", "carrot", "mink", "sulong"],
  "buddha-chairman": ["hunter x hunter", "hxh", "netero", "isaac netero", "hunter association"],
  "blonde-chain": ["hunter x hunter", "hxh", "kurapika", "kurta", "chain jail"],
  "hunter-duo": ["hunter x hunter", "hxh", "gon", "killua", "freecss", "zoldyck"],
  "hunter-duo-enraged": ["hunter x hunter", "hxh", "gon", "killua", "adult gon"],
  "biscuit": ["hunter x hunter", "hxh", "biscuit krueger", "bisky"],
  "card-collector-go": ["yu-gi-oh", "yugioh", "ygo", "yugi", "kaiba"],
  "koku-kid": ["dragon ball", "og db", "db", "goku", "son goku", "kid goku"],
  "koku-drip": ["dragon ball", "dragon ball super", "dbs", "goku", "drip goku"],
  "ultra-koku-black": ["dragon ball", "dragon ball super", "dbs", "goku black", "rose", "zamasu"],
  "kogan-future": ["dragon ball", "dragon ball z", "dbz", "gohan", "future gohan"],
  "supa-future-t": ["dragon ball", "dragon ball z", "dbz", "trunks", "future trunks"],
  "ice-dragon-eis-shenron": ["dragon ball", "dbgt", "gt", "eis shenron", "shadow dragon"],
  "mr-green-enraged": ["dragon ball", "dragon ball z", "dbz", "piccolo"],
  "bot-12": ["dragon ball", "dbfz", "android 21", "majin 21", "a21"],
  "kovegu-alternative-f": ["dragon ball", "dbz", "dbs", "gogeta", "fem gogeta", "female gogeta"],
  "dungeon-queen": ["sword art online", "sao", "asuna", "asuna yuuki"],
  "water-mage": ["fairy tail", "ft", "juvia", "juvia lockser"],
  "dark-knight": ["berserk", "guts", "black swordsman", "dragon slayer"],
  "shield-master": ["rising of the shield hero", "shield hero", "naofumi", "iwatani"],
  "afro-samurai": ["afro samurai", "afro"],
  "bike-hero": ["one punch man", "opm", "mumen rider", "cyclist for justice"],
  "muscle-baldie": ["one punch man", "opm", "saitama", "one punch", "darkshine"],
  "the-hero": ["one punch man", "opm", "saitama", "caped baldy"],
  "ex-captain": ["bleach", "aizen", "gin", "ichimaru", "kisuke", "urahara"],
  "zukia-captain": ["bleach", "tybw", "rukia", "rukia kuchiki", "captain rukia"],
  "chad": ["bleach", "chad", "sado", "yasutora sado"],
  "zio": ["jojo", "jjba", "dio", "dio brando", "the world"],
  "handsome-jo": ["jojo", "jjba", "joseph joestar", "jotaro", "josuke"],
  "nominated-female-giant": ["attack on titan", "aot", "snk", "annie", "female titan"],
  "blue-satan": ["blue exorcist", "ao no exorcist", "rin", "rin okumura"],
  "demon-lord": ["seven deadly sins", "sds", "7ds", "nanatsu no taizai", "meliodas"],
  "dragon-daughter": ["dragon maid", "kobayashi", "tohru", "kanna"],
  "vampire-queen": ["hellsing", "seras", "alucard", "fate", "kizumonogatari", "shinobu"],
  "ayumukasuga": ["azumanga daioh", "osaka", "ayumu kasuga", "america ya"],
  "rhikadai": ["naruto", "boruto", "shikadai", "shikadai nara", "shadow possession"],
  "zebra": ["hunter x hunter", "toriko", "zebra", "zebruh"],
  "zumi": ["kabaneri", "kabaneri of the iron fortress", "mumei"],
  "water-boy": ["naruto", "naruto shippuden", "suigetsu", "suigetsu hozuki"],
  "ice-queen-d": ["akame ga kill", "agk", "esdeath", "ice"],
  "muge": ["tsukihime", "melty blood", "neco arc", "neco-arc"],
  "green-huntress-alternative": ["fate", "fate apocrypha", "fgo", "atalanta", "atalanta alter"],

  // ── Eggs OG (mapped to their featured anime characters) ──
  "100-egg": ["the eminence in shadow", "eminence in shadow", "cid", "kagenou", "shadow", "dark egg", "og egg"],
  "90-egg": ["naruto", "naruto shippuden", "shisui", "shisui uchiha", "leaf egg", "og egg"],
  "80-egg": ["fate", "fate grand order", "fgo", "ishtar", "venus", "neon egg", "og egg"],
  "70-egg": ["fate", "fate stay night", "fgo", "rin tohsaka", "rin", "cinder egg", "og egg"],
  "60-egg": ["zebra", "zebruh", "tone egg", "og egg"],
  "50-egg": ["kabaneri", "mumei", "zumi", "metal egg", "og egg"],
  "40-egg": ["naruto", "naruto shippuden", "suigetsu", "mist egg", "og egg"],
  "30-egg": ["akame ga kill", "agk", "esdeath", "etri", "ice egg", "og egg"],
  "20-egg": ["naruto", "boruto", "shikadai", "shadow egg", "og egg"],
  "10-egg": ["fairy tail", "ft", "juvia", "juvia lockser", "water egg", "og egg"],

  // ── Eggs II ──
  "100-egg-ii": ["solo leveling", "sung jinwoo", "jinwoo", "necro", "necromancer", "egg ii", "egg 2"],
  "90-egg-ii": ["manipulation", "egg ii", "egg 2"],
  "80-egg-ii": ["telepathy", "egg ii", "egg 2"],
  "70-egg-ii": ["hypersonic", "egg ii", "egg 2"],
  "60-egg-ii": ["pyro", "egg ii", "egg 2"],
  "50-egg-ii": ["dream", "egg ii", "egg 2"],
  "40-egg-ii": ["electric", "egg ii", "egg 2"],
  "30-egg-ii": ["gold", "egg ii", "egg 2"],
  "20-egg-ii": ["silver", "egg ii", "egg 2"],
  "10-egg-ii": ["bronze", "egg ii", "egg 2"],

  // ── Gamepasses & Mounts ──
  "3x-gamepass": ["gamepass", "pass", "3x", "speed", "triple speed"],
  "star-pass": ["gamepass", "pass", "battle pass", "starpass"],
  "v-i-p-gamepass": ["gamepass", "pass", "vip"],
  "nimbus-unit-mount-gamepass": ["dragon ball", "dbz", "goku", "nimbus", "flying nimbus", "mount", "cloud"],
  "frieza-pod-unit-mount-gamepass": ["dragon ball", "dbz", "frieza", "freezer", "pod", "mount"],
  "capsule-corp-car-unit-mount-gamepass": ["dragon ball", "dbz", "bulma", "capsule corp", "car", "mount"],
  "premium-pass": ["gamepass", "pass", "premium"],
};

/**
 * Pattern-based fallback keywords so newly added spreadsheet units
 * automatically receive relevant anime franchise search terms.
 */
const KEYWORD_RULES: Array<{ test: RegExp; tags: string[] }> = [
  { test: /\b(goku|koku|broly|borul|gogeta|kovegu|vegito|vegeta|vegu|gohan|kogan|trunks|frieza|piccolo|mr green|cell|android 21|kaioken|super saiyan|saiyan|bardock|arot|champa|zamasu|roshi|shenron|cumber|jinjou)\b/i, tags: ["dragon ball", "dbz", "dbs"] },
  { test: /\b(luffy|ruffy|zoro|zorro|ace|spade|sabo|law|kaido|big mom|large mother|aokiji|kuzan|marco|perona|katakuri|yamato|smoker|moria|gecko|jozu|carrot|x drake|monkey d|dragon)\b/i, tags: ["one piece", "op"] },
  { test: /\b(ichigo|ikki|aizen|eyezen|ulquiorra|dark wing|yamamoto|old will|grimmjow|barragan|raizan|toshiro|hitsugaya|rukia|zukia|rangiku|jangiku|harribel|harrison|gremmy|quincy|espada|chad|bankai)\b/i, tags: ["bleach", "tybw"] },
  { test: /\b(naruto|zaruto|sasuke|hashirama|tobirama|madara|obito|tobi|tomi|shisui|kakashi|zazashi|kakuzu|deidara|kisame|zabuza|haku|kabuto|kimimaro|rimimaro|shino|mei terumi|killer bee|raikage|suigetsu|shikadai|rhikadai|jiraiya|yamato)\b/i, tags: ["naruto", "naruto shippuden"] },
  { test: /\b(gojo|sukuna|itadori|yuji|todo|yuta|okkotsu|hakari|choso|kenjaku|geto|toji|wormji|sorcerer killer|cursed brothers)\b/i, tags: ["jujutsu kaisen", "jjk"] },
  { test: /\b(rengoku|tengen|uzui|shinobu|kocho|douma|muzan|jackzon|tanjiro|zenitsu|nezuko|akaza|kokushibo|hashira)\b/i, tags: ["demon slayer", "kimetsu no yaiba", "kny"] },
  { test: /\b(todoroki|rodoroki|uraraka|ochaco|dabi|davi|twice|deku|midoriya|bakugo|all might)\b/i, tags: ["my hero academia", "mha", "bnha"] },
  { test: /\b(hisoka|chrollo|illumi|killua|gon|kurapika|biscuit|netero|zoldyck)\b/i, tags: ["hunter x hunter", "hxh"] },
  { test: /\b(rem|ram|roswaal|beatrice|julius|subaru|emilia)\b/i, tags: ["re zero", "rezero"] },
  { test: /\b(saber|muramasa|flame servant|astolfo|mordred|atalanta|illyasviel|nero|padoru|rin tohsaka|ishtar)\b/i, tags: ["fate", "fgo"] },
  { test: /\b(asuna|kirito|eugeo|erito|llenn|llen)\b/i, tags: ["sword art online", "sao"] },
  { test: /\b(aqua|darkness|wiz|megumin|kazuma)\b/i, tags: ["konosuba"] },
  { test: /\b(rias|akeno|xenovia|issei)\b/i, tags: ["high school dxd", "dxd"] },
  { test: /\b(dio|zio|diego|ziego|jotaro|joseph|josuke|giorno)\b/i, tags: ["jojo", "jjba"] },
  { test: /\b(gray|juvia|makalov|makarov|natsu|erza|lucy)\b/i, tags: ["fairy tail", "ft"] },
  { test: /\b(reigen|mob|shimazaki)\b/i, tags: ["mob psycho", "mob psycho 100", "mp100"] },
  { test: /\b(liebe|asta|gordon|yami|noelle)\b/i, tags: ["black clover", "bc"] },
  { test: /\b(pieck|annie|eren|levi|mikasa)\b/i, tags: ["attack on titan", "aot", "snk"] },
  { test: /\b(juuzou|arima|kaneki)\b/i, tags: ["tokyo ghoul", "tg"] },
  { test: /\b(tsuna|tsunayoshi|hibari)\b/i, tags: ["katekyo hitman reborn", "reborn", "khr"] },
  { test: /\b(sailor moon|sailor mercury|usagi)\b/i, tags: ["sailor moon"] },
  { test: /\b(frieren|slayer mage)\b/i, tags: ["frieren", "sousou no frieren"] },
  { test: /\b(denji|pochita|makima|power)\b/i, tags: ["chainsaw man", "csm"] },
  { test: /\b(kaiser|isagi|bachira|haaland)\b/i, tags: ["blue lock", "bluelock"] },
  { test: /\b(ryuk|shinigami|kira)\b/i, tags: ["death note"] },
  { test: /\b(ainz|overlord|albedo)\b/i, tags: ["overlord"] },
  { test: /\b(esdeath|akame)\b/i, tags: ["akame ga kill", "agk"] },
  { test: /\b(sinbad|judar|aladdin)\b/i, tags: ["magi"] },
  { test: /\b(saitama|mumen|genos)\b/i, tags: ["one punch man", "opm"] },
  { test: /\b(jin mori|mori jin)\b/i, tags: ["god of high school", "goh"] },
  { test: /\b(kagenou|kageni|cid)\b/i, tags: ["eminence in shadow"] },
];

/**
 * Merges base aliases with curated anime/character keywords and rule-based tags.
 * Deduplicates case-insensitively while preserving order.
 */
export function getEnrichedUnitAliases(unit: {
  id: string;
  name?: string;
  subtitle?: string;
  aliases?: string[];
}): string[] {
  const slug = toUnitSlug(unit.id || "");
  const out: string[] = [];
  const seen = new Set<string>();

  const push = (raw?: string) => {
    if (!raw) return;
    const trimmed = raw.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(trimmed);
  };

  for (const a of unit.aliases || []) push(a);

  const direct = UNIT_EXTRA_KEYWORDS[unit.id] || UNIT_EXTRA_KEYWORDS[slug];
  if (direct) {
    for (const kw of direct) push(kw);
  } else if (slug.endsWith("-pure")) {
    const base = slug.slice(0, -5);
    const baseKw = UNIT_EXTRA_KEYWORDS[base];
    if (baseKw) {
      for (const kw of baseKw) push(kw);
    }
  }

  const probe = `${unit.name || ""} ${unit.subtitle || ""} ${slug.replace(/-/g, " ")}`;
  for (const rule of KEYWORD_RULES) {
    if (rule.test.test(probe)) {
      for (const kw of rule.tags) push(kw);
    }
  }

  return out;
}

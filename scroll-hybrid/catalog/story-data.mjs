import {collections} from './story-collections.mjs?v=case-order';
export {credits} from './story-collections.mjs?v=case-order';

export const caseIds = {
  garazh: '0e5ae588-4faa-4c0e-affe-cc603722c0d9',
  g8: '8583a557-0806-4a09-8442-7d4bf1011177',
};

export const projects = [
  ['euphoria','Euphoria','#5A1B1D','#64fff2'],
  ['wild-east','Wild East','#4C4C4C','#FF3D16'],
  ['kaik','Kaik','#173de7','#edff79'],
  ['beach-rock-hotel','Beach Rock Hotel','#FFA911','#BE1E2D'],
  ['karnaval-records','Carnival Records','#171717','#efeeea'],
  ['glukoza','Glukoza','#fcd6ed','#62153b'],
  ['supermetal','Supermetal','#d8dfe1','#17242b'],
  ['feduk','Feduk','#52269d','#feea96'],
  ['ooes','OOES','#accad9','#192639'],
  ['sub-urban','Sub Urban 555','#241a18','#ff9368'],
  ["7a3963df-b293-43fb-981e-ba77e07c6c25","GES-2","#ffffff","#111111"],
  [caseIds.g8,"G8","#ffffff","#111111"],
  ["dze-khang","Dzé Khang","#ffffff","#111111"],
  ["june-cafe","June Cafe","#ffffff","#111111"],
  ["laud","Laud","#ffffff","#111111"],
  [caseIds.garazh,"Garazh","#ffffff","#111111"],
  ["covers","Covers","#ffffff","#111111"],
  ["vinyl","Vinyl","#ffffff","#111111"],
  ["lettering-logos","Lettering & Logos","#ffffff","#111111"],
  ["posters","Posters","#ffffff","#111111"],
  ["dazed-stone-island","Dazed × Stone Island","#ffffff","#111111"],
];

// Figma 1219:2863. Each row lists the span, aspect ratio and ordered artwork IDs.
// Keep the original catalog IDs so published works and credits stay linked.
const galleries = {
  "7a3963df-b293-43fb-981e-ba77e07c6c25": {
    folder: "ges-2",
    lead: "The Vaults is the centre for artistic production at GES-2. Former vodka warehouses of the 1860s now hold workshops for wood, metal, textiles, ceramics, silk-screen printing, photo and sound. I spent a day there, scanned everything myself and turned the scans into nine short loops.",
    sections: [
      ["", [
        [12,"1440/998",2578],
      ]],
      ["Fig. 1–9", [
        [4,"480/454",2677,2679,2681],
        [4,"480/454",2683,2685,2584],
        [4,"480/454",2689,2691,2693],
      ]],
      ["Vault", [
        [6,"720/420",2592,2593],
        [4,"480/280",2594,2595,2596],
        [4,"480/280",2597,2598,2599],
      ]],
      ["Building, front", [
        [12,"1440/295",2600],
        [6,"720/360",2601,2602],
      ]],
      ["Fig. 1", [
        [4,"480/400",2603,2604,2605],
        [4,"480/400",2606,2607,2608],
      ]],
      ["Fig. 2", [
        [3,"360/236",2609,2610,2615,2616],
        [3,"360/236",2611,2612,2617,2618],
        [3,"360/236",2613,2614,2619,2620],
      ]],
      ["Ceramics workshop", [
        [12,"1440/782",2621],
      ]],
      ["Fig. 4", [
        [2,"240/256",2622,2623,2624,2625,2626,2627],
      ]],
      ["Fig. 5", [
        [4,"480/285",2628,2629,2630],
        [4,"480/285",2631,2632,2633],
      ]],
      ["Photo lab", [
        [6,"720/391",2634,2635],
        [6,"720/391",2636,2637],
      ]],
      ["Bakery and café", [
        [12,"1440/365",2638],
      ]],
      ["Fig. 8", [
        [2,"240/500",2639,2640,2641,2642,2643,2644],
      ]],
      ["Fig. 6. The bakery is the only workshop open to everyone every day", [
        [12,"1440/557",2645],
        [4,"480/200",2646,2647,2648],
        [12,"1440/557",2649],
        [6,"720/900",2695,2696],
        [12,"960/1279",5162],
      ]],
    ],
  },
  [caseIds.g8]: {
    folder: "g8",
    lead: "G8 is a big festival of the creative industries. The brief was completely open and we could choose any theme. I took sport, because it inspires me and because 2024 was a summer Olympics year. The eights stand in a circle like the Olympic rings, and there are eight of them because of G8.",
    sections: [
      ["", [
        [12,"1440/795",2702],
      ]],
      ["Letters", [
        [12,"1440/1085",2780],
      ]],
      ["From sketches to signs", [
        [6,"720/791",2782,2783],
      ]],
      ["Ribbon", [
        [12,"1440/1085",2870],
      ]],
      ["Announcement", [
        [12,"1440/810",2872],
      ]],
      ["Medal", [
        [12,"850/871.86",4810],
      ]],
      ["Diploma", [
        [12,"1440/537",2876],
      ]],
      ["Podiums", [
        [12,"1440/884",2946],
      ]],
      ["Flags", [
        [4,"480/305",2948,2949,2950],
        [4,"480/290",2951,2952,2953],
      ]],
      ["Merch", [
        [12,"1440/744",2963],
      ]],
      ["Mockups", [
        [6,"720/960",2965,2966],
      ]],
      ["Festival", [
        [12,"1440/810",2968],
        [6,"720/480",2969,2970],
        [6,"720/480",2971,2972],
      ]],
    ],
  },
  "beach-rock-hotel": {
    folder: "beach-rock-hotel",
    vectors: [1613,1614,3302,3303,3306],
    lead: "Beach Rock Hotel is an album by Saluki and the second one we designed together, after Wild East. The title was already there and suited the music, so I took the hotel as the theme and built the visuals around it. The lettering comes from research into Art Nouveau and psychedelic rock type, which matched the mood of the tracks. I made the logo and the lettering, art directed the album and SPORT covers and designed the clothing. Everything was released: vinyl, cassette, a 2024 drop with Non Citizen and a 2026 capsule with Carnival Records. The album work took about a month.",
    sections: [
      ["Lettering", [
        [12,"1440/475",1613],
        [12,"1440/535",1614],
        [12,"850/648",5844],
        [12,"1440/542",3302],
        [12,"1440/778",3303],
        [12,"850/687",5845],
        [12,"850/1102",5846],
        [12,"1440/672",3306],
        [12,"850/1074",5847],
      ]],
      ["Cover, vinyl, cassette", [
        [12,"850/850",5808],
        [12,"850/1133",5841],
      ]],
      ["Hotel", [
        [12,"1440/864",1618],
        [12,"1440/914",1620],
        [12,"850/1133",5842],
      ]],
      ["Film poster", [
        [12,"1440/638",1623],
      ]],
      ["Collection with Non Citizen, 2024", [
        [12,"1440/602",1625],
      ]],
      ["Drop", [
        [12,"619/1100",5821],
      ]],
      ["Summer Season, 2026", [
        [6,"720/720",1631,1632],
        [4,"480/480",1633,1634,1635],
        [6,"720/719",1636,1637],
        [12,"850/1133",5843],
      ]],
      ["Shoot", [
        [12,"823/1100",5831],
      ]],
    ],
  },
  "dze-khang": {
    folder: "dze-khang",
    vectors: [2529,2548,2554,2571],
    lead: "Dzé Khang (媚斋) is a clothing store in Belgrade, opened by the White Egg cafe. I was looking for a way to turn a monogram into a symbol. Khang is Tibetan for house, and 斋 in the Chinese name can mean a house or a shop too, so the mark became a small house with a black roof, a lilac arch, a pink floor and a lime ball.",
    sections: [
      ["", [
        [12,"1440/859",2529],
      ]],
      ["Mark", [
        [6,"720/956",2548,2499],
        [12,"850/1128",4665],
      ]],
      ["Square marks", [
        [6,"720/720",2554,2571],
        [6,"720/956",2497,2498],
      ]],
      ["Colours", [
        [12,"1440/288",2501],
      ]],
      ["First sketches", [
        [6,"720/720",2513,2514],
        [6,"720/720",2515,2516],
      ]],
    ],
  },
  "euphoria": {
    folder: "euphoria",
    vectors: [2081,2425,2479,"2008w"],
    lead: "Euphoria is the fourth Saluki album I worked on, an electronic record from 2026. I developed its visual language around the mood of a rave, college aesthetics, oblivion and total release, which is where the snake, the stars, the night field and the checkerboard floor come from. I designed the display font letter by letter, each one an object, so a single word can carry many effects, meanings and moods at once. I also made the lettering, the vinyl, including a zoetrope disc, the merch and the posters for three tours in 2025 and 2026. The album came out on Carnival Records.",
    sections: [
      ["", [
        [6,"720/964",1969,1970],
      ]],
      ["Font", [
        [12,"1440/321",2425],
        [12,"1440/276",2479],
      ]],
      ["Vinyl", [
        [12,"1440/1075",2456],
        [12,"1440/1850",2478],
        [12,"850/1133.33",6570],
      ]],
      ["Lettering", [
        [12,"1440/1260","8547.svg"],
        [6,"720/960",2471,2472],
      ]],
      ["Tracklist", [
        [12,"1440/1189","2008w"],
      ]],
      ["Track titles", [
        [12,"1440/1169","8548.svg"],
      ]],
      ["Posters", [
        [3,"360/482",2064,2065,2066,2067],
        [3,"360/482",2068,2069,2070,2071],
        [6,"720/960",2473,2474],
      ]],
      ["Alphabet", [
        [12,"1440/1120",2081],
        [12,"850/1133.33",6563],
      ]],
      ["Crest", [
        [12,"850/850",6130],
        [12,"1440/900",2459],
      ]],
      ["Merch", [
        [12,"1440/931",2457],
        [3,"360/360",2039,2041,6138,6141],
      ]],
      ["EUPHORIA SEASON", [
        [6,"720/963",2051,2052],
        [4,"480/643",2053,2054,2055],
        [4,"480/643",2056,2057,2058],
      ]],
      ["Tour posters", [
        [12,"1440/661",2060],
        [12,"850/1139",6548],
      ]],
    ],
  },
  "feduk": {
    folder: "feduk",
    vectors: [1657,1660,1661,1694,1695,1696,1697,1698,1699,1703,1704,1705,1722],
    lead: "Identity for Feduk's album Veselaya Muzyka and its tour: six cities in April 2026, with the presentation at Live Arena in Moscow on 11 April. The brief covered a logo and posters, and I proposed adding a font. I started with signs built on the Cyrillic F, the first letter of his name; the diamond around it comes from the logo of Spartak, his favourite football club. The letters were written in Procreate with five brushes for different moods, 170 shapes for 33 letters, then assembled into a font. The font itself didn't make it onto the tour, but the lettering went onto the merch I designed, and elements of the system reached the vinyl.",
    sections: [
      ["", [
        [6,"720/825",1656,1657],
      ]],
      ["Signs", [
        [6,"720/692",1660,1661],
        [12,"850/1133",6766],
      ]],
      ["Lettering", [
        [12,"1440/708",1664],
      ]],
      ["Font", [
        [12,"1440/680","6763.gif"],
        [12,"1440/809",1722],
      ]],
      ["Elements on the vinyl", [
        [12,"850/850",6717],
      ]],
      ["Merch", [
        [12,"850/850",6719],
        [6,"720/720",1670,1671],
        [6,"720/720",1672,1674],
        [6,"720/720",1673,1675],
        [12,"850/1062",6765],
      ]],
      ["3D mockups", [
        [12,"850/1133",6768],
        [6,"720/960",1727,1728],
      ]],
      ["Tour poster, square", [
        [12,"850/850",6727],
      ]],
      ["Poster mockup", [
        [12,"850/1183",6729],
      ]],
      ["Work in progress", [
        [4,"480/686",1681,1682,1683],
        [4,"480/686",1684,1685,1686],
        [4,"480/686",1687,1688,1689],
      ]],
      ["Wordmark tests", [
        [12,"1440/122",1691],
        [4,"480/115",1694,1695,1696],
        [4,"480/119",1697,1698,1699],
        [12,"1440/122",1701],
        [4,"480/135",1703,1704,1705],
      ]],
    ],
  },
  "glukoza": {
    folder: "glukoza",
    vectors: [1510,1513,1519,1552,1588,1591,1594],
    lead: "Harmony is a hyperpop EP by Glukoza, her first after the rebrand. I did all the graphic design: typeface, cover, artbook, vinyl, stickers and posters. The typeface is a writing system of its own that looks for a balance between legible and futuristic and matches the sound. The case also includes lettering for Aura, Ghost, Frost, Echoes and Gluvanchy.",
    sections: [
      ["", [
        [6,"720/733",1489,1490],
        [12,"1440/760",1491],
      ]],
      ["Harmony", [
        [6,"720/720",1495,1496],
        [4,"480/480",1497,1499,1501],
        [12,"1440/720",1503],
        [6,"720/720",1506,1507],
        [12,"850/850",5962],
      ]],
      ["Marks", [
        [4,"480/344",1510,1513,1519],
        [4,"480/640",1520,1521,1522],
        [12,"1440/820",1523],
      ]],
      ["Artbook", [
        [12,"1440/720",1525],
        [6,"720/720",1526,1528],
        [6,"720/360",1529,1530],
      ]],
      ["Listening party", [
        [3,"360/488",1532,1533,1534,1535],
        [12,"850/1133",5990],
        [6,"720/960",1537,1538],
        [12,"1440/595",1539],
        [6,"720/960",1540,1541],
      ]],
      ["Live", [
        [12,"1440/720",1543],
        [6,"720/380",1544,1546],
        [12,"1440/610",1548],
      ]],
      ["Aura", [
        [6,"720/720",1551,1552],
        [4,"480/480",1553,1554,1555],
        [12,"850/1133",6010],
      ]],
      ["Ghost", [
        [6,"720/960",1558,1559],
        [12,"1440/1000",1561],
      ]],
      ["Frost", [
        [12,"1440/590",1562],
        [12,"1440/960",1564],
      ]],
      ["Sneg Idyot (Remix)", [
        [6,"720/720",1566,1568],
      ]],
      ["Echoes", [
        [6,"720/900",1570,1571],
        [12,"1440/720",1572],
        [6,"720/720",1579,1581],
        [12,"1440/480",1582],
        [12,"850/850",6040],
      ]],
      ["Gluvanchy", [
        [12,"1440/522",1588],
        [6,"720/960",1589,1590],
        [12,"1440/186",1591],
      ]],
      ["Lettering", [
        [6,"720/960",1593,1594],
      ]],
    ],
  },
  "june-cafe": {
    folder: "june-cafe",
    vectors: [3256,3262,3315,3348,3359,3433,3493,3535,3589,3607,3620,3679],
    videoSlots: {
      3215:'5568c17b-2299-4a7f-84ab-f8cbd8a8a44d-0',
      3223:'53d78c83-73d1-47bb-b65b-32b90b876d4e-0',
      3224:'3f8b37f7-bd45-4d0a-84ca-084dcaafb289-0',
      3254:'cdca55ad-1c8b-4cc7-9ed4-1b1a3465aada-0',
    },
    lead: "June is a cafe in Belgrade. They asked for a mini drop of clothes, and I made the graphics and developed the collection. The flower comes from the cafe’s logo. I drew my own versions of it and put them into little scenes, so the prints are more interesting to look at.",
    sections: [
      ["", [
        [12,"1440/960",3215],
        [6,"720/960",3205,3206],
      ]],
      ["T-shirt", [
        [6,"720/560",3607,3620],
        [12,"1440/901",3706],
        [4,"480/640",3212,3213,3214],
      ]],
      ["Long sleeve", [
        [6,"720/372",3679,3219],
        [12,"1440/941",3707],
        [4,"480/640",3220,3221,3222],
        [6,"720/480",3223,3224],
        [6,"720/960",3225,3226],
      ]],
      ["Staff T-shirt", [
        [12,"1440/1000",3230],
        [6,"720/960",3708,3709],
      ]],
      ["All together", [
        [4,"480/640",3251,3253,3252],
        [12,"1440/819",3710],
        [12,"1440/960",3254],
      ]],
      ["Mugs", [
        [6,"720/417",3256,3262],
      ]],
      ["Concepts", [
        [6,"720/960",3702,3703],
        [6,"720/960",3704,3705],
      ]],
      ["Not used", [
        [6,"720/355",3315,3348],
        [4,"480/340",3359,3433,3493],
        [6,"720/400",3535,3589],
      ]],
    ],
  },
  "karnaval-records": {
    folder: "karnaval-records",
    vectors: [1850,1851,1906,1937],
    lead: "Carnival Records is Saluki’s label with its own clothing line. From 2024 to 2026 I designed the collections and single items, drew the marks, lettering and prints, built the look of each drop and art directed the whole project.",
    sections: [
      ["", [
        [12,"1440/960",1847],
      ]],
      ["Marks", [
        [6,"720/619",1850,1851],
        [12,"850/1133",6591],
        [12,"1440/1260",1853],
        [6,"720/1080",1854,1855],
      ]],
      ["A Farewell Day 1", [
        [12,"1440/649",1937],
        [12,"850/1133",6677],
        [12,"1440/1080",1939],
        [12,"1440/1010",1940],
        [6,"720/720",1941,1942],
        [6,"720/720",1943,1944],
        [6,"720/1080",1945,1946],
        [4,"480/480",1947,1948,1949],
        [4,"480/480",1950,1951,1952],
        [6,"720/720",1964,1953],
        [12,"1440/810",1954],
      ]],
      ["Beach Rock Hotel", [
        [12,"850/850",6666],
        [12,"1440/1080",1928],
        [6,"720/720",1929,1930],
        [6,"720/648",1931,1932],
        [4,"480/480",1933,1934,1935],
      ]],
      ["Euphoria Season", [
        [12,"1440/638",1882],
        [4,"480/643",1883,1884,1885],
        [4,"480/643",1886,1887,1888],
        [12,"850/1133",6628],
        [6,"720/1079",1890,1891],
        [3,"360/360",1892,1894,1895],
        [3,"360/360",1896,1898],
        [12,"850/850",8552],
        [6,"720/960",1901,1902],
        [6,"720/964",1903,1904],
        [6,"720/960",1905,1906],
        [12,"850/1138",6646],
        [6,"720/720",1908,1909],
        [6,"720/720",1910,1911],
        [4,"480/640",1912,1913,1914],
        [12,"850/1272",6654],
        [6,"720/720",1916,1917],
      ]],
      ["Euphoria vinyl", [
        [12,"1440/760",1919],
        [6,"720/720",1920,1921],
        [6,"720/720",1922,1923],
        [6,"720/720",1924,1925],
      ]],
      ["Cowboys of the North", [
        [12,"850/1133",6609],
        [6,"720/720",1866,1867],
        [6,"720/960",1868,1869],
        [12,"850/1133",6610],
        [4,"480/480",1872,1873,1874],
        [6,"720/960",1875,1876],
        [12,"850/850",6616],
        [6,"720/720",1878,1879],
        [12,"850/1133",6619],
      ]],
      ["SS25", [
        [12,"1440/638",1857],
        [6,"720/900",1858,1859],
        [12,"850/1063",6599],
        [6,"720/720",1861,1862],
        [6,"720/900",1863,1864],
      ]],
    ],
  },
  "ooes": {
    folder: "ooes",
    vectors: [1738,1748,1752,1765,1770],
    lead: "OOES is a singer who re-recorded her Russian-language tracks in Spanish. For three singles released in 2026, La Noche, El Invierno and Derechos, I was asked to make the covers and the identity. The calligraphy carries the tenderness, mystery and melancholy of the songs: every lettering was drawn by hand, then traced in Illustrator. The bird inside the O of the logo is a siren and stands for the mood of the artist. The white portraits are reworked from existing photos. The system extended to a typeface, tour posters and T-shirts for When The World Ends. The work took about a month.",
    sections: [
      ["", [
        [4,"480/480",1733,1734,1735],
      ]],
      ["Logo", [
        [12,"1440/353",1738],
        [12,"850/1133",6879],
      ]],
      ["La Noche", [
        [12,"1440/522",1748],
        [12,"1440/644",1749],
      ]],
      ["El Invierno", [
        [12,"1440/430",1752],
        [6,"720/964",1762,1763],
      ]],
      ["Derechos", [
        [12,"1440/483",1765],
      ]],
      ["When The World Ends tour", [
        [12,"1440/416",1770],
        [6,"720/960",1771,1773],
        [6,"720/960",1775,1842],
        [12,"850/1139",6878],
      ]],
      ["T-shirts", [
        [6,"720/956",1777,1778],
        [12,"1440/600",1779],
        [6,"720/956",1781,1780],
      ]],
      ["From sketch to font", [
        [12,"1440/1173","1783w"],
        [12,"1440/250",1837],
      ]],
    ],
  },
  "sub-urban": {
    folder: "sub-urban",
    vectors: [3104,3178,3180],
    videoSlots: {
      3089:'538e3da9-5a98-4dbd-8b5e-49e1ed6c370a-0',
    },
    lead: "Titles for “555”, a music video by Sub Urban directed by Anton Reva, and a series of four posters that grew out of them. The titles continue the look of the video, a medieval château, and its architecture inspired the graphics. In 2026 the series was selected for the International Poster Competition, run by INTL in Glasgow.",
    sections: [
      ["", [
        [12,"1440/841",3102],
      ]],
      ["Titles in the video", [
        [12,"1440/810",3089],
        [6,"720/405",3090,3091],
        [6,"720/405",3092,3093],
        [12,"1440/810",3094],
      ]],
      ["Posters", [
        [6,"720/964",3096,3097],
        [6,"720/964",3098,3099],
      ]],
      ["Lettering", [
        [12,"1440/749",3101],
      ]],
      ["Graphics", [
        [12,"1440/595",3104],
        [6,"720/813",3178,3180],
      ]],
      ["Mockups", [
        [12,"1440/694",3186],
        [6,"720/960",3187,3188],
        [6,"720/960",3189,3190],
        [12,"1440/867",3191],
      ]],
    ],
  },
  "supermetal": {
    folder: "supermetal",
    vectors: [1439],
    // The Objects frames are posters for these films, in Figma reading order.
    videoSlots: {
      1466:'6e1f71c9-6dfb-4bf4-b9cf-32bae1e9a713-0',
      1467:'eabe86ca-2c45-4d72-b552-bdf212a21159-0',
      1468:'bdc21e97-7ada-4241-9cb8-cc82d89613db-0',
      1469:'03bd7675-bf2e-4f60-bede-d4e95116f536-0',
      1470:'121a72d7-287d-4e91-9585-b2e01fc9ec22-0',
      1471:'e044cc7b-550e-44ab-acea-c849b8644b83-0',
      1472:'cadb8d86-7b61-4339-beb0-e66b14b490ca-0',
      1473:'d75f0c82-f550-4622-a7e8-dad85e95029e-0',
      1474:'67be1e3b-dfe0-4a69-8b14-dfff9d5691b8-0',
      1475:'5cce4f7c-8b0b-47b9-8b9d-06821ce1be87-0',
      1476:'1a8fdcf7-24ef-4e87-bca0-8bac3d8c4482-0',
      1477:'ea0aba40-84f2-4155-ab5a-6cdc930490c3-0',
      1478:'dbcca66b-9b52-44b8-a382-bc5b11d5cd89-0',
    },
    lead: "Identity for Supermetal, an agency from Belgium. It is built around an oval. In one form or another it appears on every piece, holds the attention and works as the focal point. The second part is a set of 3D elements that open up the aesthetic world of the agency.",
    sections: [
      ["", [
        [12,"1440/151",1439],
        [12,"1440/460",1437],
      ]],
      ["Emboss", [
        [6,"720/720",1460,1461],
      ]],
      ["Logo", [
        [6,"720/720",1463,1464],
      ]],
      ["Objects", [
        [12,"1440/810",1466],
        [6,"720/720",1467,1468],
        [4,"480/480",1469,1470,1471],
        [12,"1440/1320",1472],
        [3,"360/360",1473,1474,1475,1476],
        [6,"720/720",1477,1478],
      ]],
    ],
  },
  "wild-east": {
    folder: "wild-east",
    vectors: [2997,2998,3077],
    lead: "Wild East is an album by Saluki, the first one we designed together. He wrote it for three years and it came out very detailed. I wanted people to see that detail and step into the world of the album, so each of its twenty-five tracks has its own object. The objects then became a graphic system for singles, clothes and a tour.",
    sections: [
      ["", [
        [12,"1440/1440",2994],
      ]],
      ["Lettering", [
        [12,"1440/1000",2998],
        [12,"1440/549",2997],
      ]],
      ["Track list", [
        [12,"1440/2025",3001],
        [12,"1440/1045",3078],
      ]],
      ["Singles", [
        [6,"720/720",3003,3004],
        [6,"720/720",3035,3037],
        [12,"1440/553",3077],
        [12,"850/1260",5896],
        [6,"720/720",3080,3081],
      ]],
      ["Candles", [
        [6,"720/620",3040,3041],
        [6,"1080/1645",3042],
        [6,"1080/1587",3043],
        [6,"1080/893",3044],
        [6,"1080/929",3045],
      ]],
      ["Collection with Non Citizen, 2023", [
        [6,"720/900",3047,3048],
        [6,"720/956",3049,3050],
        [6,"720/540",3052,3051],
        [12,"1440/680",3053],
        [6,"720/720",3056,3057],
      ]],
      ["Cowboys of the Wild East Tour", [
        [12,"1440/776",3059],
        [12,"1000/1223.67",5935],
      ]],
      ["For cowboys only", [
        [12,"1080/1159",5920],
        [12,"900/1271.25",5938],
      ]],
    ],
  },
};

export function coverSource(id) {
  const collection=collections[id];
  if(collection && id!=='kaik')return 'design/cases/'+collection.folder+'/'+collection.media[0][0];
  return 'design/case-covers/scroll/'+id+(id==='sub-urban'?'.preview':'.1600')+'.webp';
}

export function introduction(id) {
  return galleries[id]?.lead || collections[id]?.lead || projects.find(p=>p[0]===id)?.[1];
}

function collectionGallery(id, videos) {
  const {folder,lead,media,darkPanels}=collections[id];
  const title=projects.find(p=>p[0]===id)[1];
  const blocks=[];
  let block;
  for(const [file,ratio,text,videoId] of media){
    if(!block || text){
      block={text,tiles:[]};
      blocks.push(block);
    }
    const src='design/cases/'+folder+'/'+file;
    const video=videos.get(videoId);
    // Keep an exported frame for offline use and while the clip is loading.
    const tile=video ? {...video,preview:src} : {kind:'image',src};
    if(darkPanels?.includes(file))tile.darkPanel=true;
    block.tiles.push({...tile,id:file.split('.')[0],ratio,label:block.text || title});
    videos.delete(videoId);
  }
  if(id==='kaik' && videos.size)blocks.push({tiles:[...videos.values()]});
  return {lead,blocks};
}

function gallery(id, project, videos = new Map()) {
  const {folder, lead, sections, videoSlots, vectors = []} = galleries[id];
  const blocks = sections.map(([text, rows]) => ({
    text, space: 'clamp(36px, 6vw, 100px)',
    tiles: rows.flatMap(([span, ratio, ...ids]) => ids.map(key => {
      // Keep tile IDs stable when artwork switches from a raster export to SVG.
      const extension = vectors.includes(key) ? '.svg' : '.webp';
      const src = 'design/cases/'+folder+'/'+(String(key).includes('.') ? key : key+extension);
      const videoId=videoSlots?.[key];
      const video=videos.get(videoId);
      videos.delete(videoId);
      const file=video ? {...video,preview:src} : {kind:'image',src};
      const aspect=video?.width && video.height ? video.width+'/'+video.height : ratio;
      return {...file,id:String(key), label:text || project?.title || folder, span, ratio:aspect};
    })),
  }));
  if (id==='euphoria') {
    const vinyl=videos.get('46307783-6f9e-427b-ac16-9830ae4dc6f7-0');
    if (vinyl) {
      const inserts=blocks.find(b=>b.text==='Vinyl').tiles;
      const afterGatefold=inserts.findIndex(tile=>tile.id==='2478')+1;
      inserts.splice(afterGatefold,0,{...vinyl,label:'Euphoria · Vinyl',span:6,ratio:'3/4'});
    }
  } else if (videos.size) blocks.push({space:'var(--story-gap)', tiles:[...videos.values()]});
  return {lead:lead || project?.indexDescription || project?.title || 'Supermetal', blocks};
}

export function euphoria() {
  return gallery('euphoria');
}

export function fromCatalog(data, id) {
  const project = data.cases.find(p=>p.id===id);
  const tiles = [];
  // Some films are published in Index without a case association.
  const linked=new Set(collections[id]?.media.map(entry=>entry[3]).filter(Boolean));
  for (const work of data.works) {
    if (work.status !== 'published' || work.trashed) continue;
    work.media.forEach((file,i)=>{
      if (work.caseId!==id && !linked.has(work.id+'-'+i)) return;
      if (!['image','video'].includes(file.kind)) return;
      const local = file.src.replace('https://vanokregular.com/scroll-hybrid/', '');
      tiles.push({...file,src:local,original:file.src,id:work.id+'-'+i,
        span:[7,5,4,4,4,6,6,12][tiles.length%8],label:work.title});
    });
  }
  const videos=new Map(tiles.filter(tile=>tile.kind==='video').map(tile=>[tile.id,tile]));
  if (collections[id]) return collectionGallery(id,videos);
  if (galleries[id]) return gallery(id, project, videos);
  return {lead:project?.indexDescription || project?.title || projects.find(p=>p[0]===id)[1],blocks:[{tiles}]};
}

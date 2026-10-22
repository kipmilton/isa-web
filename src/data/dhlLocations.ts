export interface InternationalCountry {
  name: string;
  code: string;
  hasStates?: boolean;
}

export interface KenyaTown {
  name: string;
  postalCode: string;
  latitude: number;
  longitude: number;
}

export interface KenyaCountyData {
  county: string;
  code: number;
  towns: KenyaTown[];
}

export const KENYA_REST_OF_COUNTRY: KenyaCountyData[] = [
  {
    "county": "Mombasa",
    "code": 1,
    "towns": [
      {
        "name": "Bamburi",
        "postalCode": "80101",
        "latitude": -4,
        "longitude": 39.7167
      },
      {
        "name": "Changamwe",
        "postalCode": "80102",
        "latitude": -4.0166,
        "longitude": 39.6289
      },
      {
        "name": "Coast Gen. Hospital",
        "postalCode": "80103",
        "latitude": -3.9307,
        "longitude": 39.6985
      },
      {
        "name": "Docks",
        "postalCode": "80104",
        "latitude": -3.9307,
        "longitude": 39.6985
      },
      {
        "name": "Kanamai",
        "postalCode": "80123",
        "latitude": -3.9172,
        "longitude": 39.472
      },
      {
        "name": "Kengeleni",
        "postalCode": "80122",
        "latitude": -4.0397,
        "longitude": 39.6804
      },
      {
        "name": "Kilindini",
        "postalCode": "80107",
        "latitude": -4.0597,
        "longitude": 39.6503
      },
      {
        "name": "Likoni",
        "postalCode": "80110",
        "latitude": -4.0839,
        "longitude": 39.6616
      },
      {
        "name": "Makupa",
        "postalCode": "80112",
        "latitude": -3.9204,
        "longitude": 39.6497
      },
      {
        "name": "Mkomani",
        "postalCode": "80106",
        "latitude": -3.9307,
        "longitude": 39.6985
      },
      {
        "name": "Moi Airport",
        "postalCode": "80115",
        "latitude": -3.9204,
        "longitude": 39.6497
      },
      {
        "name": "Mombasa",
        "postalCode": "80100",
        "latitude": -4.0547,
        "longitude": 39.6636
      },
      {
        "name": "Mtongwe",
        "postalCode": "80111",
        "latitude": -3.9204,
        "longitude": 39.6497
      },
      {
        "name": "Mtopanga",
        "postalCode": "80117",
        "latitude": -3.9204,
        "longitude": 39.6497
      },
      {
        "name": "Nyali",
        "postalCode": "80118",
        "latitude": -3.9204,
        "longitude": 39.6497
      }
    ]
  },
  {
    "county": "Kwale",
    "code": 2,
    "towns": [
      {
        "name": "Diani Beach",
        "postalCode": "80401",
        "latitude": -4.2777,
        "longitude": 39.5941
      },
      {
        "name": "Kikoneni",
        "postalCode": "80410",
        "latitude": -4.4477,
        "longitude": 39.31
      },
      {
        "name": "Kinango",
        "postalCode": "80405",
        "latitude": -4.1372,
        "longitude": 39.3153
      },
      {
        "name": "Kwale",
        "postalCode": "80403",
        "latitude": -4.1737,
        "longitude": 39.4521
      },
      {
        "name": "Lunga Lunga",
        "postalCode": "80402",
        "latitude": -4.5528,
        "longitude": 39.1236
      },
      {
        "name": "Matuga",
        "postalCode": "80406",
        "latitude": -4.168,
        "longitude": 39.5707
      },
      {
        "name": "Msambweni",
        "postalCode": "80404",
        "latitude": -4.4619,
        "longitude": 39.4826
      },
      {
        "name": "Samburu",
        "postalCode": "80120",
        "latitude": -3.7947,
        "longitude": 39.2637
      },
      {
        "name": "Shimba Hills",
        "postalCode": "80407",
        "latitude": -4.3627,
        "longitude": 39.4155
      },
      {
        "name": "Shimoni",
        "postalCode": "80409",
        "latitude": -4.6476,
        "longitude": 39.3817
      },
      {
        "name": "Ukunda",
        "postalCode": "80400",
        "latitude": -4.2929,
        "longitude": 39.564
      }
    ]
  },
  {
    "county": "Kilifi",
    "code": 3,
    "towns": [
      {
        "name": "Bamba",
        "postalCode": "80210",
        "latitude": -3.541,
        "longitude": 39.5227
      },
      {
        "name": "Ganze",
        "postalCode": "80205",
        "latitude": -3.5439,
        "longitude": 39.6928
      },
      {
        "name": "Gede",
        "postalCode": "80208",
        "latitude": -3.305,
        "longitude": 40.0121
      },
      {
        "name": "Gongoni",
        "postalCode": "80206",
        "latitude": -3.0367,
        "longitude": 40.1375
      },
      {
        "name": "Kakoneni",
        "postalCode": "80209",
        "latitude": -3.1699,
        "longitude": 39.8627
      },
      {
        "name": "Kaloleni",
        "postalCode": "80105",
        "latitude": -3.8141,
        "longitude": 39.6314
      },
      {
        "name": "Kilifi",
        "postalCode": "80108",
        "latitude": -3.6305,
        "longitude": 39.8499
      },
      {
        "name": "Madina",
        "postalCode": "80207",
        "latitude": -3.0419,
        "longitude": 40.0154
      },
      {
        "name": "Malindi",
        "postalCode": "80200",
        "latitude": -3.218,
        "longitude": 40.1169
      },
      {
        "name": "Mambrui",
        "postalCode": "80213",
        "latitude": -3.1208,
        "longitude": 40.16
      },
      {
        "name": "Mariakani",
        "postalCode": "80113",
        "latitude": -3.8626,
        "longitude": 39.4746
      },
      {
        "name": "Mazeras",
        "postalCode": "80114",
        "latitude": -3.9204,
        "longitude": 39.6497
      },
      {
        "name": "Mtwapa",
        "postalCode": "80109",
        "latitude": -3.9394,
        "longitude": 39.7488
      },
      {
        "name": "Ngomeni",
        "postalCode": "80212",
        "latitude": -2.9983,
        "longitude": 40.1881
      },
      {
        "name": "Vipingo",
        "postalCode": "80119",
        "latitude": -3.8147,
        "longitude": 39.8128
      },
      {
        "name": "Vitengeni",
        "postalCode": "80211",
        "latitude": -3.3638,
        "longitude": 39.7103
      },
      {
        "name": "Watamu",
        "postalCode": "80202",
        "latitude": -3.3533,
        "longitude": 40.0209
      }
    ]
  },
  {
    "county": "Tana River",
    "code": 4,
    "towns": [
      {
        "name": "Garsen",
        "postalCode": "80201",
        "latitude": -2.2664,
        "longitude": 40.1098
      },
      {
        "name": "Hola",
        "postalCode": "70101",
        "latitude": -1.4826,
        "longitude": 40.0334
      },
      {
        "name": "Tarasaa",
        "postalCode": "80203",
        "latitude": -2.4419,
        "longitude": 40.1708
      }
    ]
  },
  {
    "county": "Lamu",
    "code": 5,
    "towns": [
      {
        "name": "Faza",
        "postalCode": "80501",
        "latitude": -2.056,
        "longitude": 41.1118
      },
      {
        "name": "Lamu",
        "postalCode": "80500",
        "latitude": -2.2717,
        "longitude": 40.902
      },
      {
        "name": "Mokowe",
        "postalCode": "80502",
        "latitude": -2.2368,
        "longitude": 40.8455
      },
      {
        "name": "Mpeketoni",
        "postalCode": "80503",
        "latitude": -2.3891,
        "longitude": 40.6981
      },
      {
        "name": "Witu",
        "postalCode": "80504",
        "latitude": -2.3889,
        "longitude": 40.4383
      }
    ]
  },
  {
    "county": "Taita-Taveta",
    "code": 6,
    "towns": [
      {
        "name": "Chumvini",
        "postalCode": "80314",
        "latitude": -3.4369,
        "longitude": 38.4157
      },
      {
        "name": "Kasigau",
        "postalCode": "80307",
        "latitude": -3.4192,
        "longitude": 38.3346
      },
      {
        "name": "Luandanyi",
        "postalCode": "50219",
        "latitude": 0.5577,
        "longitude": 34.6367
      },
      {
        "name": "Maktau",
        "postalCode": "80315",
        "latitude": -3.4083,
        "longitude": 38.1368
      },
      {
        "name": "Manga",
        "postalCode": "40509",
        "latitude": -0.6193,
        "longitude": 34.9811
      },
      {
        "name": "Manyani",
        "postalCode": "80301",
        "latitude": -3.4192,
        "longitude": 38.3346
      },
      {
        "name": "Maungu",
        "postalCode": "80317",
        "latitude": -3.5581,
        "longitude": 38.7491
      },
      {
        "name": "Mgambonyi",
        "postalCode": "80313",
        "latitude": -3.3442,
        "longitude": 38.3612
      },
      {
        "name": "Mgange",
        "postalCode": "80306",
        "latitude": -3.4011,
        "longitude": 38.3129
      },
      {
        "name": "Mwatate",
        "postalCode": "80305",
        "latitude": -3.505,
        "longitude": 38.3772
      },
      {
        "name": "Ng’Ambwa",
        "postalCode": "80311",
        "latitude": -3.4369,
        "longitude": 38.4157
      },
      {
        "name": "Sagalla",
        "postalCode": "80308",
        "latitude": -3.5096,
        "longitude": 38.5762
      },
      {
        "name": "Tausa",
        "postalCode": "80309",
        "latitude": -3.3275,
        "longitude": 38.4788
      },
      {
        "name": "Taveta",
        "postalCode": "80302",
        "latitude": -3.3988,
        "longitude": 37.6834
      },
      {
        "name": "Voi",
        "postalCode": "80300",
        "latitude": -3.396,
        "longitude": 38.5561
      },
      {
        "name": "Werugha",
        "postalCode": "80303",
        "latitude": -3.4192,
        "longitude": 38.3346
      },
      {
        "name": "Wundanyi",
        "postalCode": "80304",
        "latitude": -3.3964,
        "longitude": 38.3573
      }
    ]
  },
  {
    "county": "Garissa",
    "code": 7,
    "towns": [
      {
        "name": "Bura East",
        "postalCode": "70102",
        "latitude": -1.0667,
        "longitude": 39.95
      },
      {
        "name": "Bura Tana",
        "postalCode": "70104",
        "latitude": -0.6276,
        "longitude": 39.996
      },
      {
        "name": "Dadaab",
        "postalCode": "70103",
        "latitude": 0.0524,
        "longitude": 40.3086
      },
      {
        "name": "Garissa",
        "postalCode": "70100",
        "latitude": -0.4528,
        "longitude": 39.646
      },
      {
        "name": "Garissa Town",
        "postalCode": "70100",
        "latitude": -0.4532,
        "longitude": 39.6461
      },
      {
        "name": "Hulugho",
        "postalCode": "70106",
        "latitude": -1.6333,
        "longitude": 40.9167
      },
      {
        "name": "Masalani",
        "postalCode": "70105",
        "latitude": -0.6276,
        "longitude": 39.996
      },
      {
        "name": "Modo Gashe",
        "postalCode": "70102",
        "latitude": -0.6276,
        "longitude": 39.996
      },
      {
        "name": "Modogashe",
        "postalCode": "70104",
        "latitude": 0.7333,
        "longitude": 39.1833
      }
    ]
  },
  {
    "county": "Wajir",
    "code": 8,
    "towns": [
      {
        "name": "Bute",
        "postalCode": "70205",
        "latitude": 3.1,
        "longitude": 39.3667
      },
      {
        "name": "Eldas",
        "postalCode": "70204",
        "latitude": 2.45,
        "longitude": 39.5833
      },
      {
        "name": "Griftu",
        "postalCode": "70202",
        "latitude": 2.1,
        "longitude": 39.9
      },
      {
        "name": "Habaswein",
        "postalCode": "70201",
        "latitude": 1.0166,
        "longitude": 39.4912
      },
      {
        "name": "Tarbaj",
        "postalCode": "70203",
        "latitude": 2.3833,
        "longitude": 40.3333
      },
      {
        "name": "Wajir",
        "postalCode": "70200",
        "latitude": 1.7471,
        "longitude": 40.0573
      },
      {
        "name": "Wajir Town",
        "postalCode": "70200",
        "latitude": 1.7471,
        "longitude": 40.0573
      }
    ]
  },
  {
    "county": "Mandera",
    "code": 9,
    "towns": [
      {
        "name": "Banissa",
        "postalCode": "70303",
        "latitude": 3.9333,
        "longitude": 40.3333
      },
      {
        "name": "Elwak",
        "postalCode": "70301",
        "latitude": 3.9373,
        "longitude": 41.8569
      },
      {
        "name": "Lafey",
        "postalCode": "70304",
        "latitude": 3.4,
        "longitude": 41.4833
      },
      {
        "name": "Mandera",
        "postalCode": "70300",
        "latitude": 3.9373,
        "longitude": 41.8569
      },
      {
        "name": "Mandera Town",
        "postalCode": "70300",
        "latitude": 3.9373,
        "longitude": 41.8569
      },
      {
        "name": "Rhamu",
        "postalCode": "70301",
        "latitude": 3.9367,
        "longitude": 41.2217
      },
      {
        "name": "Takaba",
        "postalCode": "70305",
        "latitude": 3.4167,
        "longitude": 40.2167
      }
    ]
  },
  {
    "county": "Marsabit",
    "code": 10,
    "towns": [
      {
        "name": "Laisamis",
        "postalCode": "60502",
        "latitude": 1.5932,
        "longitude": 37.8059
      },
      {
        "name": "Loiyangalani",
        "postalCode": "60501",
        "latitude": 2.7444,
        "longitude": 36.7146
      },
      {
        "name": "Marsabit",
        "postalCode": "60500",
        "latitude": 2.3347,
        "longitude": 37.9909
      },
      {
        "name": "Moyale",
        "postalCode": "60700",
        "latitude": 3.5266,
        "longitude": 39.0561
      },
      {
        "name": "Sololo",
        "postalCode": "60701",
        "latitude": 3.5266,
        "longitude": 39.0561
      }
    ]
  },
  {
    "county": "Isiolo",
    "code": 11,
    "towns": [
      {
        "name": "Archers Post",
        "postalCode": "60302",
        "latitude": 0.7109,
        "longitude": 38.1242
      },
      {
        "name": "Garba Tulla",
        "postalCode": "60301",
        "latitude": 0.7109,
        "longitude": 38.1242
      },
      {
        "name": "Garbatulla",
        "postalCode": "60301",
        "latitude": 0.5333,
        "longitude": 38.5167
      },
      {
        "name": "Isiolo",
        "postalCode": "60300",
        "latitude": 0.3546,
        "longitude": 37.5822
      },
      {
        "name": "Isiolo Town",
        "postalCode": "60300",
        "latitude": 0.3546,
        "longitude": 37.5822
      },
      {
        "name": "Kinna",
        "postalCode": "60303",
        "latitude": 0.3167,
        "longitude": 38.2
      },
      {
        "name": "Merti",
        "postalCode": "60303",
        "latitude": 1.0672,
        "longitude": 38.6662
      },
      {
        "name": "Oldonyiro",
        "postalCode": "60304",
        "latitude": 0.6,
        "longitude": 37.15
      }
    ]
  },
  {
    "county": "Meru",
    "code": 12,
    "towns": [
      {
        "name": "Githiga",
        "postalCode": "00903",
        "latitude": -1.1544,
        "longitude": 36.789
      },
      {
        "name": "Githongo",
        "postalCode": "60205",
        "latitude": -0.0037,
        "longitude": 37.5921
      },
      {
        "name": "Igoji",
        "postalCode": "60212",
        "latitude": -0.1667,
        "longitude": 37.6333
      },
      {
        "name": "Kianjai",
        "postalCode": "60603",
        "latitude": 0.1833,
        "longitude": 37.8
      },
      {
        "name": "Kibirichia",
        "postalCode": "60201",
        "latitude": -0.0037,
        "longitude": 37.5921
      },
      {
        "name": "Kiirua",
        "postalCode": "60207",
        "latitude": 0.0333,
        "longitude": 37.5833
      },
      {
        "name": "Kiriua",
        "postalCode": "01017",
        "latitude": -0.9784,
        "longitude": 37.02
      },
      {
        "name": "Laare",
        "postalCode": "60601",
        "latitude": 0.3167,
        "longitude": 37.9833
      },
      {
        "name": "Maua",
        "postalCode": "60600",
        "latitude": 0.2333,
        "longitude": 37.9333
      },
      {
        "name": "Meru Town (CBD)",
        "postalCode": "60200",
        "latitude": 0.05,
        "longitude": 37.65
      },
      {
        "name": "Mikinduri",
        "postalCode": "60602",
        "latitude": 0.1333,
        "longitude": 37.8333
      },
      {
        "name": "Mitunguu",
        "postalCode": "60214",
        "latitude": -0.1,
        "longitude": 37.7833
      },
      {
        "name": "Muthara",
        "postalCode": "60604",
        "latitude": 0.2167,
        "longitude": 37.75
      },
      {
        "name": "Nkubu",
        "postalCode": "60202",
        "latitude": -0.0667,
        "longitude": 37.6667
      },
      {
        "name": "Ruiri",
        "postalCode": "60209",
        "latitude": 0.1667,
        "longitude": 37.65
      },
      {
        "name": "Timau",
        "postalCode": "60206",
        "latitude": 0.0833,
        "longitude": 37.25
      },
      {
        "name": "Urru",
        "postalCode": "60208",
        "latitude": 0.1167,
        "longitude": 37.6833
      }
    ]
  },
  {
    "county": "Tharaka-Nithi",
    "code": 13,
    "towns": [
      {
        "name": "Chiakanyinga",
        "postalCode": "60410",
        "latitude": -0.322,
        "longitude": 37.7202
      },
      {
        "name": "Chiakariga",
        "postalCode": "60409",
        "latitude": -0.2569,
        "longitude": 37.7346
      },
      {
        "name": "Chogoria",
        "postalCode": "60401",
        "latitude": -0.2295,
        "longitude": 37.6273
      },
      {
        "name": "Chuka",
        "postalCode": "60400",
        "latitude": -0.3332,
        "longitude": 37.6459
      },
      {
        "name": "Gathunga",
        "postalCode": "10115",
        "latitude": -0.459,
        "longitude": 36.998
      },
      {
        "name": "Gatunga",
        "postalCode": "60404",
        "latitude": -0.0998,
        "longitude": 38.0119
      },
      {
        "name": "Huduma Chuka",
        "postalCode": "60411",
        "latitude": -0.322,
        "longitude": 37.7202
      },
      {
        "name": "Igoji",
        "postalCode": "60402",
        "latitude": -0.1931,
        "longitude": 37.6672
      },
      {
        "name": "Ikuu",
        "postalCode": "60405",
        "latitude": -0.372,
        "longitude": 37.653
      },
      {
        "name": "Kaanwa",
        "postalCode": "60411",
        "latitude": -0.322,
        "longitude": 37.7202
      },
      {
        "name": "Kathwana",
        "postalCode": "60406",
        "latitude": -0.3314,
        "longitude": 37.8686
      },
      {
        "name": "Magumoni",
        "postalCode": "60403",
        "latitude": -0.2569,
        "longitude": 37.7346
      },
      {
        "name": "Magutuni",
        "postalCode": "60407",
        "latitude": -0.2299,
        "longitude": 37.7358
      },
      {
        "name": "Marima",
        "postalCode": "60408",
        "latitude": -0.2667,
        "longitude": 37.6667
      },
      {
        "name": "Marimanti",
        "postalCode": "60215",
        "latitude": -0.1546,
        "longitude": 37.9763
      },
      {
        "name": "Nkondi",
        "postalCode": "60214",
        "latitude": -0.0431,
        "longitude": 37.958
      },
      {
        "name": "Tunyai",
        "postalCode": "60213",
        "latitude": -0.1761,
        "longitude": 37.8369
      }
    ]
  },
  {
    "county": "Embu",
    "code": 14,
    "towns": [
      {
        "name": "Embu",
        "postalCode": "60100",
        "latitude": -0.5399,
        "longitude": 37.4574
      },
      {
        "name": "Gachoka",
        "postalCode": "60119",
        "latitude": -0.6223,
        "longitude": 37.5347
      },
      {
        "name": "Ishiara",
        "postalCode": "60102",
        "latitude": -0.453,
        "longitude": 37.7888
      },
      {
        "name": "Kanja",
        "postalCode": "60118",
        "latitude": -0.3822,
        "longitude": 37.5159
      },
      {
        "name": "Kanyuambora",
        "postalCode": "60106",
        "latitude": -0.4645,
        "longitude": 37.7206
      },
      {
        "name": "Karaba",
        "postalCode": "60105",
        "latitude": -0.75,
        "longitude": 37.4167
      },
      {
        "name": "Karingari",
        "postalCode": "60107",
        "latitude": -0.4713,
        "longitude": 37.5063
      },
      {
        "name": "Karurumo",
        "postalCode": "60117",
        "latitude": -0.469,
        "longitude": 37.6524
      },
      {
        "name": "Kevote",
        "postalCode": "60108",
        "latitude": -0.4402,
        "longitude": 37.5317
      },
      {
        "name": "Kiambere",
        "postalCode": "60109",
        "latitude": -0.6952,
        "longitude": 37.7945
      },
      {
        "name": "Kianjokoma",
        "postalCode": "60122",
        "latitude": -0.3997,
        "longitude": 37.5031
      },
      {
        "name": "Kibugu",
        "postalCode": "60112",
        "latitude": -0.4446,
        "longitude": 37.435
      },
      {
        "name": "Kindaruma",
        "postalCode": "01031",
        "latitude": -0.924,
        "longitude": 36.9372
      },
      {
        "name": "Kiritiri",
        "postalCode": "60113",
        "latitude": -0.6877,
        "longitude": 37.648
      },
      {
        "name": "Kithimu",
        "postalCode": "60114",
        "latitude": -0.5212,
        "longitude": 37.5572
      },
      {
        "name": "Kubu Kubu",
        "postalCode": "60125",
        "latitude": -0.4774,
        "longitude": 37.4415
      },
      {
        "name": "Kyeni",
        "postalCode": "90209",
        "latitude": -0.4122,
        "longitude": 37.5856
      },
      {
        "name": "Manyatta",
        "postalCode": "60101",
        "latitude": -0.5349,
        "longitude": 37.6029
      },
      {
        "name": "Masinga",
        "postalCode": "90141",
        "latitude": -1.8179,
        "longitude": 37.5371
      },
      {
        "name": "Nganduri",
        "postalCode": "60115",
        "latitude": -0.5212,
        "longitude": 37.5572
      },
      {
        "name": "Runyenjes",
        "postalCode": "60103",
        "latitude": -0.423,
        "longitude": 37.5704
      },
      {
        "name": "Siakago",
        "postalCode": "60104",
        "latitude": -0.5773,
        "longitude": 37.64
      },
      {
        "name": "Wachoro",
        "postalCode": "60121",
        "latitude": -0.4774,
        "longitude": 37.4415
      }
    ]
  },
  {
    "county": "Kitui",
    "code": 15,
    "towns": [
      {
        "name": "Chuluni",
        "postalCode": "90219",
        "latitude": -1.4186,
        "longitude": 38.0422
      },
      {
        "name": "Endau",
        "postalCode": "90206",
        "latitude": -1.313,
        "longitude": 38.5187
      },
      {
        "name": "Kabati",
        "postalCode": "90205",
        "latitude": -1.234,
        "longitude": 37.9157
      },
      {
        "name": "Kamuwongo",
        "postalCode": "90403",
        "latitude": -0.7106,
        "longitude": 38.0785
      },
      {
        "name": "Katse",
        "postalCode": "90404",
        "latitude": -0.5076,
        "longitude": 38.0818
      },
      {
        "name": "Katutu",
        "postalCode": "90217",
        "latitude": -1.1844,
        "longitude": 37.8193
      },
      {
        "name": "Kisasi",
        "postalCode": "90204",
        "latitude": -1.5282,
        "longitude": 38.0234
      },
      {
        "name": "Kitui",
        "postalCode": "90200",
        "latitude": -1.367,
        "longitude": 38.0106
      },
      {
        "name": "Kiusyani",
        "postalCode": "90218",
        "latitude": -1.4884,
        "longitude": 38.1367
      },
      {
        "name": "Kwavonza",
        "postalCode": "90215",
        "latitude": -1.4884,
        "longitude": 38.1367
      },
      {
        "name": "Matinyani",
        "postalCode": "90210",
        "latitude": -1.3085,
        "longitude": 37.9917
      },
      {
        "name": "Mbitini",
        "postalCode": "90214",
        "latitude": -1.5927,
        "longitude": 38.1173
      },
      {
        "name": "Mutha",
        "postalCode": "90211",
        "latitude": -1.7965,
        "longitude": 38.427
      },
      {
        "name": "Ndooa",
        "postalCode": "90202",
        "latitude": -1.2259,
        "longitude": 38.1897
      },
      {
        "name": "Nuu",
        "postalCode": "90408",
        "latitude": -1.0562,
        "longitude": 38.3611
      },
      {
        "name": "Tulia",
        "postalCode": "90203",
        "latitude": -1.1858,
        "longitude": 37.9777
      },
      {
        "name": "Voo",
        "postalCode": "90212",
        "latitude": -1.6674,
        "longitude": 38.3243
      },
      {
        "name": "Zombe",
        "postalCode": "90213",
        "latitude": -1.4507,
        "longitude": 38.2349
      }
    ]
  },
  {
    "county": "Machakos",
    "code": 16,
    "towns": [
      {
        "name": "Athi River",
        "postalCode": "00204",
        "latitude": -1.4563,
        "longitude": 36.9783
      },
      {
        "name": "Chumvi",
        "postalCode": "90147",
        "latitude": -1.8179,
        "longitude": 37.5371
      },
      {
        "name": "Daystar",
        "postalCode": "90145",
        "latitude": -1.8179,
        "longitude": 37.5371
      },
      {
        "name": "Ekalakala",
        "postalCode": "90139",
        "latitude": -1.5538,
        "longitude": 37.4607
      },
      {
        "name": "Iiani",
        "postalCode": "90120",
        "latitude": -1.7509,
        "longitude": 37.5217
      },
      {
        "name": "Kaewa",
        "postalCode": "90150",
        "latitude": -1.4481,
        "longitude": 37.3056
      },
      {
        "name": "Katangi",
        "postalCode": "90106",
        "latitude": -1.2593,
        "longitude": 37.3104
      },
      {
        "name": "Kathiani",
        "postalCode": "90105",
        "latitude": -1.4664,
        "longitude": 37.3203
      },
      {
        "name": "Kaviani",
        "postalCode": "90107",
        "latitude": -1.4727,
        "longitude": 37.3095
      },
      {
        "name": "Kivunga",
        "postalCode": "90111",
        "latitude": -1.2997,
        "longitude": 37.4393
      },
      {
        "name": "Lita",
        "postalCode": "90109",
        "latitude": -1.4664,
        "longitude": 37.3203
      },
      {
        "name": "Machakos",
        "postalCode": "90100",
        "latitude": -1.5223,
        "longitude": 37.2652
      },
      {
        "name": "Masii",
        "postalCode": "90101",
        "latitude": -1.4613,
        "longitude": 37.4385
      },
      {
        "name": "Matuu",
        "postalCode": "90119",
        "latitude": -1.1454,
        "longitude": 37.5467
      },
      {
        "name": "Mitaboni",
        "postalCode": "90104",
        "latitude": -1.3759,
        "longitude": 37.2507
      },
      {
        "name": "Mlolongo",
        "postalCode": "00519",
        "latitude": -1.3964,
        "longitude": 36.9403
      },
      {
        "name": "Mutituni",
        "postalCode": "90117",
        "latitude": -1.2997,
        "longitude": 37.4393
      },
      {
        "name": "Muumandu",
        "postalCode": "90114",
        "latitude": -1.6615,
        "longitude": 37.2845
      },
      {
        "name": "Ndalani",
        "postalCode": "90118",
        "latitude": -1.0922,
        "longitude": 37.4865
      }
    ]
  },
  {
    "county": "Makueni",
    "code": 17,
    "towns": [
      {
        "name": "Ikalaasa",
        "postalCode": "90135",
        "latitude": -1.5538,
        "longitude": 37.4607
      },
      {
        "name": "Kalamba",
        "postalCode": "90122",
        "latitude": -1.8683,
        "longitude": 37.5122
      },
      {
        "name": "Kalawa",
        "postalCode": "90126",
        "latitude": -1.654,
        "longitude": 37.7024
      },
      {
        "name": "Kasikeu",
        "postalCode": "90123",
        "latitude": -1.9481,
        "longitude": 37.385
      },
      {
        "name": "Kathonzweni",
        "postalCode": "90302",
        "latitude": -1.9137,
        "longitude": 37.7319
      },
      {
        "name": "Kikima",
        "postalCode": "90125",
        "latitude": -1.6621,
        "longitude": 37.4469
      },
      {
        "name": "Kilala",
        "postalCode": "90305",
        "latitude": -1.7706,
        "longitude": 37.5543
      },
      {
        "name": "Kithimani",
        "postalCode": "90124",
        "latitude": -1.7509,
        "longitude": 37.5217
      },
      {
        "name": "Kitise",
        "postalCode": "90303",
        "latitude": -2.0488,
        "longitude": 37.8756
      },
      {
        "name": "Kola",
        "postalCode": "90108",
        "latitude": -1.7066,
        "longitude": 37.3477
      },
      {
        "name": "Makueni",
        "postalCode": "90300",
        "latitude": -1.8039,
        "longitude": 37.624
      },
      {
        "name": "Mavindini",
        "postalCode": "90304",
        "latitude": -1.8615,
        "longitude": 37.6597
      },
      {
        "name": "Mbumbuni",
        "postalCode": "90127",
        "latitude": -1.6223,
        "longitude": 37.5618
      },
      {
        "name": "Miu",
        "postalCode": "90112",
        "latitude": -1.2997,
        "longitude": 37.4393
      },
      {
        "name": "Nziu",
        "postalCode": "90143",
        "latitude": -1.8179,
        "longitude": 37.5371
      },
      {
        "name": "Okia",
        "postalCode": "90301",
        "latitude": -1.7706,
        "longitude": 37.5127
      },
      {
        "name": "Tawa",
        "postalCode": "90133",
        "latitude": -1.5538,
        "longitude": 37.4607
      }
    ]
  },
  {
    "county": "Nyandarua",
    "code": 18,
    "towns": [
      {
        "name": "Igwamiti",
        "postalCode": "20307",
        "latitude": -0.1649,
        "longitude": 36.4363
      },
      {
        "name": "Kaheho",
        "postalCode": "20304",
        "latitude": -0.1913,
        "longitude": 36.5018
      },
      {
        "name": "Kanyaagia",
        "postalCode": "20309",
        "latitude": -0.1649,
        "longitude": 36.4363
      },
      {
        "name": "Leshau",
        "postalCode": "20310",
        "latitude": 0.0955,
        "longitude": 36.4779
      },
      {
        "name": "Miharati",
        "postalCode": "20301",
        "latitude": -0.3996,
        "longitude": 36.4927
      },
      {
        "name": "Mukeu",
        "postalCode": "20315",
        "latitude": -0.3146,
        "longitude": 36.4915
      },
      {
        "name": "Murungaru",
        "postalCode": "20316",
        "latitude": -0.3146,
        "longitude": 36.4915
      },
      {
        "name": "Ndaragwa",
        "postalCode": "20306",
        "latitude": -0.0636,
        "longitude": 36.5243
      },
      {
        "name": "Ndunyu Njeru",
        "postalCode": "20317",
        "latitude": -0.5459,
        "longitude": 36.5618
      },
      {
        "name": "Ngano",
        "postalCode": "20308",
        "latitude": -0.1075,
        "longitude": 36.2725
      },
      {
        "name": "North-Kinangop",
        "postalCode": "20318",
        "latitude": -0.6051,
        "longitude": 36.577
      },
      {
        "name": "Ol-Kalou",
        "postalCode": "20303",
        "latitude": -0.1649,
        "longitude": 36.4363
      },
      {
        "name": "Oljoro-Orok",
        "postalCode": "20302",
        "latitude": -0.0747,
        "longitude": 36.3629
      },
      {
        "name": "Passenga",
        "postalCode": "20311",
        "latitude": -0.2029,
        "longitude": 36.3493
      },
      {
        "name": "Rurii",
        "postalCode": "20313",
        "latitude": -0.3146,
        "longitude": 36.4915
      },
      {
        "name": "South-Kinangop",
        "postalCode": "20319",
        "latitude": -0.3146,
        "longitude": 36.4915
      },
      {
        "name": "Wanjohi",
        "postalCode": "20305",
        "latitude": -0.356,
        "longitude": 36.5363
      }
    ]
  },
  {
    "county": "Nyeri",
    "code": 19,
    "towns": [
      {
        "name": "Dedan Kimathi",
        "postalCode": "10143",
        "latitude": -0.4104,
        "longitude": 36.9767
      },
      {
        "name": "Endarasha",
        "postalCode": "10107",
        "latitude": -0.3055,
        "longitude": 36.796
      },
      {
        "name": "Gakere Road",
        "postalCode": "10109",
        "latitude": -0.4334,
        "longitude": 36.9641
      },
      {
        "name": "Gakindu",
        "postalCode": "10111",
        "latitude": -0.459,
        "longitude": 36.998
      },
      {
        "name": "Gatitu",
        "postalCode": "10114",
        "latitude": -0.459,
        "longitude": 36.998
      },
      {
        "name": "Gatugura",
        "postalCode": "10305",
        "latitude": -0.5534,
        "longitude": 37.2991
      },
      {
        "name": "Giakanja",
        "postalCode": "10108",
        "latitude": -0.4334,
        "longitude": 36.9641
      },
      {
        "name": "Kamakwa Rd",
        "postalCode": "10141",
        "latitude": -0.4104,
        "longitude": 36.9767
      },
      {
        "name": "Kamakwa Rd Huduma",
        "postalCode": "10142",
        "latitude": -0.4104,
        "longitude": 36.9767
      },
      {
        "name": "Karatina",
        "postalCode": "10101",
        "latitude": -0.4841,
        "longitude": 37.1266
      },
      {
        "name": "Karatina University",
        "postalCode": "10144",
        "latitude": -0.4104,
        "longitude": 36.9767
      },
      {
        "name": "Kiamariga",
        "postalCode": "10122",
        "latitude": -0.3852,
        "longitude": 37.0841
      },
      {
        "name": "Kiandu",
        "postalCode": "10123",
        "latitude": -0.4887,
        "longitude": 36.9665
      },
      {
        "name": "Kiganjo",
        "postalCode": "10102",
        "latitude": -0.3963,
        "longitude": 37.0001
      },
      {
        "name": "Kimahuri",
        "postalCode": "10125",
        "latitude": -0.2926,
        "longitude": 37.1123
      },
      {
        "name": "Kimathi Way",
        "postalCode": "10140",
        "latitude": -0.4104,
        "longitude": 36.9767
      },
      {
        "name": "Mugunda",
        "postalCode": "10129",
        "latitude": -0.1657,
        "longitude": 36.7023
      },
      {
        "name": "Mukurweini",
        "postalCode": "10103",
        "latitude": -0.5612,
        "longitude": 37.0447
      },
      {
        "name": "Munyu",
        "postalCode": "10130",
        "latitude": -0.4605,
        "longitude": 37.0307
      },
      {
        "name": "Mweiga",
        "postalCode": "10104",
        "latitude": -0.3198,
        "longitude": 36.9019
      },
      {
        "name": "Nyeri",
        "postalCode": "10100",
        "latitude": -0.4201,
        "longitude": 36.9476
      },
      {
        "name": "Othaya",
        "postalCode": "10106",
        "latitude": -0.5465,
        "longitude": 36.9318
      },
      {
        "name": "Ruringu",
        "postalCode": "10133",
        "latitude": -0.4306,
        "longitude": 36.9805
      },
      {
        "name": "Tumu-Tumu",
        "postalCode": "10136",
        "latitude": -0.4904,
        "longitude": 37.081
      }
    ]
  },
  {
    "county": "Kirinyaga",
    "code": 20,
    "towns": [
      {
        "name": "Baricho",
        "postalCode": "10302",
        "latitude": -0.5503,
        "longitude": 37.2463
      },
      {
        "name": "Huduma Kerugoya",
        "postalCode": "10311",
        "latitude": -0.5266,
        "longitude": 37.3375
      },
      {
        "name": "Kagio",
        "postalCode": "10306",
        "latitude": -0.6248,
        "longitude": 37.2555
      },
      {
        "name": "Kagumo",
        "postalCode": "10307",
        "latitude": -0.4733,
        "longitude": 37.2374
      },
      {
        "name": "Kerugoya",
        "postalCode": "10300",
        "latitude": -0.4989,
        "longitude": 37.2803
      },
      {
        "name": "Kiamutugu",
        "postalCode": "10309",
        "latitude": -0.4672,
        "longitude": 37.3905
      },
      {
        "name": "Kimbimbi",
        "postalCode": "10310",
        "latitude": -0.6223,
        "longitude": 37.3648
      },
      {
        "name": "Kimunye",
        "postalCode": "10312",
        "latitude": -0.4309,
        "longitude": 37.3101
      },
      {
        "name": "Kirinyaga",
        "postalCode": "10301",
        "latitude": -0.5534,
        "longitude": 37.2991
      },
      {
        "name": "Kutus",
        "postalCode": "10304",
        "latitude": -0.5753,
        "longitude": 37.3269
      },
      {
        "name": "Mururi",
        "postalCode": "60120",
        "latitude": -0.555,
        "longitude": 37.38
      },
      {
        "name": "Sagana",
        "postalCode": "10230",
        "latitude": -0.6681,
        "longitude": 37.2088
      },
      {
        "name": "Wanguru",
        "postalCode": "10303",
        "latitude": -0.6839,
        "longitude": 37.357
      }
    ]
  },
  {
    "county": "Murang'a",
    "code": 21,
    "towns": [
      {
        "name": "Gacharage-Ini",
        "postalCode": "10210",
        "latitude": -0.7075,
        "longitude": 36.9655
      },
      {
        "name": "Gakungu",
        "postalCode": "10232",
        "latitude": -0.7564,
        "longitude": 37.0889
      },
      {
        "name": "Gatara",
        "postalCode": "10212",
        "latitude": -0.7353,
        "longitude": 36.8825
      },
      {
        "name": "Gikoe",
        "postalCode": "10213",
        "latitude": -0.637,
        "longitude": 36.9299
      },
      {
        "name": "Githumu",
        "postalCode": "01032",
        "latitude": -0.8248,
        "longitude": 36.9089
      },
      {
        "name": "Gitugi",
        "postalCode": "10209",
        "latitude": -0.6519,
        "longitude": 37.0212
      },
      {
        "name": "Huduma Muranga",
        "postalCode": "10235",
        "latitude": -0.7564,
        "longitude": 37.0889
      },
      {
        "name": "Ichichi",
        "postalCode": "10227",
        "latitude": -0.7043,
        "longitude": 36.8438
      },
      {
        "name": "Kagundu-Ini",
        "postalCode": "01033",
        "latitude": -0.924,
        "longitude": 36.9372
      },
      {
        "name": "Kahuhia",
        "postalCode": "10206",
        "latitude": -0.7094,
        "longitude": 37.0429
      },
      {
        "name": "Kahuro",
        "postalCode": "10201",
        "latitude": -0.7482,
        "longitude": 37.0083
      },
      {
        "name": "Kahuti",
        "postalCode": "10214",
        "latitude": -0.7135,
        "longitude": 36.9657
      },
      {
        "name": "Kairo",
        "postalCode": "10215",
        "latitude": -0.6093,
        "longitude": 36.87
      },
      {
        "name": "Kakuzi",
        "postalCode": "01014",
        "latitude": -1.0045,
        "longitude": 37.2788
      },
      {
        "name": "Kamahuha",
        "postalCode": "10217",
        "latitude": -0.8422,
        "longitude": 37.1792
      },
      {
        "name": "Kambiti",
        "postalCode": "10226",
        "latitude": -0.7043,
        "longitude": 36.8438
      },
      {
        "name": "Kandara",
        "postalCode": "01034",
        "latitude": -0.8971,
        "longitude": 37.0028
      },
      {
        "name": "Kangari",
        "postalCode": "10218",
        "latitude": -0.7075,
        "longitude": 36.9655
      },
      {
        "name": "Kangema",
        "postalCode": "10202",
        "latitude": -0.6855,
        "longitude": 36.9646
      },
      {
        "name": "Kanyenyaini",
        "postalCode": "10220",
        "latitude": -0.7043,
        "longitude": 36.8438
      },
      {
        "name": "Kariua",
        "postalCode": "10231",
        "latitude": -0.8447,
        "longitude": 36.9691
      },
      {
        "name": "Kenol",
        "postalCode": "01020",
        "latitude": -0.9373,
        "longitude": 37.1228
      },
      {
        "name": "Kigumo",
        "postalCode": "10203",
        "latitude": -0.8021,
        "longitude": 36.9253
      },
      {
        "name": "Kihoya",
        "postalCode": "10207",
        "latitude": -0.6514,
        "longitude": 36.904
      },
      {
        "name": "Kiriaini",
        "postalCode": "10204",
        "latitude": -0.8792,
        "longitude": 36.8874
      },
      {
        "name": "Kora",
        "postalCode": "10244",
        "latitude": -0.6333,
        "longitude": 37
      },
      {
        "name": "Maragua",
        "postalCode": "10205",
        "latitude": -0.796,
        "longitude": 37.1329
      },
      {
        "name": "Mbiri",
        "postalCode": "10233",
        "latitude": -0.7564,
        "longitude": 37.0889
      },
      {
        "name": "Mukerenju",
        "postalCode": "01023",
        "latitude": -0.9509,
        "longitude": 37.05
      },
      {
        "name": "Muranga",
        "postalCode": "10200",
        "latitude": -0.721,
        "longitude": 37.1526
      },
      {
        "name": "Muruka",
        "postalCode": "01024",
        "latitude": -0.9313,
        "longitude": 37.062
      },
      {
        "name": "Saba-Saba",
        "postalCode": "10208",
        "latitude": -0.7383,
        "longitude": 37.0044
      }
    ]
  },
  {
    "county": "Kiambu",
    "code": 22,
    "towns": [
      {
        "name": "Gathiru-Ini",
        "postalCode": "00239",
        "latitude": -1.1702,
        "longitude": 36.8536
      },
      {
        "name": "Gathugu / Gathungu",
        "postalCode": "00240",
        "latitude": -1.4761,
        "longitude": 36.9614
      },
      {
        "name": "Gatukuyu",
        "postalCode": "01028",
        "latitude": -0.9841,
        "longitude": 36.9652
      },
      {
        "name": "Gatundu",
        "postalCode": "01030",
        "latitude": -1.05,
        "longitude": 36.9
      },
      {
        "name": "Gatura",
        "postalCode": "01013",
        "latitude": -0.9784,
        "longitude": 37.02
      },
      {
        "name": "Githunguri",
        "postalCode": "00216",
        "latitude": -1.3,
        "longitude": 36.9905
      },
      {
        "name": "Githurai",
        "postalCode": "00626",
        "latitude": -1.2638,
        "longitude": 36.7707
      },
      {
        "name": "Gituamba",
        "postalCode": "01003",
        "latitude": -0.9,
        "longitude": 36.85
      },
      {
        "name": "Ikinu",
        "postalCode": "00904",
        "latitude": -1.108,
        "longitude": 36.7916
      },
      {
        "name": "Ithanga",
        "postalCode": "01015",
        "latitude": -0.9784,
        "longitude": 37.02
      },
      {
        "name": "Kagwe",
        "postalCode": "00223",
        "latitude": -1.0038,
        "longitude": 36.7447
      },
      {
        "name": "Kalimoni",
        "postalCode": "01001",
        "latitude": -1.1169,
        "longitude": 37.0198
      },
      {
        "name": "Kamiti",
        "postalCode": "00607",
        "latitude": -1.2555,
        "longitude": 36.7951
      },
      {
        "name": "Kanjuku",
        "postalCode": "01004",
        "latitude": -0.95,
        "longitude": 36.8833
      },
      {
        "name": "Kanyoni",
        "postalCode": "01011",
        "latitude": -0.927,
        "longitude": 36.8614
      },
      {
        "name": "Karuri",
        "postalCode": "00219",
        "latitude": -1.1764,
        "longitude": 36.7564
      },
      {
        "name": "Kenyatta University",
        "postalCode": "00609",
        "latitude": -1.2555,
        "longitude": 36.7951
      },
      {
        "name": "Kerwa",
        "postalCode": "00906",
        "latitude": -1.1544,
        "longitude": 36.789
      },
      {
        "name": "Kiambu",
        "postalCode": "00900",
        "latitude": -1.1714,
        "longitude": 36.8356
      },
      {
        "name": "Kijabe",
        "postalCode": "00220",
        "latitude": -1.0563,
        "longitude": 36.6579
      },
      {
        "name": "Kikuyu",
        "postalCode": "00902",
        "latitude": -1.2463,
        "longitude": 36.6629
      },
      {
        "name": "Kinari",
        "postalCode": "00227",
        "latitude": -0.9042,
        "longitude": 36.6356
      },
      {
        "name": "Kirwara",
        "postalCode": "01018",
        "latitude": -0.9784,
        "longitude": 37.02
      },
      {
        "name": "Limuru",
        "postalCode": "00217",
        "latitude": -1.1136,
        "longitude": 36.6421
      },
      {
        "name": "Madaraka",
        "postalCode": "01002",
        "latitude": -0.989,
        "longitude": 36.9177
      },
      {
        "name": "Matathia",
        "postalCode": "00221",
        "latitude": -1.0563,
        "longitude": 36.6579
      },
      {
        "name": "Muguga",
        "postalCode": "00228",
        "latitude": -1.1889,
        "longitude": 36.6688
      },
      {
        "name": "Ndenderu",
        "postalCode": "00230",
        "latitude": -1.1938,
        "longitude": 36.7463
      },
      {
        "name": "Nderu",
        "postalCode": "00229",
        "latitude": -1.144,
        "longitude": 36.6013
      },
      {
        "name": "Ndithini",
        "postalCode": "01016",
        "latitude": -0.9784,
        "longitude": 37.02
      },
      {
        "name": "Ngecha",
        "postalCode": "00218",
        "latitude": -1.17,
        "longitude": 36.6689
      },
      {
        "name": "Ngewa",
        "postalCode": "00901",
        "latitude": -1.092,
        "longitude": 36.8659
      },
      {
        "name": "Ruiru",
        "postalCode": "00232",
        "latitude": -1.1467,
        "longitude": 36.9609
      },
      {
        "name": "Thika",
        "postalCode": "01000",
        "latitude": -0.989,
        "longitude": 36.9177
      },
      {
        "name": "Uplands",
        "postalCode": "00222",
        "latitude": -1.0404,
        "longitude": 36.6392
      },
      {
        "name": "Wamwangi",
        "postalCode": "01010",
        "latitude": -1.0039,
        "longitude": 36.9197
      },
      {
        "name": "Wangige",
        "postalCode": "00614",
        "latitude": -1.2608,
        "longitude": 36.8338
      }
    ]
  },
  {
    "county": "Turkana",
    "code": 23,
    "towns": [
      {
        "name": "Huduma Lodwar",
        "postalCode": "30505",
        "latitude": 3.4515,
        "longitude": 35.4289
      },
      {
        "name": "Kakuma",
        "postalCode": "30501",
        "latitude": 3.7136,
        "longitude": 34.8572
      },
      {
        "name": "Kalokol",
        "postalCode": "30502",
        "latitude": 3.5211,
        "longitude": 35.8329
      },
      {
        "name": "Kapedo",
        "postalCode": "30410",
        "latitude": 1.1745,
        "longitude": 36.039
      },
      {
        "name": "Lodwar",
        "postalCode": "30500",
        "latitude": 3.1199,
        "longitude": 35.5964
      },
      {
        "name": "Lokichoggio",
        "postalCode": "30503",
        "latitude": 3.4515,
        "longitude": 35.4289
      },
      {
        "name": "Lokitaung",
        "postalCode": "30504",
        "latitude": 3.4515,
        "longitude": 35.4289
      },
      {
        "name": "Lokori",
        "postalCode": "30506",
        "latitude": 3.4515,
        "longitude": 35.4289
      }
    ]
  },
  {
    "county": "West Pokot",
    "code": 24,
    "towns": [
      {
        "name": "Chepareria",
        "postalCode": "30605",
        "latitude": 1.3058,
        "longitude": 35.2036
      },
      {
        "name": "Kacheliba",
        "postalCode": "30601",
        "latitude": 1.4805,
        "longitude": 35.0121
      },
      {
        "name": "Kainuk",
        "postalCode": "30604",
        "latitude": 1.7744,
        "longitude": 35.5064
      },
      {
        "name": "Kapenguria",
        "postalCode": "30600",
        "latitude": 1.2389,
        "longitude": 35.1119
      },
      {
        "name": "Ortum",
        "postalCode": "30602",
        "latitude": 1.4373,
        "longitude": 35.3563
      },
      {
        "name": "Wei-Wei",
        "postalCode": "30603",
        "latitude": 1.4474,
        "longitude": 35.2381
      }
    ]
  },
  {
    "county": "Samburu",
    "code": 25,
    "towns": [
      {
        "name": "Baragoi",
        "postalCode": "20601",
        "latitude": 1.784,
        "longitude": 36.786
      },
      {
        "name": "Maralal",
        "postalCode": "20600",
        "latitude": 1.0967,
        "longitude": 36.6981
      },
      {
        "name": "South Horr",
        "postalCode": "20604",
        "latitude": 2.0977,
        "longitude": 36.9185
      },
      {
        "name": "Wamba",
        "postalCode": "20603",
        "latitude": 0.9802,
        "longitude": 37.3235
      }
    ]
  },
  {
    "county": "Trans-Nzoia",
    "code": 26,
    "towns": [
      {
        "name": "Asembo Bay",
        "postalCode": "40619",
        "latitude": -0.0078,
        "longitude": 34.3258
      },
      {
        "name": "Chemiron",
        "postalCode": "30206",
        "latitude": 0.9339,
        "longitude": 35.0194
      },
      {
        "name": "Endebess",
        "postalCode": "30201",
        "latitude": 1.0796,
        "longitude": 34.8565
      },
      {
        "name": "Kapsara",
        "postalCode": "30208",
        "latitude": 0.9339,
        "longitude": 35.0194
      },
      {
        "name": "Kesogon",
        "postalCode": "30215",
        "latitude": 0.9437,
        "longitude": 34.8458
      },
      {
        "name": "Kiminini",
        "postalCode": "30209",
        "latitude": 0.8581,
        "longitude": 34.975
      },
      {
        "name": "Kipsaina",
        "postalCode": "30203",
        "latitude": 0.9339,
        "longitude": 35.0194
      },
      {
        "name": "Kitale",
        "postalCode": "30200",
        "latitude": 1.0157,
        "longitude": 35.0062
      },
      {
        "name": "Kwanza",
        "postalCode": "30210",
        "latitude": 1.1684,
        "longitude": 34.9926
      },
      {
        "name": "Saboti",
        "postalCode": "30211",
        "latitude": 0.941,
        "longitude": 34.8442
      },
      {
        "name": "Sirende",
        "postalCode": "30213",
        "latitude": 0.7217,
        "longitude": 34.7005
      },
      {
        "name": "Suwerwa",
        "postalCode": "30212",
        "latitude": 0.9437,
        "longitude": 34.8458
      }
    ]
  },
  {
    "county": "Uasin Gishu",
    "code": 27,
    "towns": [
      {
        "name": "Ainabkoi",
        "postalCode": "30101",
        "latitude": 0.4637,
        "longitude": 35.3318
      },
      {
        "name": "Barwesa",
        "postalCode": "30412",
        "latitude": 0.7167,
        "longitude": 35.7333
      },
      {
        "name": "Burnt Forest",
        "postalCode": "30102",
        "latitude": 0.2168,
        "longitude": 35.4325
      },
      {
        "name": "Chebororwa",
        "postalCode": "30125",
        "latitude": 0.9446,
        "longitude": 35.3925
      },
      {
        "name": "Chepkoilel",
        "postalCode": "30133",
        "latitude": 0.5207,
        "longitude": 35.3621
      },
      {
        "name": "Chepterwai",
        "postalCode": "30121",
        "latitude": 0.5241,
        "longitude": 34.9263
      },
      {
        "name": "Eldoret",
        "postalCode": "30100",
        "latitude": 0.5204,
        "longitude": 35.2699
      },
      {
        "name": "Eldoret Airport",
        "postalCode": "30124",
        "latitude": 0.7343,
        "longitude": 35.1594
      },
      {
        "name": "Huruma",
        "postalCode": "30109",
        "latitude": 0.4637,
        "longitude": 35.3318
      },
      {
        "name": "Kamwosor",
        "postalCode": "30113",
        "latitude": 0.199,
        "longitude": 35.5692
      },
      {
        "name": "Kapngetuny",
        "postalCode": "30111",
        "latitude": 0.3691,
        "longitude": 35.435
      },
      {
        "name": "Kaptagat",
        "postalCode": "30114",
        "latitude": 0.4298,
        "longitude": 35.4808
      },
      {
        "name": "Kapteren",
        "postalCode": "30711",
        "latitude": 0.5626,
        "longitude": 35.4792
      },
      {
        "name": "Kihuga Square",
        "postalCode": "30110",
        "latitude": 0.3691,
        "longitude": 35.435
      },
      {
        "name": "Kimoning",
        "postalCode": "30120",
        "latitude": 0.7343,
        "longitude": 35.1594
      },
      {
        "name": "Kipkabus",
        "postalCode": "30103",
        "latitude": 0.2987,
        "longitude": 35.4998
      },
      {
        "name": "Kiplegetet",
        "postalCode": "30117",
        "latitude": 0.3691,
        "longitude": 35.435
      },
      {
        "name": "Kiptabach",
        "postalCode": "30118",
        "latitude": 0.3691,
        "longitude": 35.435
      },
      {
        "name": "Langas",
        "postalCode": "30112",
        "latitude": 0.4786,
        "longitude": 35.255
      },
      {
        "name": "Matunda",
        "postalCode": "30205",
        "latitude": 0.8444,
        "longitude": 35.1372
      },
      {
        "name": "Moi University",
        "postalCode": "30107",
        "latitude": 0.4637,
        "longitude": 35.3318
      },
      {
        "name": "Moi’S Bridge",
        "postalCode": "30202",
        "latitude": 0.8718,
        "longitude": 35.1221
      },
      {
        "name": "Moiben",
        "postalCode": "30104",
        "latitude": 0.8174,
        "longitude": 35.3845
      },
      {
        "name": "Ndalat",
        "postalCode": "30123",
        "latitude": 0.7343,
        "longitude": 35.1594
      },
      {
        "name": "Nyaru",
        "postalCode": "30131",
        "latitude": 0.327,
        "longitude": 35.5768
      },
      {
        "name": "Plateau",
        "postalCode": "30116",
        "latitude": 0.3691,
        "longitude": 35.435
      },
      {
        "name": "Sikinwa",
        "postalCode": "30217",
        "latitude": 0.9437,
        "longitude": 34.8458
      },
      {
        "name": "Soy",
        "postalCode": "30105",
        "latitude": 0.6732,
        "longitude": 35.1577
      },
      {
        "name": "Timboroa",
        "postalCode": "30108",
        "latitude": 0.0855,
        "longitude": 35.5302
      },
      {
        "name": "Turbo",
        "postalCode": "30106",
        "latitude": 0.6337,
        "longitude": 35.0481
      },
      {
        "name": "Waunifor",
        "postalCode": "30135",
        "latitude": 0.3241,
        "longitude": 35.4661
      },
      {
        "name": "Zion Mall",
        "postalCode": "30134",
        "latitude": 0.3906,
        "longitude": 35.4683
      },
      {
        "name": "Ziwa",
        "postalCode": "30214",
        "latitude": 0.9437,
        "longitude": 34.8458
      }
    ]
  },
  {
    "county": "Elgeyo-Marakwet",
    "code": 28,
    "towns": [
      {
        "name": "Kapsumai",
        "postalCode": "30705",
        "latitude": 0.8943,
        "longitude": 35.5745
      },
      {
        "name": "Kipsaiya",
        "postalCode": "30705",
        "latitude": 0.8943,
        "longitude": 35.5745
      },
      {
        "name": "Kobuswa",
        "postalCode": "30705",
        "latitude": 0.8943,
        "longitude": 35.5745
      },
      {
        "name": "Sangurur",
        "postalCode": "30705",
        "latitude": 0.8943,
        "longitude": 35.5745
      },
      {
        "name": "Sisiya",
        "postalCode": "30705",
        "latitude": 0.8943,
        "longitude": 35.5745
      }
    ]
  },
  {
    "county": "Nandi",
    "code": 29,
    "towns": [
      {
        "name": "Baraton",
        "postalCode": "30306",
        "latitude": 0.2552,
        "longitude": 35.0827
      },
      {
        "name": "Chemase",
        "postalCode": "40143",
        "latitude": -0.0481,
        "longitude": 35.0587
      },
      {
        "name": "Chepsonoi",
        "postalCode": "30309",
        "latitude": 0.1896,
        "longitude": 34.9501
      },
      {
        "name": "Kabiyet",
        "postalCode": "30303",
        "latitude": 0.4045,
        "longitude": 35.086
      },
      {
        "name": "Kapcheno",
        "postalCode": "30304",
        "latitude": 0.2185,
        "longitude": 35.1075
      },
      {
        "name": "Kapchorwa",
        "postalCode": "30311",
        "latitude": 0.1979,
        "longitude": 35.276
      },
      {
        "name": "Kapsabet",
        "postalCode": "30300",
        "latitude": 0.2039,
        "longitude": 35.105
      },
      {
        "name": "Kapsumbeiwa",
        "postalCode": "30313",
        "latitude": 0.1979,
        "longitude": 35.276
      },
      {
        "name": "Kesses",
        "postalCode": "30132",
        "latitude": 0.3906,
        "longitude": 35.4683
      },
      {
        "name": "Kilibwoni",
        "postalCode": "30315",
        "latitude": 0.2095,
        "longitude": 35.2322
      },
      {
        "name": "Kobujoi",
        "postalCode": "30305",
        "latitude": 0.0565,
        "longitude": 34.9761
      },
      {
        "name": "Koilot",
        "postalCode": "30314",
        "latitude": 0.1862,
        "longitude": 35.3199
      },
      {
        "name": "Lessos",
        "postalCode": "30302",
        "latitude": 0.2141,
        "longitude": 35.3
      },
      {
        "name": "Mosoriot",
        "postalCode": "30307",
        "latitude": 0.3206,
        "longitude": 35.176
      },
      {
        "name": "Nandi Hills",
        "postalCode": "30301",
        "latitude": 0.1037,
        "longitude": 35.1843
      }
    ]
  },
  {
    "county": "Baringo",
    "code": 30,
    "towns": [
      {
        "name": "Bartolimo",
        "postalCode": "30408",
        "latitude": 0.6833,
        "longitude": 35.819
      },
      {
        "name": "Eldama Ravine",
        "postalCode": "20103",
        "latitude": 0.052,
        "longitude": 35.7273
      },
      {
        "name": "Huduma Kabarnet",
        "postalCode": "30413",
        "latitude": 0.9456,
        "longitude": 35.8862
      },
      {
        "name": "Kabarnet",
        "postalCode": "30400",
        "latitude": 0.4919,
        "longitude": 35.743
      },
      {
        "name": "Kabartonjo",
        "postalCode": "30401",
        "latitude": 0.6303,
        "longitude": 35.7958
      },
      {
        "name": "Kampi-Ya-Samaki",
        "postalCode": "30406",
        "latitude": 0.6244,
        "longitude": 36.0284
      },
      {
        "name": "Kapkenda",
        "postalCode": "30119",
        "latitude": 0.3691,
        "longitude": 35.435
      },
      {
        "name": "Kipsaraman",
        "postalCode": "30411",
        "latitude": 0.9456,
        "longitude": 35.8862
      },
      {
        "name": "Kiptagich",
        "postalCode": "30402",
        "latitude": 0.3833,
        "longitude": 35.8
      },
      {
        "name": "Kisanana",
        "postalCode": "20144",
        "latitude": 0.0123,
        "longitude": 36.0959
      },
      {
        "name": "Kisarama",
        "postalCode": "30411",
        "latitude": 0.9456,
        "longitude": 35.8862
      },
      {
        "name": "Maji Mazuri",
        "postalCode": "20145",
        "latitude": -0.0197,
        "longitude": 35.6914
      },
      {
        "name": "Marigat",
        "postalCode": "30403",
        "latitude": 0.4712,
        "longitude": 35.9864
      },
      {
        "name": "Mogotio",
        "postalCode": "20105",
        "latitude": -0.0224,
        "longitude": 35.9612
      },
      {
        "name": "Nginyang",
        "postalCode": "30404",
        "latitude": 0.9483,
        "longitude": 36.0155
      },
      {
        "name": "Seretunin",
        "postalCode": "30407",
        "latitude": 0.5535,
        "longitude": 35.7882
      },
      {
        "name": "Tenges",
        "postalCode": "30405",
        "latitude": 0.3108,
        "longitude": 35.8014
      },
      {
        "name": "Torongo",
        "postalCode": "20153",
        "latitude": 0.1249,
        "longitude": 35.5987
      }
    ]
  },
  {
    "county": "Laikipia",
    "code": 31,
    "towns": [
      {
        "name": "Doldol",
        "postalCode": "10401",
        "latitude": 0.0062,
        "longitude": 37.074
      },
      {
        "name": "Huduma Nanyuki",
        "postalCode": "10407",
        "latitude": 0.0062,
        "longitude": 37.074
      },
      {
        "name": "Karandi",
        "postalCode": "20328",
        "latitude": 0.1206,
        "longitude": 36.4781
      },
      {
        "name": "Kinamba",
        "postalCode": "20320",
        "latitude": 0.1206,
        "longitude": 36.4781
      },
      {
        "name": "Laikipia Campus",
        "postalCode": "20330",
        "latitude": -0.1465,
        "longitude": 36.461
      },
      {
        "name": "Mairo Inya",
        "postalCode": "20314",
        "latitude": -0.3146,
        "longitude": 36.4915
      },
      {
        "name": "Marmanet",
        "postalCode": "20322",
        "latitude": 0.1667,
        "longitude": 36.3167
      },
      {
        "name": "Mochogoini",
        "postalCode": "20312",
        "latitude": -0.3146,
        "longitude": 36.4915
      },
      {
        "name": "Muhotetu",
        "postalCode": "20323",
        "latitude": 0.1206,
        "longitude": 36.4781
      },
      {
        "name": "Nanyuki",
        "postalCode": "10400",
        "latitude": 0.0062,
        "longitude": 37.074
      },
      {
        "name": "Naro Moru",
        "postalCode": "10105",
        "latitude": -0.4334,
        "longitude": 36.9641
      },
      {
        "name": "Ngelesha",
        "postalCode": "20324",
        "latitude": 0.1206,
        "longitude": 36.4781
      },
      {
        "name": "Nyahururu",
        "postalCode": "20300",
        "latitude": 0.0381,
        "longitude": 36.3634
      },
      {
        "name": "Rumuruti",
        "postalCode": "20321",
        "latitude": 0.2725,
        "longitude": 36.5381
      },
      {
        "name": "Sipili",
        "postalCode": "20326",
        "latitude": 0.1206,
        "longitude": 36.4781
      },
      {
        "name": "Timau",
        "postalCode": "10406",
        "latitude": 0.0062,
        "longitude": 37.074
      },
      {
        "name": "Wiyumiririe",
        "postalCode": "20329",
        "latitude": -0.0773,
        "longitude": 36.5796
      }
    ]
  },
  {
    "county": "Nakuru",
    "code": 32,
    "towns": [
      {
        "name": "Bahati",
        "postalCode": "20113",
        "latitude": -0.1541,
        "longitude": 36.1463
      },
      {
        "name": "Bondeni",
        "postalCode": "20101",
        "latitude": -0.1683,
        "longitude": 35.9149
      },
      {
        "name": "Dundori",
        "postalCode": "20118",
        "latitude": -0.2519,
        "longitude": 36.2364
      },
      {
        "name": "Egerton",
        "postalCode": "20115",
        "latitude": -0.3712,
        "longitude": 35.9331
      },
      {
        "name": "Elburgon",
        "postalCode": "20102",
        "latitude": -0.3004,
        "longitude": 35.8093
      },
      {
        "name": "Elementaita",
        "postalCode": "20119",
        "latitude": -0.3729,
        "longitude": 36.1729
      },
      {
        "name": "Ewaso Kedong",
        "postalCode": "00242",
        "latitude": -1.4761,
        "longitude": 36.9614
      },
      {
        "name": "Gilgil",
        "postalCode": "20116",
        "latitude": -0.504,
        "longitude": 36.3184
      },
      {
        "name": "Kabarak",
        "postalCode": "20157",
        "latitude": -0.254,
        "longitude": 35.6027
      },
      {
        "name": "Kabatini",
        "postalCode": "20120",
        "latitude": -0.2163,
        "longitude": 36.1631
      },
      {
        "name": "Kabazi",
        "postalCode": "20114",
        "latitude": -0.078,
        "longitude": 36.1704
      },
      {
        "name": "Kamara",
        "postalCode": "20134",
        "latitude": -0.4477,
        "longitude": 35.633
      },
      {
        "name": "Kampi Ya Moto",
        "postalCode": "20121",
        "latitude": -0.1243,
        "longitude": 35.9396
      },
      {
        "name": "Kamwaura",
        "postalCode": "20132",
        "latitude": -0.4278,
        "longitude": 35.5842
      },
      {
        "name": "Keringet",
        "postalCode": "20131",
        "latitude": -0.4676,
        "longitude": 35.6819
      },
      {
        "name": "Kiptangwanyi",
        "postalCode": "20133",
        "latitude": -0.4477,
        "longitude": 35.633
      },
      {
        "name": "Kirengeti",
        "postalCode": "20131",
        "latitude": -0.4676,
        "longitude": 35.6819
      },
      {
        "name": "Kirisoi",
        "postalCode": "20135",
        "latitude": -0.4477,
        "longitude": 35.633
      },
      {
        "name": "Kirobon",
        "postalCode": "20130",
        "latitude": -0.4477,
        "longitude": 35.633
      },
      {
        "name": "Koige",
        "postalCode": "20136",
        "latitude": -0.4477,
        "longitude": 35.633
      },
      {
        "name": "Kuresoi",
        "postalCode": "20154",
        "latitude": -0.3009,
        "longitude": 35.5217
      },
      {
        "name": "Lanet",
        "postalCode": "20112",
        "latitude": -0.3034,
        "longitude": 36.1372
      },
      {
        "name": "Longonot",
        "postalCode": "20146",
        "latitude": -0.884,
        "longitude": 36.499
      },
      {
        "name": "Maai Mahiu",
        "postalCode": "20147",
        "latitude": -0.9885,
        "longitude": 36.5854
      },
      {
        "name": "Maiella",
        "postalCode": "20148",
        "latitude": -0.4644,
        "longitude": 36.183
      },
      {
        "name": "Makumbi",
        "postalCode": "20149",
        "latitude": -0.4644,
        "longitude": 36.183
      },
      {
        "name": "Mau Narok",
        "postalCode": "20111",
        "latitude": -0.6066,
        "longitude": 36.0084
      },
      {
        "name": "Mau Summit",
        "postalCode": "20122",
        "latitude": -0.1695,
        "longitude": 35.9972
      },
      {
        "name": "Menengai",
        "postalCode": "20104",
        "latitude": -0.1683,
        "longitude": 35.9149
      },
      {
        "name": "Milton Siding",
        "postalCode": "20123",
        "latitude": -0.1695,
        "longitude": 35.9972
      },
      {
        "name": "Mirangine",
        "postalCode": "20124",
        "latitude": -0.1695,
        "longitude": 35.9972
      },
      {
        "name": "Molo",
        "postalCode": "20106",
        "latitude": -0.2485,
        "longitude": 35.7319
      },
      {
        "name": "Naishi",
        "postalCode": "20142",
        "latitude": -0.442,
        "longitude": 36.0434
      },
      {
        "name": "Naivasha",
        "postalCode": "20117",
        "latitude": -0.7138,
        "longitude": 36.4326
      },
      {
        "name": "Nakuru",
        "postalCode": "20100",
        "latitude": -0.3072,
        "longitude": 36.0722
      },
      {
        "name": "Ngorika",
        "postalCode": "20126",
        "latitude": -0.1695,
        "longitude": 35.9972
      },
      {
        "name": "Njoro",
        "postalCode": "20107",
        "latitude": -0.3302,
        "longitude": 35.9444
      },
      {
        "name": "Nzoia",
        "postalCode": "50237",
        "latitude": 0.7183,
        "longitude": 34.7465
      },
      {
        "name": "Olenguruone",
        "postalCode": "20152",
        "latitude": -0.5861,
        "longitude": 35.6877
      },
      {
        "name": "Ronda",
        "postalCode": "20127",
        "latitude": -0.1695,
        "longitude": 35.9972
      },
      {
        "name": "Rongai",
        "postalCode": "20108",
        "latitude": -0.1734,
        "longitude": 35.8631
      },
      {
        "name": "Shabaab",
        "postalCode": "20150",
        "latitude": -0.254,
        "longitude": 35.6027
      },
      {
        "name": "Solai",
        "postalCode": "20128",
        "latitude": -0.055,
        "longitude": 36.1275
      },
      {
        "name": "Subukia",
        "postalCode": "20109",
        "latitude": -0.0164,
        "longitude": 36.2093
      },
      {
        "name": "Tabani",
        "postalCode": "50238",
        "latitude": 0.7183,
        "longitude": 34.7465
      },
      {
        "name": "Timber Mills",
        "postalCode": "20110",
        "latitude": -0.3729,
        "longitude": 36.1729
      },
      {
        "name": "Turi",
        "postalCode": "20129",
        "latitude": -0.2824,
        "longitude": 35.7586
      },
      {
        "name": "Victoria",
        "postalCode": "40142",
        "latitude": 0.0011,
        "longitude": 34.5273
      }
    ]
  },
  {
    "county": "Narok",
    "code": 33,
    "towns": [
      {
        "name": "Enosaen",
        "postalCode": "40703",
        "latitude": -1.0082,
        "longitude": 34.8781
      },
      {
        "name": "Keekorok",
        "postalCode": "20501",
        "latitude": -1.5872,
        "longitude": 35.2352
      },
      {
        "name": "Kilgoris",
        "postalCode": "40700",
        "latitude": -1.0082,
        "longitude": 34.8781
      },
      {
        "name": "Kiunduani",
        "postalCode": "90148",
        "latitude": -1.8179,
        "longitude": 37.5371
      },
      {
        "name": "Kivaani",
        "postalCode": "90116",
        "latitude": -1.2997,
        "longitude": 37.4393
      },
      {
        "name": "Lolgorian",
        "postalCode": "40701",
        "latitude": -1.0082,
        "longitude": 34.8781
      },
      {
        "name": "Nairage Enkare",
        "postalCode": "20504",
        "latitude": -1.334,
        "longitude": 35.5532
      },
      {
        "name": "Narok",
        "postalCode": "20500",
        "latitude": -1.0808,
        "longitude": 35.8711
      },
      {
        "name": "Njipiship",
        "postalCode": "40702",
        "latitude": -1.0082,
        "longitude": 34.8781
      },
      {
        "name": "Olkurto",
        "postalCode": "20502",
        "latitude": -1.334,
        "longitude": 35.5532
      },
      {
        "name": "Ololulunga",
        "postalCode": "20503",
        "latitude": -1.334,
        "longitude": 35.5532
      },
      {
        "name": "Sogoo",
        "postalCode": "20420",
        "latitude": -0.8265,
        "longitude": 35.2766
      }
    ]
  },
  {
    "county": "Kajiado",
    "code": 34,
    "towns": [
      {
        "name": "Bissel",
        "postalCode": "01101",
        "latitude": -2.098,
        "longitude": 36.7941
      },
      {
        "name": "Ilasit",
        "postalCode": "00214",
        "latitude": -1.19,
        "longitude": 36.7645
      },
      {
        "name": "Kajiado",
        "postalCode": "01100",
        "latitude": -1.8524,
        "longitude": 36.7768
      },
      {
        "name": "Kajiado West",
        "postalCode": "01105",
        "latitude": -2.0182,
        "longitude": 36.9001
      },
      {
        "name": "Kimana",
        "postalCode": "00215",
        "latitude": -1.19,
        "longitude": 36.7645
      },
      {
        "name": "Kiserian",
        "postalCode": "00206",
        "latitude": -1.4275,
        "longitude": 36.6865
      },
      {
        "name": "Kitengela",
        "postalCode": "00241",
        "latitude": -1.4761,
        "longitude": 36.9614
      },
      {
        "name": "Loitokitok",
        "postalCode": "00209",
        "latitude": -1.595,
        "longitude": 36.6506
      },
      {
        "name": "Magadi",
        "postalCode": "00205",
        "latitude": -1.9012,
        "longitude": 36.287
      },
      {
        "name": "Mashuru",
        "postalCode": "01103",
        "latitude": -2.1043,
        "longitude": 37.1294
      },
      {
        "name": "Namanga",
        "postalCode": "00207",
        "latitude": -1.595,
        "longitude": 36.6506
      },
      {
        "name": "Ngong Hills",
        "postalCode": "00208",
        "latitude": -1.595,
        "longitude": 36.6506
      },
      {
        "name": "Oltepesi",
        "postalCode": "00213",
        "latitude": -1.19,
        "longitude": 36.7645
      },
      {
        "name": "Ongata Rongai",
        "postalCode": "00511",
        "latitude": -1.3953,
        "longitude": 36.764
      },
      {
        "name": "Thigio",
        "postalCode": "00210",
        "latitude": -1.19,
        "longitude": 36.7645
      }
    ]
  },
  {
    "county": "Kericho",
    "code": 35,
    "towns": [
      {
        "name": "Cheborge",
        "postalCode": "20215",
        "latitude": -0.55,
        "longitude": 35.15
      },
      {
        "name": "Chemamul",
        "postalCode": "20222",
        "latitude": -0.5167,
        "longitude": 35.25
      },
      {
        "name": "Chepkemel",
        "postalCode": "20216",
        "latitude": -0.4833,
        "longitude": 35.2167
      },
      {
        "name": "Chesinendet",
        "postalCode": "20217",
        "latitude": -0.4776,
        "longitude": 35.1564
      },
      {
        "name": "Fort Ternan",
        "postalCode": "20209",
        "latitude": -0.2,
        "longitude": 35.35
      },
      {
        "name": "Huduma Center Kericho",
        "postalCode": "20226",
        "latitude": -0.3695,
        "longitude": 35.2855
      },
      {
        "name": "Kabianga",
        "postalCode": "20201",
        "latitude": -0.45,
        "longitude": 35.1333
      },
      {
        "name": "Kamaget",
        "postalCode": "20218",
        "latitude": -0.4776,
        "longitude": 35.1564
      },
      {
        "name": "Kapkatet",
        "postalCode": "20214",
        "latitude": -0.6167,
        "longitude": 35.2
      },
      {
        "name": "Kapkelek",
        "postalCode": "20219",
        "latitude": -0.4776,
        "longitude": 35.1564
      },
      {
        "name": "Kapkugerwet",
        "postalCode": "20206",
        "latitude": -0.35,
        "longitude": 35.25
      },
      {
        "name": "Kapsoit",
        "postalCode": "20211",
        "latitude": -0.3667,
        "longitude": 35.2
      },
      {
        "name": "Kapsuser",
        "postalCode": "20207",
        "latitude": -0.3833,
        "longitude": 35.2167
      },
      {
        "name": "Kedowa",
        "postalCode": "20220",
        "latitude": -0.2207,
        "longitude": 35.5567
      },
      {
        "name": "Kericho Town",
        "postalCode": "20200",
        "latitude": -0.3689,
        "longitude": 35.2863
      },
      {
        "name": "Kimulot",
        "postalCode": "20225",
        "latitude": -0.6333,
        "longitude": 35.3
      },
      {
        "name": "Kipkelion",
        "postalCode": "20202",
        "latitude": -0.2,
        "longitude": 35.4667
      },
      {
        "name": "Kiptere",
        "postalCode": "20213",
        "latitude": -0.4167,
        "longitude": 35.1
      },
      {
        "name": "Kiptugumo",
        "postalCode": "20208",
        "latitude": -0.4,
        "longitude": 35.15
      },
      {
        "name": "Litein",
        "postalCode": "20210",
        "latitude": -0.5833,
        "longitude": 35.1833
      },
      {
        "name": "Londiani",
        "postalCode": "20203",
        "latitude": -0.1667,
        "longitude": 35.6
      },
      {
        "name": "Mogogosiek",
        "postalCode": "20403",
        "latitude": -0.8182,
        "longitude": 35.2981
      },
      {
        "name": "Roret",
        "postalCode": "20204",
        "latitude": -0.5333,
        "longitude": 35.0833
      },
      {
        "name": "Sigowet",
        "postalCode": "20212",
        "latitude": -0.4667,
        "longitude": 35.0667
      },
      {
        "name": "Sorget",
        "postalCode": "20223",
        "latitude": -0.2167,
        "longitude": 35.55
      },
      {
        "name": "Sosiot",
        "postalCode": "20205",
        "latitude": -0.4167,
        "longitude": 35.1833
      }
    ]
  },
  {
    "county": "Bomet",
    "code": 36,
    "towns": [
      {
        "name": "Amalo (Formerly Oloomirani)",
        "postalCode": "20424",
        "latitude": -0.8265,
        "longitude": 35.2766
      },
      {
        "name": "Boito",
        "postalCode": "20409",
        "latitude": -0.5957,
        "longitude": 35.2375
      },
      {
        "name": "Bomet",
        "postalCode": "20400",
        "latitude": -0.7813,
        "longitude": 35.3416
      },
      {
        "name": "Chebunyo",
        "postalCode": "20401",
        "latitude": -0.9666,
        "longitude": 35.1909
      },
      {
        "name": "Chemaner",
        "postalCode": "20407",
        "latitude": -0.8026,
        "longitude": 35.4851
      },
      {
        "name": "Cheptalal",
        "postalCode": "20410",
        "latitude": -0.6168,
        "longitude": 35.3753
      },
      {
        "name": "Gorgor",
        "postalCode": "20411",
        "latitude": -0.8991,
        "longitude": 35.083
      },
      {
        "name": "Kabason",
        "postalCode": "20412",
        "latitude": -0.719,
        "longitude": 35.2911
      },
      {
        "name": "Kapcherany",
        "postalCode": "20413",
        "latitude": -0.719,
        "longitude": 35.2911
      },
      {
        "name": "Kapkesosio",
        "postalCode": "20414",
        "latitude": -0.719,
        "longitude": 35.2911
      },
      {
        "name": "Kapkoros",
        "postalCode": "20415",
        "latitude": -0.662,
        "longitude": 35.3121
      },
      {
        "name": "Kaptebengwet",
        "postalCode": "20221",
        "latitude": -0.5768,
        "longitude": 35.3124
      },
      {
        "name": "Kiplelji",
        "postalCode": "20416",
        "latitude": -0.7386,
        "longitude": 35.2512
      },
      {
        "name": "Koiwa",
        "postalCode": "20417",
        "latitude": -0.6132,
        "longitude": 35.3229
      },
      {
        "name": "Longisa",
        "postalCode": "20402",
        "latitude": -0.8593,
        "longitude": 35.3933
      },
      {
        "name": "Makimeny",
        "postalCode": "20418",
        "latitude": -0.719,
        "longitude": 35.2911
      },
      {
        "name": "Merigi",
        "postalCode": "20419",
        "latitude": -0.7841,
        "longitude": 35.4023
      },
      {
        "name": "Ndanai",
        "postalCode": "20404",
        "latitude": -0.8395,
        "longitude": 35.0954
      },
      {
        "name": "Ndaraweta",
        "postalCode": "20426",
        "latitude": -0.8265,
        "longitude": 35.2766
      },
      {
        "name": "Olbutyo",
        "postalCode": "20421",
        "latitude": -0.8539,
        "longitude": 35.2725
      },
      {
        "name": "Sigor",
        "postalCode": "20405",
        "latitude": -0.9191,
        "longitude": 35.2993
      },
      {
        "name": "Silibwet",
        "postalCode": "20422",
        "latitude": -0.7303,
        "longitude": 35.3461
      },
      {
        "name": "Siongiroi",
        "postalCode": "20423",
        "latitude": -0.8953,
        "longitude": 35.2113
      },
      {
        "name": "Sotik",
        "postalCode": "20406",
        "latitude": -0.7813,
        "longitude": 35.3416
      }
    ]
  },
  {
    "county": "Kakamega",
    "code": 37,
    "towns": [
      {
        "name": "Banja",
        "postalCode": "50316",
        "latitude": 0.0571,
        "longitude": 34.7154
      },
      {
        "name": "Booker",
        "postalCode": "50137",
        "latitude": 0.3562,
        "longitude": 34.6952
      },
      {
        "name": "Bukura",
        "postalCode": "50105",
        "latitude": 0.2212,
        "longitude": 34.6227
      },
      {
        "name": "Bulimbo",
        "postalCode": "50109",
        "latitude": 0.4367,
        "longitude": 34.5137
      },
      {
        "name": "Butere",
        "postalCode": "50101",
        "latitude": 0.2069,
        "longitude": 34.4901
      },
      {
        "name": "Dudi",
        "postalCode": "40621",
        "latitude": 0.1148,
        "longitude": 34.4874
      },
      {
        "name": "Ileho",
        "postalCode": "50111",
        "latitude": 0.2509,
        "longitude": 34.9426
      },
      {
        "name": "Imanga",
        "postalCode": "50112",
        "latitude": 0.3025,
        "longitude": 34.7234
      },
      {
        "name": "Isulu",
        "postalCode": "50114",
        "latitude": 0.197,
        "longitude": 34.6968
      },
      {
        "name": "Jebrok",
        "postalCode": "50319",
        "latitude": 0.0571,
        "longitude": 34.7154
      },
      {
        "name": "Kakamega",
        "postalCode": "50100",
        "latitude": 0.2842,
        "longitude": 34.7523
      },
      {
        "name": "Kakunga",
        "postalCode": "50115",
        "latitude": 0.3025,
        "longitude": 34.7234
      },
      {
        "name": "Kambiri",
        "postalCode": "50116",
        "latitude": 0.373,
        "longitude": 34.9107
      },
      {
        "name": "Khayega",
        "postalCode": "50104",
        "latitude": 0.2089,
        "longitude": 34.7708
      },
      {
        "name": "Khwisero",
        "postalCode": "50135",
        "latitude": 0.1712,
        "longitude": 34.5947
      },
      {
        "name": "Kipkarren River",
        "postalCode": "50241",
        "latitude": 0.6074,
        "longitude": 34.9651
      },
      {
        "name": "Koyonzo",
        "postalCode": "50117",
        "latitude": 0.4216,
        "longitude": 34.4246
      },
      {
        "name": "Luandeti",
        "postalCode": "50240",
        "latitude": 0.6065,
        "longitude": 34.8473
      },
      {
        "name": "Lubao",
        "postalCode": "50118",
        "latitude": 0.3344,
        "longitude": 34.8131
      },
      {
        "name": "Lugari",
        "postalCode": "50108",
        "latitude": 0.65,
        "longitude": 34.85
      },
      {
        "name": "Lukume",
        "postalCode": "50132",
        "latitude": 0.3899,
        "longitude": 34.7568
      },
      {
        "name": "Lumakanda",
        "postalCode": "50242",
        "latitude": 0.6152,
        "longitude": 34.7134
      },
      {
        "name": "Lunza",
        "postalCode": "50119",
        "latitude": 0.238,
        "longitude": 34.5525
      },
      {
        "name": "Lusiola",
        "postalCode": "50320",
        "latitude": 0.0821,
        "longitude": 34.7362
      },
      {
        "name": "Lutasa",
        "postalCode": "50121",
        "latitude": 0.3598,
        "longitude": 34.6241
      },
      {
        "name": "Magada",
        "postalCode": "50321",
        "latitude": 0.0821,
        "longitude": 34.7362
      },
      {
        "name": "Mago",
        "postalCode": "50325",
        "latitude": 0.0821,
        "longitude": 34.7362
      },
      {
        "name": "Mahanga",
        "postalCode": "50322",
        "latitude": 0.0821,
        "longitude": 34.7362
      },
      {
        "name": "Makunga",
        "postalCode": "50133",
        "latitude": 0.3013,
        "longitude": 34.6235
      },
      {
        "name": "Malaha",
        "postalCode": "50122",
        "latitude": 0.362,
        "longitude": 34.6231
      },
      {
        "name": "Malava",
        "postalCode": "50103",
        "latitude": 0.4471,
        "longitude": 34.8539
      },
      {
        "name": "Malinya",
        "postalCode": "50123",
        "latitude": 0.3598,
        "longitude": 34.6241
      },
      {
        "name": "Manyulia",
        "postalCode": "50126",
        "latitude": 0.3598,
        "longitude": 34.6241
      },
      {
        "name": "Masana",
        "postalCode": "50324",
        "latitude": 0.0821,
        "longitude": 34.7362
      },
      {
        "name": "Matete",
        "postalCode": "50136",
        "latitude": 0.5626,
        "longitude": 34.8057
      },
      {
        "name": "Mautuma",
        "postalCode": "50124",
        "latitude": 0.3598,
        "longitude": 34.6241
      },
      {
        "name": "Milimani",
        "postalCode": "50138",
        "latitude": 0.3562,
        "longitude": 34.6952
      },
      {
        "name": "Mumias",
        "postalCode": "50102",
        "latitude": 0.3347,
        "longitude": 34.488
      },
      {
        "name": "Musanda",
        "postalCode": "50125",
        "latitude": 0.2194,
        "longitude": 34.4439
      },
      {
        "name": "Nambacha",
        "postalCode": "50127",
        "latitude": 0.395,
        "longitude": 34.667
      },
      {
        "name": "Nangili",
        "postalCode": "50239",
        "latitude": 0.7183,
        "longitude": 34.7465
      },
      {
        "name": "Sabatia",
        "postalCode": "20143",
        "latitude": -0.4644,
        "longitude": 36.183
      },
      {
        "name": "Samitsi",
        "postalCode": "50128",
        "latitude": 0.4626,
        "longitude": 34.7625
      },
      {
        "name": "Shianda",
        "postalCode": "50106",
        "latitude": 0.3194,
        "longitude": 34.5735
      },
      {
        "name": "Shinyalu",
        "postalCode": "50107",
        "latitude": 0.224,
        "longitude": 34.8081
      }
    ]
  },
  {
    "county": "Vihiga",
    "code": 38,
    "towns": [
      {
        "name": "Chamakanga",
        "postalCode": "50302",
        "latitude": 0.1464,
        "longitude": 34.7957
      },
      {
        "name": "Chavakali",
        "postalCode": "50317",
        "latitude": 0.1177,
        "longitude": 34.7334
      },
      {
        "name": "Emuhaya",
        "postalCode": "50314",
        "latitude": 0.0369,
        "longitude": 34.6269
      },
      {
        "name": "Eregi",
        "postalCode": "50303",
        "latitude": 0.1537,
        "longitude": 34.7042
      },
      {
        "name": "Gambogi",
        "postalCode": "50318",
        "latitude": 0.0013,
        "longitude": 34.7397
      },
      {
        "name": "Gisambai",
        "postalCode": "50304",
        "latitude": 0.0554,
        "longitude": 34.7487
      },
      {
        "name": "Hamisi",
        "postalCode": "50312",
        "latitude": 0.0571,
        "longitude": 34.7154
      },
      {
        "name": "Kaimosi",
        "postalCode": "50305",
        "latitude": 0.1266,
        "longitude": 34.8466
      },
      {
        "name": "Khumusalaba",
        "postalCode": "50306",
        "latitude": 0.1,
        "longitude": 34.7511
      },
      {
        "name": "Kilingili",
        "postalCode": "50315",
        "latitude": 0.0571,
        "longitude": 34.7154
      },
      {
        "name": "Kiritu",
        "postalCode": "50313",
        "latitude": 0.0926,
        "longitude": 34.767
      },
      {
        "name": "Luanda",
        "postalCode": "50307",
        "latitude": 0.0233,
        "longitude": 34.5866
      },
      {
        "name": "Maragoli",
        "postalCode": "50300",
        "latitude": 0.1111,
        "longitude": 34.7256
      },
      {
        "name": "Muluanda",
        "postalCode": "50428",
        "latitude": 0.4152,
        "longitude": 34.2428
      },
      {
        "name": "Serem",
        "postalCode": "50308",
        "latitude": 0.0833,
        "longitude": 34.85
      },
      {
        "name": "Tiriki",
        "postalCode": "50309",
        "latitude": 0.1,
        "longitude": 34.7511
      },
      {
        "name": "Vihiga",
        "postalCode": "50310",
        "latitude": 0.0369,
        "longitude": 34.7101
      },
      {
        "name": "Wodanga",
        "postalCode": "50311",
        "latitude": 0.0571,
        "longitude": 34.7154
      }
    ]
  },
  {
    "county": "Bungoma",
    "code": 39,
    "towns": [
      {
        "name": "Bokoli",
        "postalCode": "50206",
        "latitude": 0.7101,
        "longitude": 34.6626
      },
      {
        "name": "Brigadier",
        "postalCode": "50245",
        "latitude": 0.6152,
        "longitude": 34.7134
      },
      {
        "name": "Bukembe",
        "postalCode": "50233",
        "latitude": 0.612,
        "longitude": 34.6561
      },
      {
        "name": "Bungoma",
        "postalCode": "50200",
        "latitude": 0.5635,
        "longitude": 34.5606
      },
      {
        "name": "Buyofu",
        "postalCode": "50210",
        "latitude": 0.5577,
        "longitude": 34.6367
      },
      {
        "name": "Cheptais",
        "postalCode": "50201",
        "latitude": 0.7139,
        "longitude": 34.6268
      },
      {
        "name": "Chwele",
        "postalCode": "50202",
        "latitude": 0.7624,
        "longitude": 34.5485
      },
      {
        "name": "Dorofu",
        "postalCode": "50213",
        "latitude": 0.5577,
        "longitude": 34.6367
      },
      {
        "name": "Elugulu",
        "postalCode": "50429",
        "latitude": 0.4152,
        "longitude": 34.2428
      },
      {
        "name": "Kabula",
        "postalCode": "50214",
        "latitude": 0.4541,
        "longitude": 34.5192
      },
      {
        "name": "Kamukuywa",
        "postalCode": "50216",
        "latitude": 0.5577,
        "longitude": 34.6367
      },
      {
        "name": "Kapsokwony",
        "postalCode": "50203",
        "latitude": 0.8522,
        "longitude": 34.7019
      },
      {
        "name": "Kaptama",
        "postalCode": "50234",
        "latitude": 0.8868,
        "longitude": 34.7686
      },
      {
        "name": "Kimilili",
        "postalCode": "50204",
        "latitude": 0.7877,
        "longitude": 34.7156
      },
      {
        "name": "Lugulu",
        "postalCode": "50218",
        "latitude": 0.6613,
        "longitude": 34.7543
      },
      {
        "name": "Lukusi",
        "postalCode": "50230",
        "latitude": 0.6559,
        "longitude": 34.8149
      },
      {
        "name": "Lwakhakha",
        "postalCode": "50220",
        "latitude": 0.5653,
        "longitude": 34.3902
      },
      {
        "name": "Mabusi",
        "postalCode": "50235",
        "latitude": 0.7183,
        "longitude": 34.7465
      },
      {
        "name": "Malakisi",
        "postalCode": "50209",
        "latitude": 0.6769,
        "longitude": 34.4217
      },
      {
        "name": "Masinde Muliro University",
        "postalCode": "50139",
        "latitude": 0.3562,
        "longitude": 34.6952
      },
      {
        "name": "Mbakalo",
        "postalCode": "50236",
        "latitude": 0.7183,
        "longitude": 34.7465
      },
      {
        "name": "Misikhu",
        "postalCode": "50207",
        "latitude": 0.7166,
        "longitude": 34.756
      },
      {
        "name": "Mukhe",
        "postalCode": "50225",
        "latitude": 0.5653,
        "longitude": 34.3902
      },
      {
        "name": "Myanga",
        "postalCode": "50226",
        "latitude": 0.5653,
        "longitude": 34.3902
      },
      {
        "name": "Naitiri",
        "postalCode": "50211",
        "latitude": 0.5577,
        "longitude": 34.6367
      },
      {
        "name": "Ndalu",
        "postalCode": "50212",
        "latitude": 0.5577,
        "longitude": 34.6367
      },
      {
        "name": "Sirisia",
        "postalCode": "50208",
        "latitude": 0.7547,
        "longitude": 34.5035
      },
      {
        "name": "Tongaren",
        "postalCode": "30218",
        "latitude": 0.9437,
        "longitude": 34.8458
      },
      {
        "name": "Webuye",
        "postalCode": "50205",
        "latitude": 0.6004,
        "longitude": 34.7712
      }
    ]
  },
  {
    "county": "Busia",
    "code": 40,
    "towns": [
      {
        "name": "Adungosi",
        "postalCode": "50413",
        "latitude": 0.2289,
        "longitude": 34.1536
      },
      {
        "name": "Amagoro",
        "postalCode": "50244",
        "latitude": 0.6316,
        "longitude": 34.3277
      },
      {
        "name": "Amukura",
        "postalCode": "50403",
        "latitude": 0.5663,
        "longitude": 34.2731
      },
      {
        "name": "Angurai",
        "postalCode": "50412",
        "latitude": 0.2289,
        "longitude": 34.1536
      },
      {
        "name": "Bar Ober",
        "postalCode": "50411",
        "latitude": 0.2289,
        "longitude": 34.1536
      },
      {
        "name": "Buhuyi",
        "postalCode": "50416",
        "latitude": 0.3608,
        "longitude": 34.4006
      },
      {
        "name": "Bukiri",
        "postalCode": "50417",
        "latitude": 0.2279,
        "longitude": 34.0877
      },
      {
        "name": "Bumala",
        "postalCode": "50404",
        "latitude": 0.3043,
        "longitude": 34.2015
      },
      {
        "name": "Bumutiru",
        "postalCode": "50418",
        "latitude": 0.2289,
        "longitude": 34.1536
      },
      {
        "name": "Busia",
        "postalCode": "50400",
        "latitude": 0.46,
        "longitude": 34.1117
      },
      {
        "name": "Butula",
        "postalCode": "50405",
        "latitude": 0.338,
        "longitude": 34.3355
      },
      {
        "name": "Funyula",
        "postalCode": "50406",
        "latitude": 0.2788,
        "longitude": 34.1187
      },
      {
        "name": "Kamuriai",
        "postalCode": "50408",
        "latitude": 0.3758,
        "longitude": 34.188
      },
      {
        "name": "Lukolis",
        "postalCode": "50421",
        "latitude": 0.4152,
        "longitude": 34.2428
      },
      {
        "name": "Matayos",
        "postalCode": "50422",
        "latitude": 0.3596,
        "longitude": 34.1701
      },
      {
        "name": "Mubwayo",
        "postalCode": "50423",
        "latitude": 0.4152,
        "longitude": 34.2428
      },
      {
        "name": "Mungatsi",
        "postalCode": "50425",
        "latitude": 0.4708,
        "longitude": 34.3155
      },
      {
        "name": "Murumba",
        "postalCode": "50426",
        "latitude": 0.4152,
        "longitude": 34.2428
      },
      {
        "name": "Nambale",
        "postalCode": "50409",
        "latitude": 0.4581,
        "longitude": 34.2535
      },
      {
        "name": "Port Victoria",
        "postalCode": "50410",
        "latitude": 0.0981,
        "longitude": 33.9725
      },
      {
        "name": "Sio Port",
        "postalCode": "50401",
        "latitude": 0.2252,
        "longitude": 34.0221
      }
    ]
  },
  {
    "county": "Siaya",
    "code": 41,
    "towns": [
      {
        "name": "Akala",
        "postalCode": "40139",
        "latitude": -0.0598,
        "longitude": 34.4265
      },
      {
        "name": "Aluor",
        "postalCode": "40140",
        "latitude": -0.0235,
        "longitude": 34.793
      },
      {
        "name": "Anyiko",
        "postalCode": "40616",
        "latitude": 0.2062,
        "longitude": 34.2827
      },
      {
        "name": "Bondo",
        "postalCode": "40601",
        "latitude": -0.0962,
        "longitude": 34.2732
      },
      {
        "name": "Boro",
        "postalCode": "40620",
        "latitude": 0.0797,
        "longitude": 34.245
      },
      {
        "name": "Hawinga",
        "postalCode": "40640",
        "latitude": -0.0069,
        "longitude": 34.3068
      },
      {
        "name": "Lugingo",
        "postalCode": "40623",
        "latitude": -0.0173,
        "longitude": 34.3346
      },
      {
        "name": "Luhano",
        "postalCode": "40623",
        "latitude": -0.0173,
        "longitude": 34.3346
      },
      {
        "name": "Madiany",
        "postalCode": "40613",
        "latitude": -0.2886,
        "longitude": 34.3543
      },
      {
        "name": "Manyuanda",
        "postalCode": "40625",
        "latitude": -0.2465,
        "longitude": 34.2714
      },
      {
        "name": "Misori",
        "postalCode": "40626",
        "latitude": -0.0173,
        "longitude": 34.3346
      },
      {
        "name": "Mutumbu",
        "postalCode": "40628",
        "latitude": -0.0173,
        "longitude": 34.3346
      },
      {
        "name": "Nango",
        "postalCode": "40615",
        "latitude": -0.1642,
        "longitude": 34.168
      },
      {
        "name": "Ndigwa",
        "postalCode": "40630",
        "latitude": -0.3375,
        "longitude": 34.3257
      },
      {
        "name": "Ndori",
        "postalCode": "40602",
        "latitude": -0.0789,
        "longitude": 34.3633
      },
      {
        "name": "Ng’Iya",
        "postalCode": "40603",
        "latitude": 0.0135,
        "longitude": 34.3055
      },
      {
        "name": "Nyadorera",
        "postalCode": "40631",
        "latitude": 0.1167,
        "longitude": 34.1
      },
      {
        "name": "Nyamonye",
        "postalCode": "40632",
        "latitude": -0.0514,
        "longitude": 34.1502
      },
      {
        "name": "Nyawara",
        "postalCode": "40633",
        "latitude": 0.098,
        "longitude": 34.4669
      },
      {
        "name": "Nyilima",
        "postalCode": "40611",
        "latitude": -0.148,
        "longitude": 34.3857
      },
      {
        "name": "Ragengni",
        "postalCode": "40604",
        "latitude": -0.2699,
        "longitude": 34.3642
      },
      {
        "name": "Ramba",
        "postalCode": "40330",
        "latitude": -0.0831,
        "longitude": 34.3878
      },
      {
        "name": "Ramula",
        "postalCode": "40142",
        "latitude": 0.0011,
        "longitude": 34.5273
      },
      {
        "name": "Sawagongo",
        "postalCode": "40612",
        "latitude": -0.0078,
        "longitude": 34.3258
      },
      {
        "name": "Sega",
        "postalCode": "40614",
        "latitude": 0.2536,
        "longitude": 34.2278
      },
      {
        "name": "Siaya",
        "postalCode": "40600",
        "latitude": 0.0607,
        "longitude": 34.2881
      },
      {
        "name": "Sidindi",
        "postalCode": "40605",
        "latitude": 0.1599,
        "longitude": 34.3699
      },
      {
        "name": "Sigomre",
        "postalCode": "40635",
        "latitude": -0.0436,
        "longitude": 34.2607
      },
      {
        "name": "Tingwangi",
        "postalCode": "40645",
        "latitude": -0.0069,
        "longitude": 34.3068
      },
      {
        "name": "Ugunja",
        "postalCode": "40606",
        "latitude": 0.1902,
        "longitude": 34.2992
      },
      {
        "name": "Ukwala",
        "postalCode": "40607",
        "latitude": 0.1926,
        "longitude": 34.1872
      },
      {
        "name": "Uranga",
        "postalCode": "40608",
        "latitude": 0.0307,
        "longitude": 34.5477
      },
      {
        "name": "Usenge",
        "postalCode": "40609",
        "latitude": -0.0673,
        "longitude": 34.0566
      },
      {
        "name": "Yala",
        "postalCode": "40610",
        "latitude": 0.0944,
        "longitude": 34.536
      }
    ]
  },
  {
    "county": "Kisumu",
    "code": 42,
    "towns": [
      {
        "name": "Ahero",
        "postalCode": "40101",
        "latitude": -0.1736,
        "longitude": 34.9189
      },
      {
        "name": "Awasi",
        "postalCode": "40122",
        "latitude": -0.1677,
        "longitude": 35.0824
      },
      {
        "name": "Chemelil",
        "postalCode": "40116",
        "latitude": -0.1072,
        "longitude": 35.1103
      },
      {
        "name": "Dago",
        "postalCode": "40112",
        "latitude": -0.1272,
        "longitude": 35.0855
      },
      {
        "name": "Daraja Mbili",
        "postalCode": "40117",
        "latitude": -0.1272,
        "longitude": 35.0855
      },
      {
        "name": "Katito",
        "postalCode": "40118",
        "latitude": -0.2693,
        "longitude": 34.972
      },
      {
        "name": "Kibigori",
        "postalCode": "40119",
        "latitude": -0.0773,
        "longitude": 35.0482
      },
      {
        "name": "Kibigoti",
        "postalCode": "10311",
        "latitude": -0.5266,
        "longitude": 37.3375
      },
      {
        "name": "Kisumu",
        "postalCode": "40100",
        "latitude": -0.1022,
        "longitude": 34.7617
      },
      {
        "name": "Kombewa",
        "postalCode": "40102",
        "latitude": -0.1034,
        "longitude": 34.5179
      },
      {
        "name": "Kondele",
        "postalCode": "40103",
        "latitude": -0.112,
        "longitude": 34.8912
      },
      {
        "name": "Kondik",
        "postalCode": "40121",
        "latitude": -0.059,
        "longitude": 34.5205
      },
      {
        "name": "Koru",
        "postalCode": "40104",
        "latitude": -0.1811,
        "longitude": 35.2656
      },
      {
        "name": "Maseno",
        "postalCode": "40105",
        "latitude": -0.0066,
        "longitude": 34.6
      },
      {
        "name": "Mega City",
        "postalCode": "40123",
        "latitude": -0.2038,
        "longitude": 34.8578
      },
      {
        "name": "Miwani",
        "postalCode": "40106",
        "latitude": -0.0591,
        "longitude": 34.9779
      },
      {
        "name": "Muhoroni",
        "postalCode": "40107",
        "latitude": -0.1582,
        "longitude": 35.1965
      },
      {
        "name": "Nyabondo",
        "postalCode": "40124",
        "latitude": -0.3818,
        "longitude": 34.9794
      },
      {
        "name": "Nyangande",
        "postalCode": "40126",
        "latitude": -0.2067,
        "longitude": 34.849
      },
      {
        "name": "Nyangori",
        "postalCode": "40127",
        "latitude": -0.2038,
        "longitude": 34.8578
      },
      {
        "name": "Oboch",
        "postalCode": "40129",
        "latitude": -0.2038,
        "longitude": 34.8578
      },
      {
        "name": "Otonglo",
        "postalCode": "40108",
        "latitude": -0.112,
        "longitude": 34.8912
      },
      {
        "name": "Pap-Onditi",
        "postalCode": "40111",
        "latitude": -0.1272,
        "longitude": 35.0855
      },
      {
        "name": "Paw Akuche",
        "postalCode": "40131",
        "latitude": -0.1626,
        "longitude": 34.6685
      },
      {
        "name": "Pembe Tatu",
        "postalCode": "40113",
        "latitude": -0.1272,
        "longitude": 35.0855
      },
      {
        "name": "Rabuor",
        "postalCode": "40132",
        "latitude": -0.1499,
        "longitude": 34.8258
      },
      {
        "name": "Rakwaro",
        "postalCode": "40325",
        "latitude": -0.363,
        "longitude": 34.9191
      },
      {
        "name": "Ratta",
        "postalCode": "40137",
        "latitude": -0.1626,
        "longitude": 34.6685
      },
      {
        "name": "Reru",
        "postalCode": "40133",
        "latitude": -0.1021,
        "longitude": 34.4548
      },
      {
        "name": "Sigoti",
        "postalCode": "40135",
        "latitude": -0.3387,
        "longitude": 34.9667
      },
      {
        "name": "Sondu",
        "postalCode": "40109",
        "latitude": -0.112,
        "longitude": 34.8912
      },
      {
        "name": "Songhor",
        "postalCode": "40110",
        "latitude": -0.055,
        "longitude": 35.2117
      },
      {
        "name": "Winam (Kisumu Gpo Extn.)",
        "postalCode": "40141",
        "latitude": -0.0235,
        "longitude": 34.793
      }
    ]
  },
  {
    "county": "Homa Bay",
    "code": 43,
    "towns": [
      {
        "name": "Asego",
        "postalCode": "40335",
        "latitude": -0.5129,
        "longitude": 34.4175
      },
      {
        "name": "Asumbi",
        "postalCode": "40309",
        "latitude": -0.6202,
        "longitude": 34.6155
      },
      {
        "name": "Awach Tende",
        "postalCode": "40328",
        "latitude": -0.4848,
        "longitude": 34.6202
      },
      {
        "name": "Homa Bay",
        "postalCode": "40300",
        "latitude": -0.5273,
        "longitude": 34.4571
      },
      {
        "name": "Kadongo",
        "postalCode": "40223",
        "latitude": -0.4465,
        "longitude": 34.8912
      },
      {
        "name": "Kandiege",
        "postalCode": "40304",
        "latitude": -0.4299,
        "longitude": 34.5534
      },
      {
        "name": "Kendu Bay",
        "postalCode": "40301",
        "latitude": -0.3618,
        "longitude": 34.6527
      },
      {
        "name": "Kojwang",
        "postalCode": "40317",
        "latitude": -0.4374,
        "longitude": 34.6582
      },
      {
        "name": "Kosele",
        "postalCode": "40332",
        "latitude": -0.4291,
        "longitude": 34.6907
      },
      {
        "name": "Magunga",
        "postalCode": "40307",
        "latitude": -0.2795,
        "longitude": 34.9828
      },
      {
        "name": "Mawego",
        "postalCode": "40310",
        "latitude": -0.3957,
        "longitude": 34.7707
      },
      {
        "name": "Mbita",
        "postalCode": "40305",
        "latitude": -0.4249,
        "longitude": 34.2074
      },
      {
        "name": "Mfangano",
        "postalCode": "40319",
        "latitude": -0.4374,
        "longitude": 34.6582
      },
      {
        "name": "Mirogi",
        "postalCode": "40320",
        "latitude": -0.6995,
        "longitude": 34.3858
      },
      {
        "name": "Ndhiwa",
        "postalCode": "40302",
        "latitude": -0.7315,
        "longitude": 34.3679
      },
      {
        "name": "Nyandhiwa",
        "postalCode": "40333",
        "latitude": -0.7227,
        "longitude": 34.0591
      },
      {
        "name": "Nyangweso",
        "postalCode": "40311",
        "latitude": -0.479,
        "longitude": 34.5457
      },
      {
        "name": "Ogongo",
        "postalCode": "40323",
        "latitude": -0.4953,
        "longitude": 34.7272
      },
      {
        "name": "Ombonga",
        "postalCode": "40306",
        "latitude": -0.5018,
        "longitude": 34.5099
      },
      {
        "name": "Oriang",
        "postalCode": "40227",
        "latitude": -0.4457,
        "longitude": 34.9296
      },
      {
        "name": "Oyani-Masi",
        "postalCode": "40334",
        "latitude": -0.5129,
        "longitude": 34.4175
      },
      {
        "name": "Oyugis",
        "postalCode": "40222",
        "latitude": -0.5097,
        "longitude": 34.7307
      },
      {
        "name": "Pala",
        "postalCode": "40329",
        "latitude": -0.4337,
        "longitude": 34.9837
      },
      {
        "name": "Rangwe",
        "postalCode": "40303",
        "latitude": -0.6003,
        "longitude": 34.5835
      },
      {
        "name": "Rodi Kopany",
        "postalCode": "40326",
        "latitude": -0.4953,
        "longitude": 34.7272
      },
      {
        "name": "Rusinga",
        "postalCode": "40329",
        "latitude": -0.4337,
        "longitude": 34.9837
      },
      {
        "name": "Sindo",
        "postalCode": "40308",
        "latitude": -0.5406,
        "longitude": 34.1689
      }
    ]
  },
  {
    "county": "Migori",
    "code": 44,
    "towns": [
      {
        "name": "Dede",
        "postalCode": "40331",
        "latitude": -0.8169,
        "longitude": 34.5326
      },
      {
        "name": "Giribe",
        "postalCode": "40407",
        "latitude": -1.1017,
        "longitude": 34.2902
      },
      {
        "name": "Ikerege",
        "postalCode": "40415",
        "latitude": -1.1978,
        "longitude": 34.5574
      },
      {
        "name": "Isibania",
        "postalCode": "40414",
        "latitude": -1.2394,
        "longitude": 34.4792
      },
      {
        "name": "Isinya",
        "postalCode": "01102",
        "latitude": -2.0182,
        "longitude": 36.9001
      },
      {
        "name": "Karungu",
        "postalCode": "40401",
        "latitude": -0.8431,
        "longitude": 34.1566
      },
      {
        "name": "Kegonga",
        "postalCode": "40416",
        "latitude": -1.262,
        "longitude": 34.6535
      },
      {
        "name": "Kehancha",
        "postalCode": "40413",
        "latitude": -1.1935,
        "longitude": 34.6197
      },
      {
        "name": "Migori",
        "postalCode": "40419",
        "latitude": -1.0634,
        "longitude": 34.4731
      },
      {
        "name": "Muhuru Bay",
        "postalCode": "40409",
        "latitude": -0.936,
        "longitude": 34.4175
      },
      {
        "name": "Mukuro",
        "postalCode": "40410",
        "latitude": -1.0372,
        "longitude": 34.3653
      },
      {
        "name": "Ntimaru",
        "postalCode": "40417",
        "latitude": -1.3406,
        "longitude": 34.6878
      },
      {
        "name": "Nyatike",
        "postalCode": "40402",
        "latitude": -0.936,
        "longitude": 34.4175
      },
      {
        "name": "Othoro",
        "postalCode": "40224",
        "latitude": -0.6463,
        "longitude": 34.7278
      },
      {
        "name": "Ranen",
        "postalCode": "40412",
        "latitude": -0.8615,
        "longitude": 34.5665
      },
      {
        "name": "Rapogi",
        "postalCode": "40403",
        "latitude": -0.9081,
        "longitude": 34.473
      },
      {
        "name": "Rongo",
        "postalCode": "40404",
        "latitude": -0.7568,
        "longitude": 34.5983
      },
      {
        "name": "Sare",
        "postalCode": "40405",
        "latitude": -0.91,
        "longitude": 34.5325
      },
      {
        "name": "Suba-Kuria",
        "postalCode": "40418",
        "latitude": -1.1662,
        "longitude": 34.4452
      },
      {
        "name": "Suna",
        "postalCode": "40400",
        "latitude": -1.0964,
        "longitude": 34.4542
      },
      {
        "name": "Uriri",
        "postalCode": "40228",
        "latitude": -0.9554,
        "longitude": 34.5119
      }
    ]
  },
  {
    "county": "Kisii",
    "code": 45,
    "towns": [
      {
        "name": "Etago",
        "postalCode": "40208",
        "latitude": -0.9016,
        "longitude": 34.6613
      },
      {
        "name": "Gesusu",
        "postalCode": "40201",
        "latitude": -0.8704,
        "longitude": 34.9055
      },
      {
        "name": "Igare",
        "postalCode": "40209",
        "latitude": -0.8051,
        "longitude": 34.8049
      },
      {
        "name": "Itumbe",
        "postalCode": "40210",
        "latitude": -0.7565,
        "longitude": 34.7764
      },
      {
        "name": "Kegogi",
        "postalCode": "40515",
        "latitude": -0.5483,
        "longitude": 34.8448
      },
      {
        "name": "Kenyenya",
        "postalCode": "40211",
        "latitude": -0.8875,
        "longitude": 34.732
      },
      {
        "name": "Keroka",
        "postalCode": "40202",
        "latitude": -0.7983,
        "longitude": 34.7554
      },
      {
        "name": "Keumbu",
        "postalCode": "40212",
        "latitude": -0.735,
        "longitude": 34.8404
      },
      {
        "name": "Kiamokama",
        "postalCode": "40213",
        "latitude": -0.8288,
        "longitude": 34.8832
      },
      {
        "name": "Kisii",
        "postalCode": "40200",
        "latitude": -0.6817,
        "longitude": 34.7667
      },
      {
        "name": "Magena",
        "postalCode": "40516",
        "latitude": -0.6428,
        "longitude": 34.8814
      },
      {
        "name": "Marani",
        "postalCode": "40214",
        "latitude": -0.5812,
        "longitude": 34.8004
      },
      {
        "name": "Masimba",
        "postalCode": "40215",
        "latitude": -0.8608,
        "longitude": 34.9401
      },
      {
        "name": "Nyamache",
        "postalCode": "40203",
        "latitude": -0.8551,
        "longitude": 34.8285
      },
      {
        "name": "Nyamarambe",
        "postalCode": "40206",
        "latitude": -0.7934,
        "longitude": 34.6436
      },
      {
        "name": "Nyambunwa",
        "postalCode": "40205",
        "latitude": -0.6778,
        "longitude": 34.7072
      },
      {
        "name": "Nyangusu",
        "postalCode": "40218",
        "latitude": -0.9326,
        "longitude": 34.8442
      },
      {
        "name": "Nyaramba",
        "postalCode": "40514",
        "latitude": -0.6428,
        "longitude": 34.8814
      },
      {
        "name": "Ogembo",
        "postalCode": "40204",
        "latitude": -0.8012,
        "longitude": 34.7258
      },
      {
        "name": "Riosiri",
        "postalCode": "40220",
        "latitude": -0.7731,
        "longitude": 34.6365
      },
      {
        "name": "Tabaka",
        "postalCode": "40229",
        "latitude": -0.7474,
        "longitude": 34.6668
      }
    ]
  },
  {
    "county": "Nyamira",
    "code": 46,
    "towns": [
      {
        "name": "Gesima",
        "postalCode": "40503",
        "latitude": -0.7107,
        "longitude": 34.9889
      },
      {
        "name": "Ikonge",
        "postalCode": "40501",
        "latitude": -0.531,
        "longitude": 35.0263
      },
      {
        "name": "Kebirigo",
        "postalCode": "40506",
        "latitude": -0.6029,
        "longitude": 34.9612
      },
      {
        "name": "Magombo",
        "postalCode": "40507",
        "latitude": -0.6848,
        "longitude": 34.9184
      },
      {
        "name": "Magwagwa",
        "postalCode": "40508",
        "latitude": -0.4826,
        "longitude": 35.0221
      },
      {
        "name": "Mokomoni",
        "postalCode": "40510",
        "latitude": -0.6428,
        "longitude": 34.8814
      },
      {
        "name": "Nyamira",
        "postalCode": "40500",
        "latitude": -0.5633,
        "longitude": 34.9358
      },
      {
        "name": "Nyansiongo",
        "postalCode": "40502",
        "latitude": -0.7596,
        "longitude": 35.0148
      },
      {
        "name": "Omogonchoro",
        "postalCode": "40221",
        "latitude": -0.6463,
        "longitude": 34.7278
      },
      {
        "name": "Rigoma",
        "postalCode": "40511",
        "latitude": -0.7263,
        "longitude": 34.9251
      },
      {
        "name": "Riochanda",
        "postalCode": "40512",
        "latitude": -0.6428,
        "longitude": 34.8814
      },
      {
        "name": "Tombe",
        "postalCode": "40513",
        "latitude": -0.6537,
        "longitude": 34.8745
      }
    ]
  }
];

export const NAIROBI_POSTAL_HUBS: KenyaTown[] = [
  { name: "Nairobi GPO", postalCode: "00100", latitude: -1.286389, longitude: 36.817223 },
  { name: "City Square", postalCode: "00200", latitude: -1.2872, longitude: 36.8219 },
  { name: "Kenyatta National Hospital", postalCode: "00202", latitude: -1.3014, longitude: 36.8072 },
  { name: "Ronald Ngala", postalCode: "00300", latitude: -1.2828, longitude: 36.8282 },
  { name: "Tom Mboya", postalCode: "00400", latitude: -1.2845, longitude: 36.8268 },
  { name: "Industrial Area", postalCode: "00500", latitude: -1.3094, longitude: 36.8529 },
  { name: "JKIA / Embakasi", postalCode: "00501", latitude: -1.3192, longitude: 36.9275 },
  { name: "Karen", postalCode: "00502", latitude: -1.3197, longitude: 36.7065 },
  { name: "Mbagathi", postalCode: "00503", latitude: -1.3106, longitude: 36.8044 },
  { name: "Ngong Road / Adams", postalCode: "00505", latitude: -1.2995, longitude: 36.7828 },
  { name: "Langata", postalCode: "00509", latitude: -1.3444, longitude: 36.7588 },
  { name: "South B", postalCode: "00510", latitude: -1.3139, longitude: 36.8407 },
  { name: "South C", postalCode: "00511", latitude: -1.3204, longitude: 36.8291 },
  { name: "Madaraka / Strathmore", postalCode: "00512", latitude: -1.3065, longitude: 36.8143 },
  { name: "Buruburu", postalCode: "00515", latitude: -1.2877, longitude: 36.8776 },
  { name: "Umoja", postalCode: "00516", latitude: -1.2858, longitude: 36.8972 },
  { name: "Dandora", postalCode: "00517", latitude: -1.2519, longitude: 36.8972 },
  { name: "Kayole", postalCode: "00518", latitude: -1.2667, longitude: 36.9167 },
  { name: "Ruai", postalCode: "00520", latitude: -1.2667, longitude: 37.0167 },
  { name: "Lavington", postalCode: "00603", latitude: -1.2778, longitude: 36.7667 },
  { name: "Westlands", postalCode: "00606", latitude: -1.2636, longitude: 36.8028 },
  { name: "Kasarani", postalCode: "00607", latitude: -1.2217, longitude: 36.8994 },
  { name: "Kenyatta University", postalCode: "00609", latitude: -1.1811, longitude: 36.9275 },
  { name: "Eastleigh", postalCode: "00610", latitude: -1.2753, longitude: 36.8517 },
  { name: "Highridge", postalCode: "00612", latitude: -1.2581, longitude: 36.8142 },
  { name: "Ruaraka", postalCode: "00618", latitude: -1.2467, longitude: 36.8722 },
  { name: "Muthaiga", postalCode: "00619", latitude: -1.2567, longitude: 36.8333 },
  { name: "Gigiri / UN", postalCode: "00621", latitude: -1.2333, longitude: 36.8000 },
  { name: "Parklands", postalCode: "00623", latitude: -1.2639, longitude: 36.8222 },
  { name: "Kangemi", postalCode: "00625", latitude: -1.2625, longitude: 36.7486 },
];

export const SUPPORTED_INTERNATIONAL_COUNTRIES: InternationalCountry[] = [
  { name: "United States", code: "US", hasStates: true },
  { name: "United Kingdom", code: "GB" },
  { name: "Canada", code: "CA", hasStates: true },
  { name: "United Arab Emirates", code: "AE" },
  { name: "South Africa", code: "ZA" },
  { name: "Germany", code: "DE" },
  { name: "France", code: "FR" },
  { name: "Australia", code: "AU", hasStates: true },
  { name: "China", code: "CN" },
  { name: "India", code: "IN" },
  { name: "Rwanda", code: "RW" },
  { name: "Uganda", code: "UG" },
  { name: "Tanzania", code: "TZ" },
  { name: "Nigeria", code: "NG" },
  { name: "Ghana", code: "GH" },
  { name: "Qatar", code: "QA" },
  { name: "Saudi Arabia", code: "SA" },
  { name: "Netherlands", code: "NL" },
  { name: "Sweden", code: "SE" },
  { name: "Switzerland", code: "CH" },
];


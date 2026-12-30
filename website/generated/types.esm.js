export default {
    "scalars": [
        1,
        2,
        7
    ],
    "types": {
        "Continent": {
            "code": [
                1
            ],
            "countries": [
                4
            ],
            "name": [
                2
            ],
            "__typename": [
                2
            ]
        },
        "ID": {},
        "String": {},
        "ContinentFilterInput": {
            "code": [
                11
            ],
            "__typename": [
                2
            ]
        },
        "Country": {
            "awsRegion": [
                2
            ],
            "capital": [
                2
            ],
            "code": [
                1
            ],
            "continent": [
                0
            ],
            "currencies": [
                2
            ],
            "currency": [
                2
            ],
            "emoji": [
                2
            ],
            "emojiU": [
                2
            ],
            "languages": [
                6
            ],
            "name": [
                2,
                {
                    "lang": [
                        2
                    ]
                }
            ],
            "native": [
                2
            ],
            "phone": [
                2
            ],
            "phones": [
                2
            ],
            "states": [
                10
            ],
            "subdivisions": [
                12
            ],
            "__typename": [
                2
            ]
        },
        "CountryFilterInput": {
            "code": [
                11
            ],
            "continent": [
                11
            ],
            "currency": [
                11
            ],
            "name": [
                11
            ],
            "__typename": [
                2
            ]
        },
        "Language": {
            "code": [
                1
            ],
            "countries": [
                4
            ],
            "name": [
                2
            ],
            "native": [
                2
            ],
            "rtl": [
                7
            ],
            "__typename": [
                2
            ]
        },
        "Boolean": {},
        "LanguageFilterInput": {
            "code": [
                11
            ],
            "__typename": [
                2
            ]
        },
        "Query": {
            "continent": [
                0,
                {
                    "code": [
                        1,
                        "ID!"
                    ]
                }
            ],
            "continents": [
                0,
                {
                    "filter": [
                        3
                    ]
                }
            ],
            "countries": [
                4,
                {
                    "filter": [
                        5
                    ]
                }
            ],
            "country": [
                4,
                {
                    "code": [
                        1,
                        "ID!"
                    ]
                }
            ],
            "language": [
                6,
                {
                    "code": [
                        1,
                        "ID!"
                    ]
                }
            ],
            "languages": [
                6,
                {
                    "filter": [
                        8
                    ]
                }
            ],
            "__typename": [
                2
            ]
        },
        "State": {
            "code": [
                2
            ],
            "country": [
                4
            ],
            "name": [
                2
            ],
            "__typename": [
                2
            ]
        },
        "StringQueryOperatorInput": {
            "eq": [
                2
            ],
            "in": [
                2
            ],
            "ne": [
                2
            ],
            "nin": [
                2
            ],
            "regex": [
                2
            ],
            "__typename": [
                2
            ]
        },
        "Subdivision": {
            "code": [
                1
            ],
            "emoji": [
                2
            ],
            "name": [
                2
            ],
            "__typename": [
                2
            ]
        }
    }
}
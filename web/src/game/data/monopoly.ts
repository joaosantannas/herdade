// Monopoly, edição americana padrão. As cartas de Chance e Community Chest não estão cadastradas:
// o jogador registra o valor em "Pagar ou receber outro valor".
import type { BoardPreset } from '../model'

export const monopoly: BoardPreset = {
 "id": "monopoly",
 "name": "Monopoly",
 "groups": [
  {
   "id": "brown",
   "name": "Marrom",
   "color": "#8B5A3C"
  },
  {
   "id": "lightblue",
   "name": "Azul-claro",
   "color": "#8EC9E8"
  },
  {
   "id": "pink",
   "name": "Rosa",
   "color": "#D0609E"
  },
  {
   "id": "orange",
   "name": "Laranja",
   "color": "#E3A35A"
  },
  {
   "id": "red",
   "name": "Vermelho",
   "color": "#C8574B"
  },
  {
   "id": "yellow",
   "name": "Amarelo",
   "color": "#E2C54B"
  },
  {
   "id": "green",
   "name": "Verde",
   "color": "#5FA36F"
  },
  {
   "id": "darkblue",
   "name": "Azul-escuro",
   "color": "#3E5FB0"
  },
  {
   "id": "railroad",
   "name": "Ferrovias",
   "color": "#A3A89F"
  },
  {
   "id": "utility",
   "name": "Companhias",
   "color": "#7F8A83"
  }
 ],
 "deeds": [
  {
   "id": "mediterranean-avenue",
   "name": "Mediterranean Avenue",
   "kind": "PROPERTY",
   "price": 60,
   "groupId": "brown",
   "position": 1,
   "levels": [
    {
     "name": "Terreno",
     "rent": 2,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 10,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 30,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 90,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 160,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 250,
     "buildCost": 50,
     "kind": "HOTEL"
    }
   ],
   "number": 1
  },
  {
   "id": "baltic-avenue",
   "name": "Baltic Avenue",
   "kind": "PROPERTY",
   "price": 60,
   "groupId": "brown",
   "position": 3,
   "levels": [
    {
     "name": "Terreno",
     "rent": 4,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 20,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 60,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 180,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 320,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 450,
     "buildCost": 50,
     "kind": "HOTEL"
    }
   ],
   "number": 2
  },
  {
   "id": "reading-railroad",
   "name": "Reading Railroad",
   "kind": "RAILROAD",
   "price": 200,
   "groupId": "railroad",
   "position": 5,
   "railroadRents": [
    25,
    50,
    100,
    200
   ],
   "number": 3
  },
  {
   "id": "oriental-avenue",
   "name": "Oriental Avenue",
   "kind": "PROPERTY",
   "price": 100,
   "groupId": "lightblue",
   "position": 6,
   "levels": [
    {
     "name": "Terreno",
     "rent": 6,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 30,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 90,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 270,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 400,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 550,
     "buildCost": 50,
     "kind": "HOTEL"
    }
   ],
   "number": 4
  },
  {
   "id": "vermont-avenue",
   "name": "Vermont Avenue",
   "kind": "PROPERTY",
   "price": 100,
   "groupId": "lightblue",
   "position": 8,
   "levels": [
    {
     "name": "Terreno",
     "rent": 6,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 30,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 90,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 270,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 400,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 550,
     "buildCost": 50,
     "kind": "HOTEL"
    }
   ],
   "number": 5
  },
  {
   "id": "connecticut-avenue",
   "name": "Connecticut Avenue",
   "kind": "PROPERTY",
   "price": 120,
   "groupId": "lightblue",
   "position": 9,
   "levels": [
    {
     "name": "Terreno",
     "rent": 8,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 40,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 100,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 300,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 450,
     "buildCost": 50,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 600,
     "buildCost": 50,
     "kind": "HOTEL"
    }
   ],
   "number": 6
  },
  {
   "id": "st-charles-place",
   "name": "St. Charles Place",
   "kind": "PROPERTY",
   "price": 140,
   "groupId": "pink",
   "position": 11,
   "levels": [
    {
     "name": "Terreno",
     "rent": 10,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 50,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 150,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 450,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 625,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 750,
     "buildCost": 100,
     "kind": "HOTEL"
    }
   ],
   "number": 7
  },
  {
   "id": "electric-company",
   "name": "Electric Company",
   "kind": "COMPANY",
   "price": 150,
   "groupId": "utility",
   "position": 12,
   "diceMultipliers": [
    4,
    10
   ],
   "number": 8
  },
  {
   "id": "states-avenue",
   "name": "States Avenue",
   "kind": "PROPERTY",
   "price": 140,
   "groupId": "pink",
   "position": 13,
   "levels": [
    {
     "name": "Terreno",
     "rent": 10,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 50,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 150,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 450,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 625,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 750,
     "buildCost": 100,
     "kind": "HOTEL"
    }
   ],
   "number": 9
  },
  {
   "id": "virginia-avenue",
   "name": "Virginia Avenue",
   "kind": "PROPERTY",
   "price": 160,
   "groupId": "pink",
   "position": 14,
   "levels": [
    {
     "name": "Terreno",
     "rent": 12,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 60,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 180,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 500,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 700,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 900,
     "buildCost": 100,
     "kind": "HOTEL"
    }
   ],
   "number": 10
  },
  {
   "id": "pennsylvania-railroad",
   "name": "Pennsylvania Railroad",
   "kind": "RAILROAD",
   "price": 200,
   "groupId": "railroad",
   "position": 15,
   "railroadRents": [
    25,
    50,
    100,
    200
   ],
   "number": 11
  },
  {
   "id": "st-james-place",
   "name": "St. James Place",
   "kind": "PROPERTY",
   "price": 180,
   "groupId": "orange",
   "position": 16,
   "levels": [
    {
     "name": "Terreno",
     "rent": 14,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 70,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 200,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 550,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 750,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 950,
     "buildCost": 100,
     "kind": "HOTEL"
    }
   ],
   "number": 12
  },
  {
   "id": "tennessee-avenue",
   "name": "Tennessee Avenue",
   "kind": "PROPERTY",
   "price": 180,
   "groupId": "orange",
   "position": 18,
   "levels": [
    {
     "name": "Terreno",
     "rent": 14,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 70,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 200,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 550,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 750,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 950,
     "buildCost": 100,
     "kind": "HOTEL"
    }
   ],
   "number": 13
  },
  {
   "id": "new-york-avenue",
   "name": "New York Avenue",
   "kind": "PROPERTY",
   "price": 200,
   "groupId": "orange",
   "position": 19,
   "levels": [
    {
     "name": "Terreno",
     "rent": 16,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 80,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 220,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 600,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 800,
     "buildCost": 100,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1000,
     "buildCost": 100,
     "kind": "HOTEL"
    }
   ],
   "number": 14
  },
  {
   "id": "kentucky-avenue",
   "name": "Kentucky Avenue",
   "kind": "PROPERTY",
   "price": 220,
   "groupId": "red",
   "position": 21,
   "levels": [
    {
     "name": "Terreno",
     "rent": 18,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 90,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 250,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 700,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 875,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1050,
     "buildCost": 150,
     "kind": "HOTEL"
    }
   ],
   "number": 15
  },
  {
   "id": "indiana-avenue",
   "name": "Indiana Avenue",
   "kind": "PROPERTY",
   "price": 220,
   "groupId": "red",
   "position": 23,
   "levels": [
    {
     "name": "Terreno",
     "rent": 18,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 90,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 250,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 700,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 875,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1050,
     "buildCost": 150,
     "kind": "HOTEL"
    }
   ],
   "number": 16
  },
  {
   "id": "illinois-avenue",
   "name": "Illinois Avenue",
   "kind": "PROPERTY",
   "price": 240,
   "groupId": "red",
   "position": 24,
   "levels": [
    {
     "name": "Terreno",
     "rent": 20,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 100,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 300,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 750,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 925,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1100,
     "buildCost": 150,
     "kind": "HOTEL"
    }
   ],
   "number": 17
  },
  {
   "id": "b-o-railroad",
   "name": "B&O Railroad",
   "kind": "RAILROAD",
   "price": 200,
   "groupId": "railroad",
   "position": 25,
   "railroadRents": [
    25,
    50,
    100,
    200
   ],
   "number": 18
  },
  {
   "id": "atlantic-avenue",
   "name": "Atlantic Avenue",
   "kind": "PROPERTY",
   "price": 260,
   "groupId": "yellow",
   "position": 26,
   "levels": [
    {
     "name": "Terreno",
     "rent": 22,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 110,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 330,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 800,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 975,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1150,
     "buildCost": 150,
     "kind": "HOTEL"
    }
   ],
   "number": 19
  },
  {
   "id": "ventnor-avenue",
   "name": "Ventnor Avenue",
   "kind": "PROPERTY",
   "price": 260,
   "groupId": "yellow",
   "position": 27,
   "levels": [
    {
     "name": "Terreno",
     "rent": 22,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 110,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 330,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 800,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 975,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1150,
     "buildCost": 150,
     "kind": "HOTEL"
    }
   ],
   "number": 20
  },
  {
   "id": "water-works",
   "name": "Water Works",
   "kind": "COMPANY",
   "price": 150,
   "groupId": "utility",
   "position": 28,
   "diceMultipliers": [
    4,
    10
   ],
   "number": 21
  },
  {
   "id": "marvin-gardens",
   "name": "Marvin Gardens",
   "kind": "PROPERTY",
   "price": 280,
   "groupId": "yellow",
   "position": 29,
   "levels": [
    {
     "name": "Terreno",
     "rent": 24,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 120,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 360,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 850,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 1025,
     "buildCost": 150,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1200,
     "buildCost": 150,
     "kind": "HOTEL"
    }
   ],
   "number": 22
  },
  {
   "id": "pacific-avenue",
   "name": "Pacific Avenue",
   "kind": "PROPERTY",
   "price": 300,
   "groupId": "green",
   "position": 31,
   "levels": [
    {
     "name": "Terreno",
     "rent": 26,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 130,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 390,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 900,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 1100,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1275,
     "buildCost": 200,
     "kind": "HOTEL"
    }
   ],
   "number": 23
  },
  {
   "id": "north-carolina-avenue",
   "name": "North Carolina Avenue",
   "kind": "PROPERTY",
   "price": 300,
   "groupId": "green",
   "position": 32,
   "levels": [
    {
     "name": "Terreno",
     "rent": 26,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 130,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 390,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 900,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 1100,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1275,
     "buildCost": 200,
     "kind": "HOTEL"
    }
   ],
   "number": 24
  },
  {
   "id": "pennsylvania-avenue",
   "name": "Pennsylvania Avenue",
   "kind": "PROPERTY",
   "price": 320,
   "groupId": "green",
   "position": 34,
   "levels": [
    {
     "name": "Terreno",
     "rent": 28,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 150,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 450,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 1000,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 1200,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1400,
     "buildCost": 200,
     "kind": "HOTEL"
    }
   ],
   "number": 25
  },
  {
   "id": "short-line",
   "name": "Short Line",
   "kind": "RAILROAD",
   "price": 200,
   "groupId": "railroad",
   "position": 35,
   "railroadRents": [
    25,
    50,
    100,
    200
   ],
   "number": 26
  },
  {
   "id": "park-place",
   "name": "Park Place",
   "kind": "PROPERTY",
   "price": 350,
   "groupId": "darkblue",
   "position": 37,
   "levels": [
    {
     "name": "Terreno",
     "rent": 35,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 175,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 500,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 1100,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 1300,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 1500,
     "buildCost": 200,
     "kind": "HOTEL"
    }
   ],
   "number": 27
  },
  {
   "id": "boardwalk",
   "name": "Boardwalk",
   "kind": "PROPERTY",
   "price": 400,
   "groupId": "darkblue",
   "position": 39,
   "levels": [
    {
     "name": "Terreno",
     "rent": 50,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "1 casa",
     "rent": 200,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "2 casas",
     "rent": 600,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "3 casas",
     "rent": 1400,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "4 casas",
     "rent": 1700,
     "buildCost": 200,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 2000,
     "buildCost": 200,
     "kind": "HOTEL"
    }
   ],
   "number": 28
  }
 ],
 "spaces": [
  {
   "position": 0,
   "name": "GO",
   "kind": "START",
   "note": "Receba 200"
  },
  {
   "position": 1,
   "name": "Mediterranean Avenue",
   "kind": "PROPERTY",
   "deedId": "mediterranean-avenue"
  },
  {
   "position": 2,
   "name": "Community Chest",
   "kind": "LUCK"
  },
  {
   "position": 3,
   "name": "Baltic Avenue",
   "kind": "PROPERTY",
   "deedId": "baltic-avenue"
  },
  {
   "position": 4,
   "name": "Income Tax",
   "kind": "TAX",
   "note": "Pague 200"
  },
  {
   "position": 5,
   "name": "Reading Railroad",
   "kind": "PROPERTY",
   "deedId": "reading-railroad"
  },
  {
   "position": 6,
   "name": "Oriental Avenue",
   "kind": "PROPERTY",
   "deedId": "oriental-avenue"
  },
  {
   "position": 7,
   "name": "Chance",
   "kind": "LUCK"
  },
  {
   "position": 8,
   "name": "Vermont Avenue",
   "kind": "PROPERTY",
   "deedId": "vermont-avenue"
  },
  {
   "position": 9,
   "name": "Connecticut Avenue",
   "kind": "PROPERTY",
   "deedId": "connecticut-avenue"
  },
  {
   "position": 10,
   "name": "Jail / Just Visiting",
   "kind": "JAIL"
  },
  {
   "position": 11,
   "name": "St. Charles Place",
   "kind": "PROPERTY",
   "deedId": "st-charles-place"
  },
  {
   "position": 12,
   "name": "Electric Company",
   "kind": "PROPERTY",
   "deedId": "electric-company"
  },
  {
   "position": 13,
   "name": "States Avenue",
   "kind": "PROPERTY",
   "deedId": "states-avenue"
  },
  {
   "position": 14,
   "name": "Virginia Avenue",
   "kind": "PROPERTY",
   "deedId": "virginia-avenue"
  },
  {
   "position": 15,
   "name": "Pennsylvania Railroad",
   "kind": "PROPERTY",
   "deedId": "pennsylvania-railroad"
  },
  {
   "position": 16,
   "name": "St. James Place",
   "kind": "PROPERTY",
   "deedId": "st-james-place"
  },
  {
   "position": 17,
   "name": "Community Chest",
   "kind": "LUCK"
  },
  {
   "position": 18,
   "name": "Tennessee Avenue",
   "kind": "PROPERTY",
   "deedId": "tennessee-avenue"
  },
  {
   "position": 19,
   "name": "New York Avenue",
   "kind": "PROPERTY",
   "deedId": "new-york-avenue"
  },
  {
   "position": 20,
   "name": "Free Parking",
   "kind": "FREE_PARKING"
  },
  {
   "position": 21,
   "name": "Kentucky Avenue",
   "kind": "PROPERTY",
   "deedId": "kentucky-avenue"
  },
  {
   "position": 22,
   "name": "Chance",
   "kind": "LUCK"
  },
  {
   "position": 23,
   "name": "Indiana Avenue",
   "kind": "PROPERTY",
   "deedId": "indiana-avenue"
  },
  {
   "position": 24,
   "name": "Illinois Avenue",
   "kind": "PROPERTY",
   "deedId": "illinois-avenue"
  },
  {
   "position": 25,
   "name": "B&O Railroad",
   "kind": "PROPERTY",
   "deedId": "b-o-railroad"
  },
  {
   "position": 26,
   "name": "Atlantic Avenue",
   "kind": "PROPERTY",
   "deedId": "atlantic-avenue"
  },
  {
   "position": 27,
   "name": "Ventnor Avenue",
   "kind": "PROPERTY",
   "deedId": "ventnor-avenue"
  },
  {
   "position": 28,
   "name": "Water Works",
   "kind": "PROPERTY",
   "deedId": "water-works"
  },
  {
   "position": 29,
   "name": "Marvin Gardens",
   "kind": "PROPERTY",
   "deedId": "marvin-gardens"
  },
  {
   "position": 30,
   "name": "Go To Jail",
   "kind": "GO_TO_JAIL"
  },
  {
   "position": 31,
   "name": "Pacific Avenue",
   "kind": "PROPERTY",
   "deedId": "pacific-avenue"
  },
  {
   "position": 32,
   "name": "North Carolina Avenue",
   "kind": "PROPERTY",
   "deedId": "north-carolina-avenue"
  },
  {
   "position": 33,
   "name": "Community Chest",
   "kind": "LUCK"
  },
  {
   "position": 34,
   "name": "Pennsylvania Avenue",
   "kind": "PROPERTY",
   "deedId": "pennsylvania-avenue"
  },
  {
   "position": 35,
   "name": "Short Line",
   "kind": "PROPERTY",
   "deedId": "short-line"
  },
  {
   "position": 36,
   "name": "Chance",
   "kind": "LUCK"
  },
  {
   "position": 37,
   "name": "Park Place",
   "kind": "PROPERTY",
   "deedId": "park-place"
  },
  {
   "position": 38,
   "name": "Luxury Tax",
   "kind": "TAX",
   "note": "Pague 100"
  },
  {
   "position": 39,
   "name": "Boardwalk",
   "kind": "PROPERTY",
   "deedId": "boardwalk"
  }
 ],
 "cards": [],
 "startMoney": 1500,
 "salary": 200,
 "bail": 50,
 "maxJailRounds": 3,
 "doubleRentOnFullGroup": true
}

// Banco Imobiliário Júnior (Estrela), transcrito das fotos do tabuleiro, títulos e cartas.
// Fonte: planilha "Dados do tabuleiro — Banco Imobiliário Júnior".
import type { BoardPreset } from '../model'

export const biJunior: BoardPreset = {
 "id": "bi-junior",
 "name": "Banco Imobiliário Júnior",
 "groups": [
  {
   "id": "verde",
   "name": "Verde",
   "color": "#5FA36F"
  },
  {
   "id": "vermelho",
   "name": "Vermelho",
   "color": "#C8574B"
  },
  {
   "id": "azul",
   "name": "Azul",
   "color": "#4F8FD6"
  },
  {
   "id": "rosa",
   "name": "Rosa",
   "color": "#D0609E"
  },
  {
   "id": "roxo",
   "name": "Roxo",
   "color": "#9B7BD1"
  },
  {
   "id": "verde-agua",
   "name": "Verde-água",
   "color": "#3FA79A"
  },
  {
   "id": "laranja",
   "name": "Laranja",
   "color": "#E3A35A"
  },
  {
   "id": "amarelo",
   "name": "Amarelo",
   "color": "#E2C54B"
  },
  {
   "id": "companhias",
   "name": "Companhias",
   "color": "#A3A89F"
  }
 ],
 "deeds": [
  {
   "id": "av-niemeyer",
   "number": 1,
   "name": "Av. Niemeyer",
   "kind": "PROPERTY",
   "price": 60000,
   "groupId": "verde",
   "position": 1,
   "levels": [
    {
     "name": "Terreno",
     "rent": 2000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 10000,
     "buildCost": 50000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 30000,
     "buildCost": 50000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 90000,
     "buildCost": 50000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "av-beira-mar",
   "number": 2,
   "name": "Av. Beira Mar",
   "kind": "PROPERTY",
   "price": 75000,
   "groupId": "verde",
   "position": 4,
   "levels": [
    {
     "name": "Terreno",
     "rent": 4000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 20000,
     "buildCost": 50000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 60000,
     "buildCost": 50000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 180000,
     "buildCost": 50000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "rua-oscar-freire",
   "number": 3,
   "name": "Rua Oscar Freire",
   "kind": "PROPERTY",
   "price": 220000,
   "groupId": "vermelho",
   "position": 6,
   "levels": [
    {
     "name": "Terreno",
     "rent": 18000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 90000,
     "buildCost": 150000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 250000,
     "buildCost": 150000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 700000,
     "buildCost": 150000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "av-ibirapuera",
   "number": 4,
   "name": "Av. Ibirapuera",
   "kind": "PROPERTY",
   "price": 220000,
   "groupId": "vermelho",
   "position": 8,
   "levels": [
    {
     "name": "Terreno",
     "rent": 18000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 90000,
     "buildCost": 150000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 250000,
     "buildCost": 150000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 700000,
     "buildCost": 150000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "praca-da-se",
   "number": 5,
   "name": "Praça da Sé",
   "kind": "PROPERTY",
   "price": 200000,
   "groupId": "azul",
   "position": 11,
   "levels": [
    {
     "name": "Terreno",
     "rent": 16000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 80000,
     "buildCost": 100000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 220000,
     "buildCost": 100000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 600000,
     "buildCost": 100000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "rua-da-consolacao",
   "number": 6,
   "name": "Rua da Consolação",
   "kind": "PROPERTY",
   "price": 180000,
   "groupId": "azul",
   "position": 13,
   "levels": [
    {
     "name": "Terreno",
     "rent": 14000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 70000,
     "buildCost": 100000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 200000,
     "buildCost": 100000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 550000,
     "buildCost": 100000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "jardins",
   "number": 7,
   "name": "Jardins",
   "kind": "PROPERTY",
   "price": 400000,
   "groupId": "rosa",
   "position": 16,
   "levels": [
    {
     "name": "Terreno",
     "rent": 50000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 200000,
     "buildCost": 200000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 600000,
     "buildCost": 200000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 1400000,
     "buildCost": 200000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "higienopolis",
   "number": 8,
   "name": "Higienópolis",
   "kind": "PROPERTY",
   "price": 350000,
   "groupId": "rosa",
   "position": 15,
   "levels": [
    {
     "name": "Terreno",
     "rent": 35000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 175000,
     "buildCost": 200000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 500000,
     "buildCost": 200000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 1100000,
     "buildCost": 200000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "av-sao-joao",
   "number": 9,
   "name": "Av. São João",
   "kind": "PROPERTY",
   "price": 100000,
   "groupId": "roxo",
   "position": 17,
   "levels": [
    {
     "name": "Terreno",
     "rent": 6000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 30000,
     "buildCost": 50000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 90000,
     "buildCost": 50000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 270000,
     "buildCost": 50000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "av-ipiranga",
   "number": 10,
   "name": "Av. Ipiranga",
   "kind": "PROPERTY",
   "price": 120000,
   "groupId": "roxo",
   "position": 19,
   "levels": [
    {
     "name": "Terreno",
     "rent": 8000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 40000,
     "buildCost": 50000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 100000,
     "buildCost": 50000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 300000,
     "buildCost": 50000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "av-recife",
   "number": 11,
   "name": "Av. Recife",
   "kind": "PROPERTY",
   "price": 140000,
   "groupId": "verde-agua",
   "position": 25,
   "levels": [
    {
     "name": "Terreno",
     "rent": 10000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 50000,
     "buildCost": 100000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 150000,
     "buildCost": 100000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 450000,
     "buildCost": 100000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "ponte-do-guaiba",
   "number": 12,
   "name": "Ponte do Guaíba",
   "kind": "PROPERTY",
   "price": 140000,
   "groupId": "verde-agua",
   "position": 23,
   "levels": [
    {
     "name": "Terreno",
     "rent": 10000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 50000,
     "buildCost": 100000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 150000,
     "buildCost": 100000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 450000,
     "buildCost": 100000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "av-paulista",
   "number": 13,
   "name": "Av. Paulista",
   "kind": "PROPERTY",
   "price": 160000,
   "groupId": "verde-agua",
   "position": 24,
   "levels": [
    {
     "name": "Terreno",
     "rent": 12000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 60000,
     "buildCost": 100000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 180000,
     "buildCost": 100000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 500000,
     "buildCost": 100000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "praca-dos-tres-poderes",
   "number": 14,
   "name": "Praça dos Três Poderes",
   "kind": "PROPERTY",
   "price": 320000,
   "groupId": "laranja",
   "position": 28,
   "levels": [
    {
     "name": "Terreno",
     "rent": 28000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 150000,
     "buildCost": 200000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 450000,
     "buildCost": 200000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 1000000,
     "buildCost": 200000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "praca-castro-alves",
   "number": 15,
   "name": "Praça Castro Alves",
   "kind": "PROPERTY",
   "price": 300000,
   "groupId": "laranja",
   "position": 30,
   "levels": [
    {
     "name": "Terreno",
     "rent": 26000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 130000,
     "buildCost": 200000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 390000,
     "buildCost": 200000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 900000,
     "buildCost": 200000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "av-do-contorno",
   "number": 16,
   "name": "Av. do Contorno",
   "kind": "PROPERTY",
   "price": 300000,
   "groupId": "laranja",
   "position": 31,
   "levels": [
    {
     "name": "Terreno",
     "rent": 26000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 130000,
     "buildCost": 200000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 390000,
     "buildCost": 200000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 900000,
     "buildCost": 200000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "ponte-rio-niteroi",
   "number": 17,
   "name": "Ponte Rio-Niterói",
   "kind": "PROPERTY",
   "price": 280000,
   "groupId": "amarelo",
   "position": 32,
   "levels": [
    {
     "name": "Terreno",
     "rent": 26000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 130000,
     "buildCost": 150000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 360000,
     "buildCost": 150000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 850000,
     "buildCost": 150000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "marina-da-gloria",
   "number": 18,
   "name": "Marina da Glória",
   "kind": "PROPERTY",
   "price": 260000,
   "groupId": "amarelo",
   "position": 34,
   "levels": [
    {
     "name": "Terreno",
     "rent": 22000,
     "buildCost": 0,
     "kind": "NONE"
    },
    {
     "name": "Casa",
     "rent": 110000,
     "buildCost": 150000,
     "kind": "HOUSE"
    },
    {
     "name": "Hotel",
     "rent": 330000,
     "buildCost": 150000,
     "kind": "HOTEL"
    },
    {
     "name": "Shopping",
     "rent": 800000,
     "buildCost": 150000,
     "kind": "SHOPPING"
    }
   ]
  },
  {
   "id": "companhia-de-agua-e-saneamento",
   "number": 19,
   "name": "Companhia de Água e Saneamento",
   "kind": "COMPANY",
   "price": 200000,
   "groupId": "companhias",
   "position": 7,
   "diceMultipliers": [
    50000
   ]
  },
  {
   "id": "companhia-de-forca-e-luz",
   "number": 20,
   "name": "Companhia de Força e Luz",
   "kind": "COMPANY",
   "price": 200000,
   "groupId": "companhias",
   "position": 3,
   "diceMultipliers": [
    50000
   ]
  },
  {
   "id": "companhia-petrolifera",
   "number": 21,
   "name": "Companhia Petrolífera",
   "kind": "COMPANY",
   "price": 200000,
   "groupId": "companhias",
   "position": 12,
   "diceMultipliers": [
    50000
   ]
  },
  {
   "id": "companhia-de-mineracao",
   "number": 22,
   "name": "Companhia de Mineração",
   "kind": "COMPANY",
   "price": 200000,
   "groupId": "companhias",
   "position": 20,
   "diceMultipliers": [
    50000
   ]
  },
  {
   "id": "creditos-de-carbono",
   "number": 23,
   "name": "Créditos de Carbono",
   "kind": "COMPANY",
   "price": 150000,
   "groupId": "companhias",
   "position": 26,
   "diceMultipliers": [
    40000
   ]
  },
  {
   "id": "pontocom",
   "number": 24,
   "name": "Pontocom",
   "kind": "COMPANY",
   "price": 150000,
   "groupId": "companhias",
   "position": 33,
   "diceMultipliers": [
    40000
   ]
  }
 ],
 "spaces": [
  {
   "position": 0,
   "name": "Início",
   "kind": "START",
   "note": "Receba seu pró-labore"
  },
  {
   "position": 1,
   "name": "Av. Niemeyer",
   "kind": "PROPERTY",
   "deedId": "av-niemeyer"
  },
  {
   "position": 2,
   "name": "Sorte ou Revés",
   "kind": "LUCK",
   "note": "Tire uma carta"
  },
  {
   "position": 3,
   "name": "Companhia de Força e Luz",
   "kind": "PROPERTY",
   "deedId": "companhia-de-forca-e-luz"
  },
  {
   "position": 4,
   "name": "Av. Beira Mar",
   "kind": "PROPERTY",
   "deedId": "av-beira-mar"
  },
  {
   "position": 5,
   "name": "Sorte ou Revés",
   "kind": "LUCK",
   "note": "Tire uma carta"
  },
  {
   "position": 6,
   "name": "Rua Oscar Freire",
   "kind": "PROPERTY",
   "deedId": "rua-oscar-freire"
  },
  {
   "position": 7,
   "name": "Companhia de Água e Saneamento",
   "kind": "PROPERTY",
   "deedId": "companhia-de-agua-e-saneamento"
  },
  {
   "position": 8,
   "name": "Av. Ibirapuera",
   "kind": "PROPERTY",
   "deedId": "av-ibirapuera"
  },
  {
   "position": 9,
   "name": "Detenção / Visitas",
   "kind": "JAIL",
   "note": "Quem só para aqui está de visita"
  },
  {
   "position": 10,
   "name": "Sorte ou Revés",
   "kind": "LUCK",
   "note": "Tire uma carta"
  },
  {
   "position": 11,
   "name": "Praça da Sé",
   "kind": "PROPERTY",
   "deedId": "praca-da-se"
  },
  {
   "position": 12,
   "name": "Companhia Petrolífera",
   "kind": "PROPERTY",
   "deedId": "companhia-petrolifera"
  },
  {
   "position": 13,
   "name": "Rua da Consolação",
   "kind": "PROPERTY",
   "deedId": "rua-da-consolacao"
  },
  {
   "position": 14,
   "name": "Construtora",
   "kind": "BUILDER",
   "note": "Construa uma casa em uma propriedade de grupo completo"
  },
  {
   "position": 15,
   "name": "Higienópolis",
   "kind": "PROPERTY",
   "deedId": "higienopolis"
  },
  {
   "position": 16,
   "name": "Jardins",
   "kind": "PROPERTY",
   "deedId": "jardins"
  },
  {
   "position": 17,
   "name": "Av. São João",
   "kind": "PROPERTY",
   "deedId": "av-sao-joao"
  },
  {
   "position": 18,
   "name": "Feriado",
   "kind": "HOLIDAY",
   "note": "Fique uma jogada parado"
  },
  {
   "position": 19,
   "name": "Av. Ipiranga",
   "kind": "PROPERTY",
   "deedId": "av-ipiranga"
  },
  {
   "position": 20,
   "name": "Companhia de Mineração",
   "kind": "PROPERTY",
   "deedId": "companhia-de-mineracao"
  },
  {
   "position": 21,
   "name": "Compra livre",
   "kind": "FREE_BUY",
   "note": "Compre qualquer terreno livre"
  },
  {
   "position": 22,
   "name": "Sorte ou Revés",
   "kind": "LUCK",
   "note": "Tire uma carta"
  },
  {
   "position": 23,
   "name": "Ponte do Guaíba",
   "kind": "PROPERTY",
   "deedId": "ponte-do-guaiba"
  },
  {
   "position": 24,
   "name": "Av. Paulista",
   "kind": "PROPERTY",
   "deedId": "av-paulista"
  },
  {
   "position": 25,
   "name": "Av. Recife",
   "kind": "PROPERTY",
   "deedId": "av-recife"
  },
  {
   "position": 26,
   "name": "Créditos de Carbono",
   "kind": "PROPERTY",
   "deedId": "creditos-de-carbono"
  },
  {
   "position": 27,
   "name": "Camburão",
   "kind": "GO_TO_JAIL",
   "note": "Vá para a Detenção"
  },
  {
   "position": 28,
   "name": "Praça dos Três Poderes",
   "kind": "PROPERTY",
   "deedId": "praca-dos-tres-poderes"
  },
  {
   "position": 29,
   "name": "Sorte ou Revés",
   "kind": "LUCK",
   "note": "Tire uma carta"
  },
  {
   "position": 30,
   "name": "Praça Castro Alves",
   "kind": "PROPERTY",
   "deedId": "praca-castro-alves"
  },
  {
   "position": 31,
   "name": "Av. do Contorno",
   "kind": "PROPERTY",
   "deedId": "av-do-contorno"
  },
  {
   "position": 32,
   "name": "Ponte Rio-Niterói",
   "kind": "PROPERTY",
   "deedId": "ponte-rio-niteroi"
  },
  {
   "position": 33,
   "name": "Pontocom",
   "kind": "PROPERTY",
   "deedId": "pontocom"
  },
  {
   "position": 34,
   "name": "Marina da Glória",
   "kind": "PROPERTY",
   "deedId": "marina-da-gloria"
  },
  {
   "position": 35,
   "name": "Sorte ou Revés",
   "kind": "LUCK",
   "note": "Tire uma carta"
  }
 ],
 "cards": [
  {
   "number": 1,
   "kind": "REVES",
   "text": "Sua empresa foi multada por poluir demais.",
   "effect": {
    "t": "pay",
    "amount": 200000
   }
  },
  {
   "number": 2,
   "kind": "SORTE",
   "text": "O dia do seu casamento chegou. Receba os presentes.",
   "effect": {
    "t": "receiveFromEach",
    "amount": 50000
   }
  },
  {
   "number": 3,
   "kind": "REVES",
   "text": "Reformou sua casa.",
   "effect": {
    "t": "pay",
    "amount": 50000
   }
  },
  {
   "number": 4,
   "kind": "SORTE",
   "text": "Seu livro será publicado por uma grande editora.",
   "effect": {
    "t": "receive",
    "amount": 50000
   }
  },
  {
   "number": 5,
   "kind": "SORTE",
   "text": "Habeas Corpus. Utilize este cartão para se livrar da Detenção quando necessário. Você também pode negociar a venda deste cartão para outro jogador.",
   "effect": {
    "t": "habeasCorpus"
   }
  },
  {
   "number": 6,
   "kind": "REVES",
   "text": "Entre no camburão e vá para a Detenção (e sem reclamar!).",
   "effect": {
    "t": "goToJail"
   }
  },
  {
   "number": 7,
   "kind": "SORTE",
   "text": "Vá até o Início e...",
   "effect": {
    "t": "goToStartAndReceive",
    "amount": 200000
   }
  },
  {
   "number": 8,
   "kind": "SORTE",
   "text": "Suas ações na Bolsa de Valores estão em alta.",
   "effect": {
    "t": "receive",
    "amount": 100000
   }
  },
  {
   "number": 9,
   "kind": "REVES",
   "text": "Você vai começar um curso de MBA e ganhou um bom desconto para pagamento à vista.",
   "effect": {
    "t": "pay",
    "amount": 20000
   }
  },
  {
   "number": 10,
   "kind": "REVES",
   "text": "Férias no campo com toda a família!",
   "effect": {
    "t": "pay",
    "amount": 20000
   }
  },
  {
   "number": 11,
   "kind": "SORTE",
   "text": "Recebeu o prêmio de \"Profissional do Ano\" e ganhou um carro.",
   "effect": {
    "t": "receive",
    "amount": 10000
   }
  },
  {
   "number": 12,
   "kind": "SORTE",
   "text": "Jogue os dados novamente e avance seu peão.",
   "effect": {
    "t": "rollAgain"
   }
  },
  {
   "number": 13,
   "kind": "SORTE",
   "text": "Compra livre. Apresente este cartão a um jogador para comprar uma propriedade SEM construções pelo valor indicado no tabuleiro. O jogador é obrigado a aceitar. Utilize em qualquer momento do jogo. Este cartão não pode ser negociado.",
   "effect": {
    "t": "compraLivre"
   }
  },
  {
   "number": 14,
   "kind": "REVES",
   "text": "Sua empresa irá patrocinar uma expedição à Antártida.",
   "effect": {
    "t": "pay",
    "amount": 50000
   }
  },
  {
   "number": 15,
   "kind": "SORTE",
   "text": "Vendeu parte da sua empresa para um investidor.",
   "effect": {
    "t": "receive",
    "amount": 75000
   }
  },
  {
   "number": 16,
   "kind": "SORTE",
   "text": "Apostou no cavalo azarão vencedor do Grande Prêmio Brasil.",
   "effect": {
    "t": "receive",
    "amount": 100000
   }
  },
  {
   "number": 17,
   "kind": "REVES",
   "text": "A falta de chuvas prejudicou a colheita.",
   "effect": {
    "t": "pay",
    "amount": 45000
   }
  },
  {
   "number": 18,
   "kind": "SORTE",
   "text": "Recebeu uma herança inesperada.",
   "effect": {
    "t": "receive",
    "amount": 75000
   }
  },
  {
   "number": 19,
   "kind": "REVES",
   "text": "Seu filho decidiu fazer intercâmbio.",
   "effect": {
    "t": "pay",
    "amount": 20000
   }
  },
  {
   "number": 20,
   "kind": "SORTE",
   "text": "Sua casa será desapropriada para a construção do metrô. Ganhará uma gorda indenização.",
   "effect": {
    "t": "receive",
    "amount": 60000
   }
  },
  {
   "number": 21,
   "kind": "SORTE",
   "text": "Venceu licitação para uma grande obra.",
   "effect": {
    "t": "receive",
    "amount": 150000
   }
  },
  {
   "number": 22,
   "kind": "SORTE",
   "text": "Seu iate afundou, mas você tinha seguro!",
   "effect": {
    "t": "receive",
    "amount": 25000
   }
  },
  {
   "number": 23,
   "kind": "REVES",
   "text": "Seus funcionários entraram em greve, trazendo grandes prejuízos para a produção.",
   "effect": {
    "t": "pay",
    "amount": 30000
   }
  },
  {
   "number": 24,
   "kind": "REVES",
   "text": "Comprou obra de arte falsificada.",
   "effect": {
    "t": "pay",
    "amount": 22000
   }
  },
  {
   "number": 25,
   "kind": "SORTE_OU_REVES",
   "text": "Se tirou nº par na soma dos dados, receba $ 100.000. Se tirou nº ímpar na soma dos dados, pague $ 100.000.",
   "effect": {
    "t": "evenOdd",
    "amount": 100000
   }
  },
  {
   "number": 26,
   "kind": "REVES",
   "text": "Seu jatinho precisa de manutenção.",
   "effect": {
    "t": "pay",
    "amount": 9000
   }
  },
  {
   "number": 27,
   "kind": "REVES",
   "text": "Renovou a frota de carros da sua empresa.",
   "effect": {
    "t": "pay",
    "amount": 100000
   }
  },
  {
   "number": 28,
   "kind": "SORTE",
   "text": "Ganhou sozinho na loteria!",
   "effect": {
    "t": "receive",
    "amount": 80000
   }
  },
  {
   "number": 29,
   "kind": "REVES",
   "text": "Atualizou os computadores de sua empresa.",
   "effect": {
    "t": "pay",
    "amount": 30000
   }
  },
  {
   "number": 30,
   "kind": "REVES",
   "text": "Um navio afundou com suas mercadorias e não tinha seguro.",
   "effect": {
    "t": "pay",
    "amount": 40000
   }
  },
  {
   "number": 31,
   "kind": "REVES",
   "text": "Produção de leite de suas fazendas ficou abaixo da expectativa e terá de arcar com os prejuízos.",
   "effect": {
    "t": "pay",
    "amount": 60000
   }
  },
  {
   "number": 32,
   "kind": "SORTE",
   "text": "Tirou 1º lugar no torneio de golfe.",
   "effect": {
    "t": "receive",
    "amount": 100000
   }
  }
 ],
 "startMoney": 2558000,
 "salary": 200000,
 "bail": 50000,
 "maxJailRounds": 3,
 "doubleRentOnFullGroup": false
}

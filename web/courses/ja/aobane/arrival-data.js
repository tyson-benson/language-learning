const arrivals = [
  {
    "id": "B01-01",
    "title": "Meet Ren",
    "goal": "Pick out Ren’s name at the station and greet him with your own.",
    "coach": "The man by the bus map says こんにちは (hello). The final は sounds like “wa” here. Listen for the name in the gap between the greeting and です.",
    "pattern": [
      "こんにちは",
      "レン",
      "です"
    ],
    "lines": [
      {
        "speaker": "ren",
        "ja": "こんにちは。レンです。",
        "reading": "こんにちは。れんです。",
        "en": "Hello. I’m Ren.",
        "roman": "Konnichiwa. Ren desu.",
        "clip": "intro-0"
      },
      {
        "speaker": "ren",
        "ja": "お名前は？",
        "reading": "おなまえは？",
        "en": "And your name?",
        "roman": "Onamae wa?",
        "clip": "intro-11"
      }
    ],
    "read": {
      "prompt": "The station map lists your helper as レン. Which badge matches?",
      "options": [
        "エミ",
        "レン",
        "ルン"
      ],
      "answer": 1,
      "why": "レン starts with レ. Look for the angled stroke, then ン. ル has an extra stroke."
    },
    "listen": {
      "line": 0,
      "prompt": "What does the man at the bus map tell you?",
      "options": [
        "His name is Ren.",
        "He wants your name.",
        "His name is Emi."
      ],
      "answer": 0,
      "why": "After こんにちは, he says レンです. He is introducing himself."
    },
    "speak": {
      "prompt": "Stand in front of the map. Greet Ren and put your name in the space where he said レン.",
      "model": 0,
      "check": "Did you say こんにちは, pause briefly, then give your own name followed by です?"
    },
    "cards": [
      {
        "prompt": "You’re wearing Ren’s badge. Say hello and introduce yourself.",
        "line": 0
      }
    ]
  },
  {
    "id": "B01-02",
    "title": "Five vowels",
    "goal": "Match five short sounds to あ, い, う, え and お.",
    "coach": "Ren traces five kana on the back of a ticket. Give each one a single tap. For え, keep the sound steady. For お, round your lips a little and stop before the vowel glides away.",
    "pattern": [
      "あ",
      "い",
      "う",
      "え",
      "お"
    ],
    "lines": [
      {
        "speaker": "ren",
        "ja": "あ",
        "reading": "あ",
        "en": "The vowel a.",
        "roman": "a",
        "clip": "intro-vowel-0"
      },
      {
        "speaker": "ren",
        "ja": "い",
        "reading": "い",
        "en": "The vowel i.",
        "roman": "i",
        "clip": "intro-vowel-1"
      },
      {
        "speaker": "ren",
        "ja": "う",
        "reading": "う",
        "en": "The vowel u.",
        "roman": "u",
        "clip": "intro-vowel-2"
      },
      {
        "speaker": "ren",
        "ja": "え",
        "reading": "え",
        "en": "The vowel e.",
        "roman": "e",
        "clip": "intro-vowel-3"
      },
      {
        "speaker": "ren",
        "ja": "お",
        "reading": "お",
        "en": "The vowel o.",
        "roman": "o",
        "clip": "intro-vowel-4"
      }
    ],
    "read": {
      "prompt": "The ticket reads あ い う □ お. What goes in the blank?",
      "options": [
        "あ",
        "い",
        "え"
      ],
      "answer": 2,
      "why": "The five vowels in order are あ (a), い (i), う (u), え (e) and お (o). The fourth is え."
    },
    "listen": {
      "line": 3,
      "prompt": "Which kana matches the sound on this ticket?",
      "options": [
        "い",
        "え",
        "お"
      ],
      "answer": 1,
      "why": "え is the first sound in Emi. Play い and え in either order to hear how the position of your tongue changes."
    },
    "speak": {
      "prompt": "Point to each kana and say it once. Mix up the order and try again. Finish with just え, the sound at the start of Emi.",
      "model": 3,
      "check": "Did each vowel take one tap? Compare your last え with Ren’s and try it again without looking."
    },
    "cards": [
      {
        "prompt": "Say the first vowel in Emi’s name. Picture its kana.",
        "line": 3
      },
      {
        "prompt": "Say the final vowel in the sequence あ い う え □.",
        "line": 4
      }
    ]
  },
  {
    "id": "B01-03",
    "title": "Two beats",
    "goal": "Hear both beats in Ren and Emi, then introduce Ren to someone.",
    "coach": "Tap れ・ん and え・み. The ん in れん gets a whole beat. Hold that nasal sound for the second tap without adding a vowel. Emi uses さん after someone else’s name.",
    "pattern": [
      "れ",
      "ん",
      "え",
      "み"
    ],
    "lines": [
      {
        "speaker": "ren",
        "ja": "レンです。",
        "reading": "れんです。",
        "en": "I’m Ren.",
        "roman": "Ren desu.",
        "clip": "intro-6"
      },
      {
        "speaker": "emi",
        "ja": "えみです。",
        "reading": "えみです。",
        "en": "I’m Emi.",
        "roman": "Emi desu.",
        "clip": "intro-7"
      },
      {
        "speaker": "emi",
        "ja": "こちらはレンさんです。",
        "reading": "こちらはれんさんです。",
        "en": "This is Ren.",
        "roman": "Kochira wa Ren-san desu.",
        "clip": "intro-8"
      }
    ],
    "read": {
      "prompt": "Which name has ん on its second beat?",
      "options": [
        "れん",
        "えみ",
        "はる"
      ],
      "answer": 0,
      "why": "Read the marks one at a time. れ + ん is Ren, え + み is Emi and は + る is Haru."
    },
    "listen": {
      "line": 1,
      "prompt": "A second person sets down a tray of coffee. Which badge belongs to the speaker?",
      "options": [
        "はる",
        "れん",
        "えみ"
      ],
      "answer": 2,
      "why": "The opening vowel is え. The next beat is み. Together they make えみ."
    },
    "speak": {
      "prompt": "Someone joins you at the map. Point Ren out to them with こちらは… (“This is…”). Give his name two taps.",
      "model": 2,
      "check": "Could you hear both れ and ん before さん? Use さん for Ren and leave it off your own name."
    },
    "cards": [
      {
        "prompt": "Introduce Ren to another person at the desk.",
        "line": 2
      },
      {
        "prompt": "Take off the name tag and introduce yourself as Emi, just the name and です.",
        "line": 1
      }
    ]
  },
  {
    "id": "B01-04",
    "title": "A second voice",
    "goal": "Recognise a greeting even when a different person says it.",
    "coach": "Emi greets you from behind a tray of coffees. Answer as soon as you hear her greeting. Ren’s and Emi’s introductions share the same opening and ending, which leaves just the name to listen for.",
    "pattern": [
      "こんにちは",
      "えみ",
      "です"
    ],
    "lines": [
      {
        "speaker": "emi",
        "ja": "こんにちは。",
        "reading": "こんにちは。",
        "en": "Hello.",
        "roman": "Konnichiwa.",
        "clip": "intro-10"
      },
      {
        "speaker": "emi",
        "ja": "こんにちは。えみです。",
        "reading": "こんにちは。えみです。",
        "en": "Hello. I’m Emi.",
        "roman": "Konnichiwa. Emi desu.",
        "clip": "intro-9"
      },
      {
        "speaker": "ren",
        "ja": "こんにちは。レンです。",
        "reading": "こんにちは。れんです。",
        "en": "Hello. I’m Ren.",
        "roman": "Konnichiwa. Ren desu.",
        "clip": "intro-0"
      }
    ],
    "read": {
      "prompt": "Which part of こんにちは。えみです。 would you replace to give your own name?",
      "options": [
        "こんにちは",
        "えみ",
        "です"
      ],
      "answer": 1,
      "why": "Keep the greeting and です. Replace just えみ with your name."
    },
    "listen": {
      "line": 0,
      "prompt": "Does Emi give you her name in this short clip?",
      "options": [
        "Yes, she says Ren.",
        "Yes, she says Emi.",
        "She only says hello."
      ],
      "answer": 2,
      "why": "She stops after こんにちは. There is no name or です this time. A greeting back is enough."
    },
    "speak": {
      "prompt": "Replay Emi’s short hello. Answer immediately with a greeting, then tell her your name.",
      "model": 1,
      "check": "Did you return the greeting before looking at the text? Check that your own name came before です."
    },
    "cards": [
      {
        "prompt": "Return a daytime greeting without adding your name.",
        "line": 0
      },
      {
        "prompt": "Wear Emi’s badge. Greet a visitor and introduce yourself.",
        "line": 1
      }
    ]
  },
  {
    "id": "B01-05",
    "title": "Names in print",
    "goal": "Match hiragana and katakana versions of the same name.",
    "coach": "The desk list is handwritten in hiragana and the badges are printed in katakana. れん and レン both sound like Ren. Likewise, えみ and エミ both say Emi. A final か turns the name check into a question.",
    "pattern": [
      "れん",
      "レン",
      "えみ",
      "エミ"
    ],
    "lines": [
      {
        "speaker": "emi",
        "ja": "レンさんですか。",
        "reading": "れんさんですか。",
        "en": "Are you Ren?",
        "roman": "Ren-san desu ka?",
        "clip": "intro-14"
      },
      {
        "speaker": "ren",
        "ja": "はい、そうです。",
        "reading": "はい、そうです。",
        "en": "Yes, that’s right.",
        "roman": "Hai, sō desu.",
        "clip": "intro-15"
      },
      {
        "speaker": "ren",
        "ja": "レンです。",
        "reading": "れんです。",
        "en": "I’m Ren.",
        "roman": "Ren desu.",
        "clip": "intro-6"
      }
    ],
    "read": {
      "prompt": "The list says えみ and れん. You have already handed out エミ. Which badge is still on the desk?",
      "options": [
        "エン",
        "レン",
        "レミ"
      ],
      "answer": 1,
      "why": "エミ matches えみ. The remaining name れん is written レン on the other badge."
    },
    "listen": {
      "line": 0,
      "prompt": "Which name is Emi checking?",
      "options": [
        "れん",
        "えみ",
        "はる"
      ],
      "answer": 0,
      "why": "She asks レンさんですか. レン and れん are two ways of writing the same name."
    },
    "speak": {
      "prompt": "Someone has left a badge behind. Ask the man by the map whether he is Ren. If he says はい、そうです, hand it over.",
      "model": 0,
      "check": "Did you include さん after the name and finish with ですか so the listener could answer?"
    },
    "cards": [
      {
        "prompt": "Check politely whether someone is Ren.",
        "line": 0
      },
      {
        "prompt": "You are Ren. Confirm that the other person has the right name.",
        "line": 1
      }
    ]
  },
  {
    "id": "B01-06",
    "title": "Listen across noise",
    "goal": "Recover a name when the station gets noisy.",
    "coach": "A bus pulls up as Ren introduces himself. Compare the greeting in quiet and with station noise. If you lose the name, ask for another try with もう一度お願いします. Listen again for the two beats before です.",
    "pattern": [
      "すみません",
      "もう一度",
      "お願いします"
    ],
    "lines": [
      {
        "speaker": "ren",
        "ja": "こんにちは。レンです。",
        "reading": "こんにちは。れんです。",
        "en": "Hello. I’m Ren.",
        "roman": "Konnichiwa. Ren desu.",
        "clip": "intro-0"
      },
      {
        "speaker": "emi",
        "ja": "すみません。もう一度お願いします。",
        "reading": "すみません。もういちどおねがいします。",
        "en": "Sorry. Could you say that again, please?",
        "roman": "Sumimasen. Mō ichido onegai shimasu.",
        "clip": "intro-12"
      },
      {
        "speaker": "ren",
        "ja": "はい、レンです。",
        "reading": "はい、れんです。",
        "en": "Yes, I’m Ren.",
        "roman": "Hai, Ren desu.",
        "clip": "intro-13"
      }
    ],
    "read": {
      "prompt": "Which part of すみません。もう一度お願いします。 asks for “one more time”?",
      "options": [
        "お願いします",
        "すみません",
        "もう一度"
      ],
      "answer": 2,
      "why": "もう一度 (もういちど) means “one more time”. すみません gets attention or apologises, and お願いします makes the request polite."
    },
    "listen": {
      "line": 0,
      "prompt": "Which badge would you hand over after hearing the introduction?",
      "options": [
        "エミ",
        "レン",
        "ハル"
      ],
      "answer": 1,
      "why": "The speaker says レンです. If the sound was hard to catch, compare it with the shorter reply はい、レンです."
    },
    "speak": {
      "prompt": "The bus engine covers the name. Ask politely for a repeat, then play the shorter reply and say the name you hear.",
      "model": 1,
      "check": "Did you say もういちど in full before おねがいします? After the repeat, could you pick out レン?"
    },
    "cards": [
      {
        "prompt": "You missed a name. Apologise briefly and ask to hear it again.",
        "line": 1
      }
    ]
  },
  {
    "id": "B01-07",
    "title": "Swap roles",
    "goal": "Ask for a name and respond when it is your turn.",
    "coach": "Ren has a stack of badges and the guest list. お名前は？ (おなまえは) is a short way to invite someone to give their name. The last は sounds like “wa”. Listen for a lift at the end.",
    "pattern": [
      "お名前",
      "は"
    ],
    "lines": [
      {
        "speaker": "ren",
        "ja": "お名前は？",
        "reading": "おなまえは？",
        "en": "And your name?",
        "roman": "Onamae wa?",
        "clip": "intro-11"
      },
      {
        "speaker": "emi",
        "ja": "えみです。",
        "reading": "えみです。",
        "en": "I’m Emi.",
        "roman": "Emi desu.",
        "clip": "intro-7"
      },
      {
        "speaker": "emi",
        "ja": "レンさんですか。",
        "reading": "れんさんですか。",
        "en": "Are you Ren?",
        "roman": "Ren-san desu ka?",
        "clip": "intro-14"
      },
      {
        "speaker": "ren",
        "ja": "はい、そうです。",
        "reading": "はい、そうです。",
        "en": "Yes, that’s right.",
        "roman": "Hai, sō desu.",
        "clip": "intro-15"
      }
    ],
    "read": {
      "prompt": "Which line would the person handing out badges use to ask an unfamiliar visitor for their name?",
      "options": [
        "お名前は？",
        "えみです。",
        "はい、そうです。"
      ],
      "answer": 0,
      "why": "お名前 means “name” in a polite question. えみです gives a name, and はい、そうです confirms one."
    },
    "listen": {
      "line": 3,
      "prompt": "Emi has just asked レンさんですか. What action follows this answer?",
      "options": [
        "Ask him to repeat.",
        "Look for Emi’s badge.",
        "Give him the レン badge."
      ],
      "answer": 2,
      "why": "はい、そうです confirms that the person is Ren. The answer makes sense because you know which name Emi just checked."
    },
    "speak": {
      "prompt": "Take the desk first and ask for a visitor’s name. Play Emi’s answer and point to her badge. Swap roles, listen to Ren’s question and give your real name.",
      "model": 0,
      "check": "Could you ask お名前は？ as the helper and then give your own name with です as the visitor?"
    },
    "cards": [
      {
        "prompt": "You are handing out badges. Ask the next visitor for their name.",
        "line": 0
      }
    ]
  },
  {
    "id": "B01-08",
    "title": "Arrivals desk",
    "goal": "Greet a new helper, introduce yourself and point out Ren.",
    "coach": "Haru joins the welcome desk with a radio microphone. He needs Ren for a short interview. In レンさんはどなたですか, the name comes first. どなた asks politely who someone is.",
    "pattern": [
      "こちら",
      "は",
      "レンさん",
      "です"
    ],
    "lines": [
      {
        "speaker": "haru",
        "ja": "こんにちは。はるです。",
        "reading": "こんにちは。はるです。",
        "en": "Hello. I’m Haru.",
        "roman": "Konnichiwa. Haru desu.",
        "clip": "intro-16"
      },
      {
        "speaker": "haru",
        "ja": "レンさんはどなたですか。",
        "reading": "れんさんはどなたですか。",
        "en": "Which person is Ren?",
        "roman": "Ren-san wa donata desu ka?",
        "clip": "intro-17"
      },
      {
        "speaker": "emi",
        "ja": "こちらはレンさんです。",
        "reading": "こちらはれんさんです。",
        "en": "This is Ren.",
        "roman": "Kochira wa Ren-san desu.",
        "clip": "intro-8"
      },
      {
        "speaker": "ren",
        "ja": "こんにちは。レンです。",
        "reading": "こんにちは。れんです。",
        "en": "Hello. I’m Ren.",
        "roman": "Konnichiwa. Ren desu.",
        "clip": "intro-0"
      },
      {
        "speaker": "ren",
        "ja": "え",
        "reading": "え",
        "en": "The vowel e.",
        "roman": "e",
        "clip": "intro-vowel-3"
      }
    ],
    "read": {
      "prompt": "The radio crew’s note says れん. Which badge should you point to?",
      "options": [
        "ハル",
        "エミ",
        "レン"
      ],
      "answer": 2,
      "why": "れん and レン both identify Ren. はる matches ハル, and えみ matches エミ."
    },
    "listen": {
      "line": 1,
      "prompt": "Haru has already introduced himself. What does he need from you now?",
      "options": [
        "He wants you to repeat your own name.",
        "He wants you to point out Ren.",
        "He wants to meet Emi."
      ],
      "answer": 1,
      "why": "レンさん is the person he is asking about. どなたですか asks “who is it?” Introduce Ren with こちらはレンさんです."
    },
    "speak": {
      "prompt": "Greet Haru, give your own name, then point out Ren. After the exchange, go back to the five vowels and say the one that begins Emi’s name from memory.",
      "model": 2,
      "check": "Did you greet Haru, use your own name without さん and introduce Ren with さん? After that, could you recall え?"
    },
    "cards": [
      {
        "prompt": "Haru wants to interview Ren. Ask politely which person is Ren.",
        "line": 1
      }
    ]
  }
]

// Revisit the desk recordings in the context of a live interview.
arrivals.push({
  id:'B01-09', title:'The badge mix-up',
  goal:'Match Haru’s guest list to a badge and introduce Ren on air.',
  lines:[16,17,8,0,13,14].map(n=>arrivals.flatMap(s=>s.lines).find(l=>l.clip==='intro-'+n)),
  cards:[
    {prompt:'Introduce yourself as Haru at the microphone.',line:0},
    {prompt:'You’re Ren. Confirm your name for the recording.',line:4}
  ]
})

// First encounter in each specialist track.
scenes.push(...[
  {
    "ref": "FB01",
    "ep": 1,
    "min": 5,
    "icon": "screen",
    "title": "Two new names in the chat",
    "title2": "A name beside a drawing",
    "role": "Match two voices to their chat names and introduce yourself.",
    "about": "A drawing of a train in the clouds appears in the media club chat. Its artist opens the microphone to say hello.",
    "phrase": "はじめまして。なおです。",
    "ruby": "はじめまして。なおです。",
    "phon": "はじめまして。なおです。",
    "romaji": "Hajimemashite. Nao desu.",
    "meaning": "Nice to meet you. I’m Nao.",
    "notice": "はじめまして is a first meeting greeting. Listen for the name before です. Tap twice for なお (na · o) and three times for そうた (so · o · ta).",
    "read": {
      "q": "Which name belongs to the artist?",
      "context": "The artist introduces herself as Nao. Pick her name in the member list.",
      "opts": [
        "そうた",
        "なお",
        "れん"
      ],
      "ja": true,
      "correct": 1,
      "hint": "Look for な (na), followed by お (o).",
      "explain": "なお is Nao. The order matters. Her name begins with な and ends with お."
    },
    "listen": {
      "q": "Whose microphone came on next?",
      "context": "A second member shares a screenshot and says hello. Listen for the name just before です.",
      "opts": [
        "Ren (レン)",
        "Nao (なお)",
        "Sōta (そうた)"
      ],
      "correct": 2,
      "hint": "Listen for a long “o” followed by “ta”.",
      "explain": "そうた is Sōta. The う gives the “o” an extra beat. His name takes three beats.",
      "jp": "はじめまして。そうたです。",
      "voice": "はじめまして。そうたです。"
    },
    "speak": "You have just joined the club. Use はじめまして and give a name. Try Ren’s name, or use your own.",
    "answer": "はじめまして。レンです。",
    "reply": "レンさん、ゲームは好きですか。",
    "follow": "Nao asks if you like games. You do. Start with はい (yes) and use ゲームが好きです (I like games).",
    "last": "はい、ゲームが好きです。",
    "lastEn": "Yes, I like games.",
    "criteria": [
      "Greeted the group for a first meeting",
      "Gave a name before です",
      "Answered Nao’s question about games"
    ],
    "cards": [
      [
        "Introduce yourself as Nao to a new club member.",
        "はじめまして。なおです。",
        "はじめまして。なおです。"
      ],
      [
        "Greet the club for the first time as Sōta.",
        "はじめまして。そうたです。",
        "はじめまして。そうたです。"
      ],
      [
        "Say yes and tell Nao you like games.",
        "はい、ゲームが好きです。",
        "はい、ゲームが好きです。"
      ]
    ]
  },
  {
    "ref": "SB01",
    "ep": 1,
    "min": 5,
    "icon": "ridge",
    "title": "The first hello",
    "title2": "Meet the host",
    "role": "Recognise Mori’s badge and return a business greeting.",
    "about": "A winter travel meetup is about to start. You have time for a short introduction to the lodge owner before the doors close.",
    "phrase": "はじめまして。森です。",
    "ruby": "はじめまして。<ruby>森<rt>もり</rt></ruby>です。",
    "phon": "はじめまして。もりです。",
    "romaji": "Hajimemashite. Mori desu.",
    "meaning": "Nice to meet you. I’m Mori.",
    "notice": "森 is the surname Mori. Tap も・り as two even beats. To introduce yourself, put your own name before です or the more formal と申します (ともうします).",
    "read": {
      "q": "Which badge should you look for?",
      "context": "You want to meet the lodge owner, Mori. Use the small kana guide on each badge.",
      "opts": [
        "森（もり）",
        "小野（おの）",
        "石井（いしい）"
      ],
      "ja": true,
      "correct": 0,
      "hint": "Mori begins with も and ends with り.",
      "explain": "森（もり）is Mori. The other badges belong to Ono and Ishii."
    },
    "listen": {
      "q": "Who gives the second greeting?",
      "context": "The person beside the lodge owner introduces themselves. Listen for the two beats before です.",
      "opts": [
        "Mori (もり)",
        "Ono (おの)",
        "Ishii (いしい)"
      ],
      "correct": 1,
      "hint": "The name starts with お (o).",
      "explain": "小野 is read おの, Ono. Listen again for the pause between はじめまして and the name.",
      "jp": "はじめまして。小野です。",
      "voice": "はじめまして。おのです。"
    },
    "speak": "Take Ono’s place. Greet Mori and introduce yourself formally as Ono. Try おの followed by ともうします. You can also use your own name.",
    "answer": "はじめまして。小野と申します。",
    "reply": "小野さん、よろしくお願いします。",
    "follow": "Mori says よろしくお願いします, a friendly way to open a working relationship. Return it with こちらこそ (likewise) at the start.",
    "last": "こちらこそ、よろしくお願いします。",
    "lastEn": "Likewise, it’s a pleasure to meet you.",
    "criteria": [
      "Greeted Mori politely",
      "Gave a name in a short introduction",
      "Returned Mori’s greeting before the session began"
    ],
    "cards": [
      [
        "Introduce yourself as Mori for the first time.",
        "はじめまして。森です。",
        "はじめまして。もりです。"
      ],
      [
        "Give a formal first greeting as Ono.",
        "はじめまして。小野と申します。",
        "はじめまして。おのと申します。"
      ],
      [
        "Return よろしくお願いします with “likewise”.",
        "こちらこそ、よろしくお願いします。",
        "こちらこそ、よろしくお願いします。"
      ]
    ]
  },
  {
    "ref": "LB01",
    "ep": 1,
    "min": 5,
    "icon": "heart",
    "title": "The seat by the window",
    "title2": "One chair left",
    "role": "Ask to sit down, then notice the sketch Aki is making.",
    "about": "Emi’s café is full. Ren spots an empty chair beside Aki at the window. She looks up from the back of a receipt.",
    "phrase": "こんにちは。ここ、いいですか。",
    "ruby": "こんにちは。ここ、いいですか。",
    "phon": "こんにちは。ここ、いいですか。",
    "romaji": "Konnichiwa. Koko, ii desu ka?",
    "meaning": "Hello. May I sit here?",
    "notice": "ここ means “here”. Pointing to the chair makes ここ、いいですか a natural way to ask if you can sit there. Pause and give Aki time to answer.",
    "read": {
      "q": "Which cup is Aki’s?",
      "context": "You are Ren (レン). The person by the window is Aki (あき). Find her name on the lid before passing her the drink.",
      "opts": [
        "えみ",
        "レン",
        "あき"
      ],
      "ja": true,
      "correct": 2,
      "hint": "Look for あ (a) followed by き (ki).",
      "explain": "あき is Aki. レン is Ren and えみ is Emi, the café owner."
    },
    "listen": {
      "q": "What does Aki invite Ren to do first?",
      "context": "You ask if the seat is free. Listen to the first part of the reply before Aki notices something outside.",
      "opts": [
        "Take the seat.",
        "Wait for a friend.",
        "Get on the bus."
      ],
      "correct": 0,
      "hint": "はい means yes. どうぞ can mean “go ahead”.",
      "explain": "はい、どうぞ gives Ren permission to sit. Aki then says the bus has arrived. She is pointing it out through the window.",
      "jp": "はい、どうぞ。あ、バスが来ましたよ。",
      "voice": "はい、どうぞ。あ、バスが来ましたよ。"
    },
    "speak": "As Ren, ask to sit in the spare chair using the opening line. After Aki agrees, you see the bus in her sketch. For your recorded turn, say “Oh, that’s a drawing of that bus!” Use あのバス (that bus) and 絵（え, drawing）.",
    "answer": "あ、あのバスの絵ですね。",
    "reply": "はい。これ、どうぞ。",
    "follow": "Aki holds out the sketch. This time これ、どうぞ means “Here, this is for you.” Accept it and thank her politely.",
    "last": "ありがとうございます。",
    "lastEn": "Thank you very much.",
    "criteria": [
      "Asked before sitting down",
      "Noticed Aki’s drawing of the bus",
      "Thanked Aki when she offered the sketch"
    ],
    "cards": [
      [
        "Say hello and ask if you can sit here.",
        "こんにちは。ここ、いいですか。",
        "こんにちは。ここ、いいですか。"
      ],
      [
        "Notice that the drawing shows that bus.",
        "あ、あのバスの絵ですね。",
        "あ、あのバスの絵ですね。"
      ],
      [
        "As Aki, confirm it and offer the sketch to Ren.",
        "はい。これ、どうぞ。",
        "はい。これ、どうぞ。"
      ]
    ]
  }
])

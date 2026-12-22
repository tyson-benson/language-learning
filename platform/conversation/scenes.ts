export interface Reply {
  id: string
  ja: string
  reading: string
  en: string
  to: string
  alternatives?: readonly string[]
  repair?: string
}

export interface Turn {
  prompt: string
  partner?: {clip: string; name: string; ja: string; reading: string; en: string}
  hint?: string
  replies?: readonly Reply[]
}

export interface Scene {
  id: 'bus' | 'lodge'
  title: string
  context: string
  register: string
  turns: Readonly<Record<string,Turn>>
}

// Keep each partner's text and cast tied to a single existing performance.
// Responses are authored options. Unrecognised free text is never marked wrong.
const enquire: Reply = {
  id:'aobane', ja:'すみません。青羽行きですか。', reading:'すみません。あおばねゆきですか。',
  en:'Excuse me, is this bound for Aobane?', to:'point',
  alternatives:['青羽行きですか','あおばねゆきですか','すみません、あおばね行きですか','あおばね行きですか']
}
const destination: Reply = {
  id:'go', ja:'このバスは青羽に行きますか。', reading:'このバスはあおばねにいきますか。',
  en:'Does this bus go to Aobane?', to:'point',
  alternatives:['青羽に行きますか','あおばねにいきますか']
}
const thanks: Reply = {
  id:'thanks', ja:'ありがとうございます。', reading:'ありがとうございます。',
  en:'Thank you.', to:'second'
}
const repeat: Reply = {
  id:'repeat', ja:'すみません。もう一度お願いします。', reading:'すみません。もういちどおねがいします。',
  en:'Could you repeat that, please?', to:'clarify',
  alternatives:['もう一度お願いします','もういちどおねがいします']
}

export const bus: Scene = {
  id:'bus', title:'Find the Aobane bus', context:'You’re Ren at the station. Check the destination before boarding.',
  register:'Polite · Two bus drivers',
  turns:{
    start:{
      prompt:'Two buses are waiting. Ask the first driver about your destination.',
      hint:'Look for 青羽 (あおばね). Add 行きですか to check where the bus is headed.',
      replies:[
        {id:'kanazawa', ja:'金沢行きですか。', reading:'かなざわゆきですか。', en:'Is this bound for Kanazawa?',
          to:'correct', repair:'金沢 is Kanazawa. Your ticket says 青羽. Try the destination again.'},
        enquire, destination
      ]
    },
    correct:{
      prompt:'Check your ticket and correct the place name.',
      hint:'青羽 is read あおばね.', replies:[enquire, destination]
    },
    point:{
      partner:{clip:'driver', name:'Bus driver', ja:'いいえ。あおばね行きはあちらです。',
        reading:'いいえ。あおばねゆきはあちらです。', en:'No. The one for Aobane is over there.'},
      prompt:'Decide whether to board or ask for help.',
      hint:'いいえ means no. あちら points away from the speaker.',
      replies:[thanks, repeat,
        {id:'board', ja:'では、乗ります。', reading:'では、のります。', en:'In that case, I’ll get on.',
          to:'clarify', repair:'The driver points away from this bus. Listen for the direction.'}]
    },
    clarify:{
      partner:{clip:'B01-card1', name:'Bus driver', ja:'あちらです。', reading:'あちらです。', en:'It’s over there.'},
      prompt:'Acknowledge the direction before you move on.',
      hint:'わかりました means “I understand”.',
      replies:[thanks, {id:'understood', ja:'わかりました。ありがとうございます。', reading:'わかりました。ありがとうございます。',
        en:'I understand. Thank you.', to:'second'}]
    },
    second:{
      prompt:'You walk over to the other bus. Check with the second driver.',
      hint:'まで marks how far you want to go.',
      replies:[
        {id:'until', ja:'青羽まで行きますか。', reading:'あおばねまでいきますか。', en:'Does this go as far as Aobane?', to:'yes'},
        {...enquire, to:'yes'}, {...destination, to:'yes'}
      ]
    },
    yes:{
      partner:{clip:'second-driver', name:'Second driver', ja:'はい、そうです。あおばねまで行きますよ。',
        reading:'はい、そうです。あおばねまでいきますよ。', en:'Yes, that’s right. We go all the way to Aobane.'},
      prompt:'You’ve found the right bus. Thank the driver.',
      hint:'Use ありがとうございます with a stranger.',
      replies:[{...thanks, to:'boarded'}, {id:'please', ja:'ありがとうございます。よろしくお願いします。',
        reading:'ありがとうございます。よろしくおねがいします。', en:'Thank you. I’m in your hands.', to:'boarded'}]
    },
    boarded:{prompt:'You’re on the bus to Aobane.'}
  }
}

const confirm: Reply = {
  id:'confirm', ja:'では、明日の午前10時にまた来ます。ありがとうございます。',
  reading:'では、あしたのごぜんじゅうじにまたきます。ありがとうございます。',
  en:'Then I’ll come back at ten tomorrow morning. Thank you.', to:'booked',
  alternatives:['明日の午前10時にまた来ます','あしたのごぜんじゅうじにまたきます']
}
export const lodge: Scene = {
  id:'lodge', title:'A meeting at the lodge', context:'You’re Ono, a partnerships coordinator. Arrange a short chat with Mori, the lodge owner.',
  register:'Business polite · Mori',
  turns:{
    start:{
      prompt:'You arrive without an appointment. Check whether Mori has time.',
      hint:'よろしいですか is a courteous way to ask if something suits the other person.',
      replies:[
        {id:'now', ja:'今、よろしいですか。', reading:'いま、よろしいですか。', en:'Is now a good time?', to:'offer'},
        {id:'push', ja:'今すぐお願いします。', reading:'いますぐおねがいします。', en:'Right now, please.', to:'busy',
          repair:'Mori sounds busy. Leave room to decline and suggest another opportunity.'},
        {id:'time', ja:'少しお時間をいただけますか。', reading:'すこしおじかんをいただけますか。',
          en:'Could I have a moment of your time?', to:'offer'}
      ]
    },
    offer:{
      partner:{clip:'SB02-listen', name:'Mori', ja:'今はちょっと……。明日の午前10時ごろでしたら。',
        reading:'いまはちょっと……。あしたのごぜんじゅうじごろでしたら。', en:'Now’s a bit difficult… How about around ten tomorrow morning?'},
      prompt:'Check what time would work or agree to come back.',
      hint:'今はちょっと… softens a refusal. Listen for 午前 (morning) and ごろ (around).',
      replies:[
        {id:'check', ja:'明日の午前10時ごろですね。', reading:'あしたのごぜんじゅうじごろですね。',
          en:'Around ten tomorrow morning, right?', to:'repeat'},
        {id:'evening', ja:'明日の午後10時ですね。', reading:'あしたのごごじゅうじですね。', en:'Ten tomorrow night, right?',
          to:'repeat', repair:'午後 means p.m. Listen for 午前, which means a.m.'},
        confirm
      ]
    },
    repeat:{
      partner:{clip:'mori', name:'Mori', ja:'明日の午前10時ごろなら、少しお話しできます。',
        reading:'あしたのごぜんじゅうじごろなら、すこしおはなしできます。', en:'I can talk briefly around ten tomorrow morning.'},
      prompt:'Confirm the visit and thank Mori.',
      hint:'また来ます means “I’ll come back”.',
      replies:[confirm, {id:'visit', ja:'では、明日の午前10時に伺います。ありがとうございます。',
        reading:'では、あしたのごぜんじゅうじにうかがいます。ありがとうございます。',
        en:'Then I’ll visit at ten tomorrow morning. Thank you.', to:'booked'}]
    },
    busy:{
      partner:{clip:'SB02-alt-reply', name:'Mori', ja:'すみません。今週はちょっと忙しくて……。',
        reading:'すみません。こんしゅうはちょっといそがしくて……。', en:'I’m sorry. I’m a little busy this week…'},
      prompt:'Leave the door open for a future conversation.',
      hint:'また今度 leaves the timing open.',
      replies:[
        {id:'later', ja:'分かりました。また今度、お願いします。ありがとうございます。',
          reading:'わかりました。またこんど、おねがいします。ありがとうございます。', en:'Understood. Another time, then. Thank you.', to:'later'},
        {id:'contact', ja:'では、来週またご連絡します。', reading:'では、らいしゅうまたごれんらくします。',
          en:'Then I’ll get in touch again next week.', to:'later'}
      ]
    },
    booked:{prompt:'You agreed to visit Mori at ten tomorrow morning.'},
    later:{prompt:'You left the timing open without pressing for a meeting.'}
  }
}

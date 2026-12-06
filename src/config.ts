// 想客製化遊戲？改這個檔案就好。
export const CONFIG = {
  /** 兩隻貓的名字 */
  cats: {
    /** 胖胖的橘白虎斑貓 */
    tabby: '摸摸',
    /** 背上沒有條紋、調皮的橘白貓 */
    mischief: '沐沐',
  },
  /** 給她的一句話；空字串就不顯示（標題畫面和紀念照之後會出現） */
  dedication: '',
  /** 每個箱子裡的草莓數 */
  strawberriesPerBox: 1,
  /** 路邊散落的草莓數（0～8），要稍微繞路才拿得到 */
  roadsideStrawberries: 5,
  /** 城市路線（放學後，南商見）路邊的草莓數（0～3） */
  cityRoadsideStrawberries: 2,
  /** 森林自由兜風（紀念照頁的「再去兜風」） */
  forest: {
    startLabel: '林間小屋',
    endLabel: '郊遊草地',
    startLine: '出發囉～去森林兜風！',
  },
  /** 自備餅乾數 */
  cookies: 3,
  /** 相簿上限 */
  maxPhotos: 50,
  /** 自動前進速度（像素／秒） */
  cruiseSpeed: 50,
  /** 沒按方向鍵時，車子沿著小路微微自動回正的力道（0 = 關閉） */
  steerAssist: 0.6,

  // ───────────────────────── 前導「原來，你們那時候就認識了」 ─────────────────────────
  // 故事的起點：國中。這一段的背景、人物造型和回憶文字全部集中在這裡，之後換成你們真正的故事就好。
  // （人物造型、校舍顏色改完要重新產生素材：npm run dev / build 會自動做）
  prologue: {
    /** 開場字卡，也是章節選單上的名字 */
    title: '原來，你們那時候就認識了',
    /** 章節選單上的按鈕 */
    entry: '前導・復興國中',
    /** 舊相片頁上手寫的字 */
    pageLabel: '國中',
    /** 現在的家 */
    home: {
      /** 沐沐勾出相片頁後說的話 */
      mumuLine: '咦？原來你們國中就認識了喔？',
      /** 摸摸被吵醒時說的話（空字串 = 不說） */
      momoLine: '喵……？給我看看。',
      /** 點相片的提示 */
      tapHint: '點一下相片',
    },
    /** 國中校園 */
    campus: {
      /** 校門名牌上的校名（台南市東區復興國中） */
      school: '復興國中',
      /** 校舍、圍牆的色調（十六進位，0xffffff = 原色） */
      buildingTint: 0xf3e6ff,
      wallTint: 0xf0e4ff,
      /** 走路提示：沐沐一能走就出現，往右走出幾步後淡出（▶ 是畫面上的右移鍵） */
      walkHint: {
        touch: '按住 ▶，帶沐沐去找他們',
        keys: '按住 →，帶沐沐去找他們',
      },
      /** 沐沐走到兩人身邊、畫面定格前的一句（這段只想說「那時我們就認識了」） */
      caption: '那時候，你們就認識了。',
      /**
       * 年少的兩人說的話，沐沐走近時依序冒出來。先留空，之後填入真實回憶：
       * 第一次對話、怎麼認識、何時交往……例如 { who: 'boy', text: '……' }。
       */
      lines: [] as { who: 'boy' | 'girl'; text: string }[],
    },
    /** 國中制服（配色規則同下面的 people） */
    people: {
      boy: {
        hairStyle: 'short',
        hair: '#2f2a33',
        skin: '#f6d3b8',
        shirt: '#f4f6fb', // 白襯衫
        bottom: '#3d4f7c', // 藍長褲
        shoes: '#f0ece4', // 白布鞋
        bag: '#6d7f96', // 書包
        bagStrap: '#4f5f74',
      },
      girl: {
        hairStyle: 'bob',
        hair: '#2b2328',
        skin: '#f8d8c0',
        shirt: '#f4f6fb', // 白襯衫
        bottom: '#4a6a9c', // 藍裙
        socks: '#f3f1ec',
        shoes: '#3b3340',
        ribbon: '#3d4f7c', // 領帶
        bag: '#6d7f96',
        bagStrap: '#4f5f74',
      },
    },
    /** 定格的那張舊照片：白邊上的字（不接日期） */
    photoTitle: '復興國中・那時候就認識了',
    /** 翻過相簿時出現的字 */
    laterLine: '後來，我們念了不同的高中。',
    /** 第一章合照落在國中回憶下一頁時，兩頁下面的字 */
    spread: { memory: '復興國中，那時候就認識了。', chapter1: '放學了，南商見。' },
  },

  // ───────────────────────── 第一章「放學後，南商見」 ─────────────────────────
  // 台詞都可以直接改成你們平常說話的方式。
  story: {
    /** 標題畫面副標 */
    subtitle: '沐沐摸摸的時光之旅',
    /** 標題畫面的入口按鈕 */
    entry: '第一章・南商見',
    /** 開場第一張字幕卡 */
    chapterCard: '第一章　放學後，南商見',
    /** 兩校顯示名稱（校門名牌、路牌、照片背景） */
    schools: { boy: '南一中', girl: '南商' },
    /** 兩人的名字；空字串 = 對話泡泡不顯示名字，只用泡泡尾巴指向說話的人 */
    boyName: '',
    girlName: '',
    /** 開場他傳出的訊息 */
    introMessage: '放學了，南商見。',
    /** 訊息下面的小字 */
    introSent: '已傳送',
    /** 開場結尾，沐沐從車裡探頭時說的話 */
    introCatLine: '野餐籃交給我們！',
    /** 最後一個彎道旁的手寫路牌 */
    roadSign: '往南商 →',
    /** 碰面 */
    meet: {
      /** 兩人回頭看見摸摸慢吞吞爬下車時，沐沐的吐槽（空字串 = 不說） */
      catLine: '摸摸，快點啦～',
      /** 摸摸站穩後他說的話 */
      boyLine: '走啊，去吃點東西。',
    },
    /** 坐一下 */
    sit: {
      /** 他低頭看擠進中間的摸摸時說的話 */
      boyLine: '妳看，我留給妳的位置，牠也想坐。',
    },
    /** 合照白邊上的標題（後面自動接日期） */
    photoTitle: '放學後，南商見',
  },

  // ───────────────────────── 第二章「下課了，北科見」 ─────────────────────────
  // 台詞、校名、校區與校門名稱都可以直接改。
  chapter2: {
    /** 標題畫面的入口按鈕、第一章紀念照頁的「下一章」按鈕 */
    entry: '第二章・北科見',
    nextChapter: '下一章・北科見',
    /** 開場字幕卡 */
    chapterCard: '第二章　下課了，北科見',
    /** 兩校顯示名稱（校門名牌、合照背景） */
    schools: { boy: '北市大', girl: '北科' },
    /**
     * 兩端校門（文件與畫面上的名稱）。地圖上的實際位置在 src/drive/layouts.ts 的 TAIPEI_ENDS，
     * 想換成你們記憶中的校區或校門，兩邊一起改。
     */
    start: { campus: '臺北市立大學博愛校區', gate: '愛國西路大門' },
    end: { campus: '國立臺北科技大學', gate: '忠孝東路正校門' },
    /**
     * 你們約的老地方：第二章的抵達點、碰面場景與合照背景。place 是相簿上寫的地點；exit 是出口號碼牌上的字。
     * 地圖上的位置在 src/drive/layouts.ts 的 TAIPEI（exit4 地標與 park）。
     */
    meetPlace: { place: '忠孝新生站 4 號出口', exit: '④', station: '忠孝新生' },
    /** 高鐵過場 */
    train: {
      /** 車廂跑馬燈 */
      board: '下一站　台北　Taipei',
      /** 淡出後的字卡 */
      after: '後來，在台北的某個下課午後……',
    },
    /** 出發前他傳出的訊息（和第一章同一個習慣） */
    introMessage: '下課了，北科見。',
    introSent: '已傳送',
    /** 她的回覆 */
    introReply: '好，老地方。',
    /** 上車時沐沐說的話 */
    introCatLine: '出發～去北科！',
    /** 開車第一句 */
    startLine: '這次換我們陪你去～',
    /** 停好車時摸摸說的話 */
    arriveLine: '老地方到了～',
    /** 快到路口時沐沐說的話 */
    nearLine: '前面路口左轉，就是 4 號出口！',
    /** 碰面 */
    meet: {
      boyLine: '等很久了嗎？',
      girlLine: '我也是剛到。摸摸是不是又睡著了？',
      /** 拍照提示 */
      photoHint: '在 4 號出口留下合照吧',
    },
    /** 合照白邊上的標題（後面自動接日期） */
    photoTitle: '下課了，北科見',
    /** 第一次完成時，兩張合照並排下面的字 */
    pair: { first: '放學了，南商見。', second: '下課了，北科見。' },
    /** 沿途停車拍照的照片標題開頭 */
    roadsidePrefix: '沿途・',
  },

  // ───────────────────────── 第三章「等妳回來」 ─────────────────────────
  // 他在台北念研究所，她去捷克交換半年。左頁台北、右頁捷克；空字串的地方先留白，之後填真實的城市、學校與對話。
  chapter3: {
    entry: '第三章・等妳回來',
    /** 第二章紀念照頁的「下一章」按鈕 */
    nextChapter: '下一章・等妳回來',
    chapterCard: '第三章　等妳回來',
    /** 4 號出口的合照收回相簿、翻頁後出現的字 */
    openingLine: '後來，我上了台大研究所。她去了捷克交換，我們遠距了半年。',
    /** 左頁：他在台北 */
    left: { label: '台北', school: '台大研究所' },
    /** 右頁：她在捷克。city / school / home 先留白（空字串 = 不顯示） */
    right: { label: '捷克', city: '', school: '', home: '' },
    /** 提示 */
    hints: {
      phone: '點他的手機，挑一張照片傳給她',
      pick: '挑一張照片',
      lit: '她的手機亮了，點右頁打開',
      turn: '翻頁 ▶',
    },
    /**
     * 他傳的照片（三張）。look 是照片裡畫的東西：'window' 研究室窗外、'food' 晚餐、'cats' 摸摸沐沐、'campus' 校園。
     * message = 他傳照片時附的字，reply = 她打開後的回覆；空字串 = 不顯示（之後填入你們真實的對話）。
     */
    photos: [
      { title: '研究室的窗外', look: 'window', message: '', reply: '' },
      { title: '今天的晚餐', look: 'food', message: '', reply: '' },
      { title: '摸摸沐沐想妳', look: 'cats', message: '', reply: '' },
    ] as { title: string; look: 'window' | 'food' | 'cats' | 'campus'; message: string; reply: string }[],
    /** 她沒填回覆時，打開照片後冒出的小貼圖 */
    replySticker: '♥',
    /** 時間流逝那一頁的一行字 */
    passingLine: '半年，就這樣一天一天過去了。',
    /** 這一章的照片（存進相簿）：白邊上的標題與相簿上寫的地點 */
    photoTitle: '等妳回來',
    place: '台北・捷克',
  },

  // ───────────────────────── 第四章「這次，一起走」 ─────────────────────────
  chapter4: {
    entry: '第四章・這次，一起走',
    nextChapter: '下一章・這次，一起走',
    chapterCard: '第四章　這次，一起走',
    openingLine: '她回台北工作了，我還在念研究所。',
    /** 傍晚：左邊他收研究資料，右邊她準備下班 */
    evening: {
      boyPlace: '台大・研究室',
      girlPlace: '公司',
      /** 和「放學了，南商見。」「下課了，北科見。」同一個習慣 */
      message: '今天幾點下班？',
      sent: '已傳送',
      /** 她的回覆（空字串 = 不回） */
      reply: '快好了，等我一下。',
      tapHint: '點他的手機',
      turnHint: '翻到下一頁 ▶',
    },
    /** 畢業 */
    graduation: {
      line: '後來，我畢業了。',
      /** 校名（畫面上的名牌、相簿地點） */
      school: '台大',
      /** 系所、典禮日期、真實拍照地點先留白（空字串 = 不顯示） */
      department: '',
      date: '',
      spot: '',
      walkHint: { touch: '按住 ▶，帶沐沐去找他們', keys: '按住 →，帶沐沐去找他們' },
      caption: '畢業快樂。',
      photoButton: '拍張照',
      /** 兩人說的話，沐沐走近時依序冒出來（先留空） */
      lines: [] as { who: 'boy' | 'girl'; text: string }[],
    },
    photoTitle: '這次，一起走',
    /** 造型（改完要重新產生素材：npm run dev / build 會自動做） */
    people: {
      /** 學士／碩士服：袍子顏色、披肩（hood）顏色 */
      gown: { gown: '#2e2f45', hood: '#c94b5e', cap: '#2a2a3c', tassel: '#f2c94c' },
      /** 她上班的樣子（配色規則同下面的 people.girl） */
      girlWork: {
        hairStyle: 'long',
        hair: '#2b2328',
        skin: '#f8d8c0',
        shirt: '#f6efe4', // 米白襯衫
        bottom: '#6b7a99', // 灰藍裙
        socks: '#f0d8c8',
        shoes: '#5a4650',
        ribbon: '#f6efe4',
        bag: '#b07d62', // 托特包
        bagStrap: '#8a5a44',
      },
    },
  },

  // ───────────────────────── 尾聲「竹北，到了」 ─────────────────────────
  ending: {
    entry: '尾聲・竹北',
    nextChapter: '尾聲・竹北，到了',
    chapterCard: '尾聲　竹北，到了',
    /** 出發按鈕 */
    departButton: '一起出發',
    /** 路牌 */
    sign: { top: '新竹', bottom: '竹北', en: 'Zhubei' },
    /** 抵達後的字 */
    endText: '後來，我們一起到了竹北。',
    /** 留給之後的故事（空字串 = 不顯示） */
    more: '故事，還在繼續……',
    photoButton: '拍張照',
    photoTitle: '竹北，到了',
    place: '新竹竹北',
  },

  // ───────────────────────── 後來「一起去過的地方」 ─────────────────────────
  travels: {
    entry: '後來・一起去過的地方',
    nextChapter: '後來・一起去過的地方',
    chapterCard: '後來　一起去過的地方',
    openingLine: '後來，我們一起去了好多地方。',
    /** 地圖頁下方的提示 */
    mapHint: '點一個地方，回去看看',
    /** 每一站拍照的按鈕、存好後的字 */
    photoButton: '拍張照',
    saved: '存進相簿囉 ♥',
    /** 六個地方都去過之後 */
    endLine: '還有好多地方，想跟妳一起去。',
    endButton: '收進相簿',
    /** 這一章的照片：白邊上的標題、相簿上寫的地點 */
    photoTitle: '一起去過的地方',
    place: '我們去過的地方',
    /**
     * 每一站：id 不要改（對應地標圖）；name 是地圖上的名字、place 是相簿上寫的地點、photoTitle 是那張照片的標題，
     * tapHint 是點地標的提示，line 是那一站的一句話，date 是哪一年去的（空字串 = 不顯示）。
     * pin 是地圖上的位置（螢幕座標，480×270，照真實經緯度換算，見 gen-assets 的 travel_map）；label 是地名寫在圖釘的哪一邊。順序就是地圖上鍵盤 Enter 依序去的順序。
     */
    places: [
      { id: 'taipei101', name: '台北101', place: '台北・101 跨年', photoTitle: '一起倒數', tapHint: '點 101，開始倒數', line: '十、九、八……新年快樂。', date: '', pin: [215, 197], label: 'below' },
      { id: 'seoul', name: '首爾', place: '韓國・首爾', photoTitle: '南山塔下', tapHint: '點盤浦大橋', line: '漢江上的彩虹噴泉。', date: '', pin: [275, 35], label: 'below' },
      { id: 'pohang', name: '浦項', place: '韓國・浦項', photoTitle: '等日出', tapHint: '點海面，等太陽出來', line: '我們一起等到了日出。', date: '', pin: [304, 54], label: 'right' },
      { id: 'busan', name: '釜山', place: '韓國・釜山', photoTitle: '廣安里的煙火', tapHint: '點廣安大橋', line: '廣安里，煙火落在海上。', date: '', pin: [298, 66], label: 'left' },
      { id: 'osaka', name: '大阪城', place: '日本・大阪城', photoTitle: '櫻花季', tapHint: '點櫻花樹', line: '櫻花開的時候，我們在大阪城。', date: '', pin: [369, 72], label: 'below' },
      { id: 'tokyo', name: '晴空塔', place: '日本・東京晴空塔', photoTitle: '晴空塔的夜', tapHint: '點晴空塔', line: '一下子藍，一下子紫。', date: '', pin: [416, 58], label: 'below' },
    ],
  },

  /**
   * 兩個人的配色（十六進位色碼）。改完重新整理就會套用（素材在 npm run dev / build 時重新產生）。
   * hairStyle：boy 用 'short'；girl 可選 'bob'（及肩）、'long'（長髮）、'ponytail'（馬尾）。
   */
  people: {
    boy: {
      hairStyle: 'short',
      hair: '#2f2a33',
      skin: '#f6d3b8',
      shirt: '#d8c08e', // 卡其上衣
      bottom: '#2f3d63', // 深藍長褲
      shoes: '#3b3340',
      bag: '#2c4f86', // 側背書包
      bagStrap: '#1f3a66',
    },
    girl: {
      hairStyle: 'bob',
      hair: '#2b2328',
      skin: '#f8d8c0',
      shirt: '#fbfbf6', // 白上衣
      bottom: '#2c3b66', // 深藍百褶裙
      socks: '#f3f1ec',
      shoes: '#3b3340',
      ribbon: '#c94b5e', // 領結
      bag: '#c9976b', // 後背書包
      bagStrap: '#a8774e',
    },
  },
} as const;

/** one stop of 後來・一起去過的地方 */
export type PlaceId = (typeof CONFIG.travels.places)[number]['id'];

export const FONT = 'Cubic11, "PingFang TC", "Microsoft JhengHei", sans-serif';
export const INK = '#5a4650';
export const W = 480;
export const H = 270;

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

  // ───────────────────────── 序章「放學後，南商見」 ─────────────────────────
  // 台詞都可以直接改成你們平常說話的方式。
  story: {
    /** 標題畫面副標 */
    subtitle: '序章・放學後，南商見',
    /** 開場第一張字幕卡 */
    chapterCard: '序章　放學後，南商見',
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

export const FONT = 'Cubic11, "PingFang TC", "Microsoft JhengHei", sans-serif';
export const INK = '#5a4650';
export const W = 480;
export const H = 270;

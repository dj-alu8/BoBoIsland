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
  /** 自備餅乾數 */
  cookies: 3,
  /** 相簿上限 */
  maxPhotos: 50,
  /** 自動前進速度（像素／秒） */
  cruiseSpeed: 50,
  /** 沒按方向鍵時，車子沿著小路微微自動回正的力道（0 = 關閉） */
  steerAssist: 0.6,
} as const;

export const FONT = 'Cubic11, "PingFang TC", "Microsoft JhengHei", sans-serif';
export const INK = '#5a4650';
export const W = 480;
export const H = 270;

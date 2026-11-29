# 泡泡島兜風日 🫧🐱🍓

和胖胖的橘白虎斑貓「摸摸」、調皮的橘白貓「沐沐」一起開卡丁車的放鬆小遊戲。
全程沒有倒數、沒有生命值、沒有強制挑戰。

線上玩：https://r08922130.github.io/BoBoIsland/ （手機可「加到主畫面」離線玩）

## 序章　放學後，南商見

1. **南一中放學**（約 6 秒，可略過）：他甩上書包、傳出「放學了，南商見。」後走掉；沐沐從卡丁車探頭，野餐籃和摸摸都在車上。
2. **送野餐籃（城市短程）**：從南一中校門出發，經過騎樓店面、水果攤街角（攤旁三個草莓箱，一顆水球全開）、一個好甩尾的寬彎、沿著南商校園圍牆，最後一個彎道旁有「往南商 →」路牌。不停車直達約 35 秒。
3. **在南商碰面**：操作沐沐往前走，鏡頭依序帶出南商校名、走出校門的她、在樹下等的他。兩人揮手，回頭才發現摸摸慢吞吞爬下車。
4. **坐一下**：鋪好野餐墊後「坐一下」，他挪開書包，她坐下，摸摸擠進中間，沐沐偷撥點心。可以一直坐著，也可以起身換到矮平台再坐。
5. **合照**：兩個人、兩個書包、兩隻貓和這趟實際帶來的點心，白邊印「放學後，南商見」和日期，存進相簿。

### 森林兜風（自由玩）

紀念照頁的「再去兜風」會讓摸摸、沐沐開進原本的森林長路線（林間小屋 → 大彎道 → 空地 → 花田 → 小橋 → 草原大迴圈 → 郊遊草地，約 2 分鐘）。終點可以「再跑一次」或「回首頁」。森林裡撿的草莓獨立計算，不會影響約會合照。

## 怎麼玩

| | 電腦鍵盤 | 手機（橫拿）|
|---|---|---|
| 略過開場 | Esc／Enter／空白鍵 | 右上「略過 ▶▶」 |
| 兜風：轉向 | ← → 或 A / D | 左下 ◀ ▶ |
| 兜風：停車（按住）| ↓ 或 S | 「停」 |
| 兜風：甩尾（轉彎時按住）| Shift | 「甩」 |
| 兜風：放水球 | 空白鍵 | 💧 |
| 野餐：走路 | ← → | ◀ ▶ |
| 野餐：跳 | ↑ / W / 空白鍵 | 「跳」 |
| 野餐：鋪墊／坐一下／拍照 | E 或 Enter | 右下動作鈕 |
| 野餐：起身 | Q 或 ↓ | 右側「起身」 |
| 暫停 | Esc 或 P | 右上 ⏸ |

小提示：空地上三個箱子排成一排，地上有兩個淡藍色圓圈。水花是十字形、會穿過箱子……

## 換台詞、換配色 → `src/config.ts`

- `story`：遊戲裡所有劇情文字都在這裡，直接改成你們平常說話的方式
  - `subtitle`、`chapterCard`：標題副標、開場字幕卡
  - `schools`：兩校顯示名稱（校門名牌、路牌、照片背景）
  - `boyName`／`girlName`：對話泡泡上的名字（空字串 = 不顯示名字）
  - `introMessage`、`introSent`、`introCatLine`：開場訊息與沐沐的台詞
  - `roadSign`：最後彎道的路牌
  - `meet.boyLine`、`meet.catLine`：碰面時他說的話、沐沐的吐槽
  - `sit.boyLine`：坐下時他說的話
  - `photoTitle`：合照白邊的標題
- `people.boy`／`people.girl`：兩人的髮色、膚色、上衣、褲裙、鞋、書包配色；`girl.hairStyle` 可選 `bob`（及肩）、`long`（長髮）、`ponytail`（馬尾）
- `cats`：兩隻貓的名字
- `dedication`：給她的一句話（標題畫面與合照頁顯示，空字串就不顯示）
- `strawberriesPerBox`、`roadsideStrawberries`（森林）、`cityRoadsideStrawberries`（城市）、`cookies`：草莓與自備餅乾數量
- `forest`：森林兜風的起終點名稱與出發台詞
- `cruiseSpeed`、`steerAssist`：車速、沿路自動回正的力道（0 = 關閉）

改完 `people` 的配色要重新產生素材：`npm run dev`／`npm run build` 都會自動做。

## 開發

```bash
npm install
npm run dev        # 產生素材後開啟 http://localhost:5180（同網段的手機也能連）
npm test           # 單元測試：森林地圖完全不變、城市路線長度／水果攤時間／三箱位置／路牌方向、點心、座位、草莓帳本、觸控鈕不擋畫面
npm run test:e2e   # 實際在瀏覽器裡跑完 A／B 兩趟（桌面與手機觸控），截圖在 test-output/
npm run build      # 產出 dist/
```

推到 `main` 會由 GitHub Actions 自動 build 並部署到 GitHub Pages。

`test:e2e` 預設用 Windows 內建的 Edge；其他系統可設 `PW_CHANNEL=chromium`（需先 `npx playwright install chromium`）。

## 專案結構

- `scripts/gen-assets.ts`：所有像素美術（原創，程式繪製；人物配色讀 `src/config.ts`）→ `public/assets/*.png`
- `src/scenes/`：標題、開場（Intro）、兜風（Drive）、碰面與野餐（Picnic）、合照（Photo）、相簿
- `src/story/`：不依賴畫面的規則與配置——座位與點心（`picnic.ts`）、草莓帳本（`trip.ts`）、場景位置與觸控鈕（`stage.ts`）
- `src/drive/layouts.ts`：兩張兜風地圖的配置——城市主線 `CITY`（南一中 → 南商）與森林 `FOREST`（原本的長路線）：路線控制點、草莓箱空地、起終點、路牌、貓的旁白、測試用自動駕駛的路徑
- `src/drive/world.ts`：依配置產生地圖格子、可行駛範圍、裝飾與路邊草莓（兩張地圖共用同一個 Drive 場景）
- `src/audio.ts`：WebAudio 即時合成的音效、背景小曲與傍晚環境聲（沒有音檔）
- `public/sw.js`、`manifest.webmanifest`：離線快取

相簿存在瀏覽器的 localStorage（最多 50 張），清除瀏覽器資料會一併刪除。

## 授權

- 程式與美術：原創
- 兩校校徽為依各校校徽簡化重繪的小尺寸像素圖，僅作校名辨識之用；原始校徽圖檔不在本專案中
- 字型：[俐方體11號 Cubic 11](https://github.com/ACh-K/Cubic-11)，SIL Open Font License 1.1（見 `public/fonts/Cubic_11-OFL.txt`）

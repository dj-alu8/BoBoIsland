# 泡泡島兜風日 🫧🐱🍓

和胖胖的橘白虎斑貓「摸摸」、調皮的橘白貓「沐沐」一起開卡丁車去草莓野餐的放鬆小遊戲。
全程沒有倒數、沒有生命值、沒有強制挑戰。

## 怎麼玩

| | 電腦鍵盤 | 手機（橫拿）|
|---|---|---|
| 兜風：轉向 | ← → 或 A / D | 左下 ◀ ▶ |
| 兜風：停車（按住）| ↓ 或 S | 「停」 |
| 兜風：甩尾（轉彎時按住）| Shift | 「甩」 |
| 兜風：放水球 | 空白鍵 | 💧 |
| 野餐：走路 | ← → | ◀ ▶ |
| 野餐：跳 | ↑ / W / 空白鍵 | 「跳」 |
| 野餐：鋪墊／開吃／拍照 | E 或 Enter | 右下動作鈕 |
| 暫停 | Esc 或 P | 右上 ⏸ |

小提示：空地上三個箱子排成一排，地上有兩個淡藍色圓圈。水花是十字形、會穿過箱子……

## 開發

```bash
npm install
npm run dev        # 產生素材後開啟 http://localhost:5180（同網段的手機也能連）
npm run build      # 產出 dist/，可直接放到任何靜態網站（例如 GitHub Pages）
npm run test:e2e   # 自動跑完兩條驗收路線與鍵盤／觸控檢查，截圖在 test-output/
```

`test:e2e` 預設用 Windows 內建的 Edge；其他系統可設 `PW_CHANNEL=chromium`（需先 `npx playwright install chromium`）。

## 客製化

全部集中在 [`src/config.ts`](src/config.ts)：

- `cats`：兩隻貓的名字
- `dedication`：給她的一句話（標題畫面與紀念照頁顯示，空字串就不顯示）
- `strawberriesPerBox`、`roadsideStrawberries`：箱子裡和路邊的草莓數
- `cruiseSpeed`、`steerAssist`：車速、沿路自動回正的力道（0 = 關閉）

## 專案結構

- `scripts/gen-assets.ts`：所有像素美術（原創，程式繪製）→ `public/assets/*.png`
- `src/scenes/`：標題、兜風、野餐、紀念照、相簿
- `src/drive/world.ts`：兜風地圖（路線控制點、空地、箱子、小溪）
- `src/audio.ts`：WebAudio 即時合成的音效與背景小曲（沒有音檔）
- `public/sw.js`、`manifest.webmanifest`：離線快取，可「加到主畫面」

相簿存在瀏覽器的 localStorage（最多 50 張），清除瀏覽器資料會一併刪除。

## 授權

- 程式與美術：原創
- 字型：[俐方體11號 Cubic 11](https://github.com/ACh-K/Cubic-11)，SIL Open Font License 1.1（見 `public/fonts/Cubic_11-OFL.txt`）

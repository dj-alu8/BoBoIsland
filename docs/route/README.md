# 城市關卡路線依據：臺南一中 → 臺南高商

遊戲《放學後，南商見》的城市兜風（`src/drive/layouts.ts` 的 `CITY`）照這條真實路線改編。
對照圖：`route-map.png`（`route-map.html`）。測試：`tests/unit/realroute.test.ts`。

## 起點與終點（假設）

| | 依據 | 遊戲取用 |
|---|---|---|
| 臺南一中 | 官網地址「東區民族路一段1號」；OSM 節點 7942597716「台南一中 民族路校門口」；Commons 照片描述為「民族路正門」 | 民族路一段，正門外的路面上，車頭朝西（校門在車後，東端） |
| 臺南高商 | 官網地址「南區健康路一段327號」；OSM 節點 13912326013「健康路大門」（另有新興東路側門） | 健康路一段，大門外的路面上，車頭朝東，校門在右手（南側） |

假設：兩校都用**正門**（南商用健康路大門，方便路邊接人）。如果你們平常是在別的門碰面，以你們的記憶為準，改 `CITY` 的終點即可。

## 實際路線（OSRM，依 OSM 計算，約 2.72 km、行車約 5 分鐘）

1. 民族路一段 → 民族路二段，往西 737 m
2. **左轉**中山路，往西南 394 m
3. 湯德章紀念公園圓環（湯德章大道），**逆時針**約 137 m，公園在左手
4. 出圓環往西南西 200 m，國立臺灣文學館在左手
5. **左轉**忠義路二段往南，林百貨在右手（忠義路／中正路口）
6. 忠義路一段直行 903 m，路底**左轉**健康路一段
7. 往東 80 m，南商健康路大門在右手，抵達

另一條（北門路 → 府前路 → 南門路 → 健康路，需迴轉才能停在校門側）沒有採用。

## 遊戲裡怎麼壓縮

- 保留：地標順序、兩次左轉、逆時針圓環、各地標在左／右手、南商在右手、從西往東抵達。
- 縮短：民族路與忠義路這兩段長直線（見對照圖 ✂）。
- **遊戲改編**：民族路右手邊的水果攤＋三個箱子（水球停車點），現實中沒有。圓環做成可甩尾的寬彎。
- 正常巡航、不操作直達的實測時間：**34.5 秒**（`node docs/route/shoot.mjs --time`）。

## 參考照片（只拿來看特徵，重新畫成原創像素圖，照片本身不放進遊戲）

| 地點 | 來源 | 作者／授權 | 看到的特徵 |
|---|---|---|---|
| 南一中正門 | [TNFSH Main Entrance](https://commons.wikimedia.org/wiki/File:TNFSH_Main_Entrance.JPG)、[close-up](https://commons.wikimedia.org/wiki/File:TNFSH_Main_Entrance_close-up.JPG) | KevinAction／CC BY-SA 3.0（2007） | 紅磚鋪面前庭、白色門柱嵌黑板、中柱金色直式校名、紅字刻石、紅磚警衛室配白色拱頂、大榕樹 |
| 南一中正門 | [臺南一中校門 - panoramio](https://commons.wikimedia.org/wiki/File:%E8%87%BA%E5%8D%97%E4%B8%80%E4%B8%AD%E6%A0%A1%E9%96%80_-_panoramio.jpg) | 338km／CC BY 3.0 | 門內灰色老建築、山牆與三角校徽 |
| 湯德章紀念公園 | [湯德章紀念公園.JPG](https://commons.wikimedia.org/wiki/File:%E6%B9%AF%E5%BE%B7%E7%AB%A0%E7%B4%80%E5%BF%B5%E5%85%AC%E5%9C%92.JPG) | Pbdragonwang／CC BY-SA 3.0（2010） | 白色基座上的銅像、棕櫚、粉紅花、低矮緣石 |
| 文學館＋圓環 | [NMTL and TTC Memorial Park](https://commons.wikimedia.org/wiki/File:NMTL_and_TTC_Memorial_Park_20090919.jpg) | Knack／CC BY-SA 4.0（2009） | 灰綠色新古典建築、中央馬薩式圓頂＋兩側小圓頂 |
| 林百貨 | [Hayashi Department Store](https://commons.wikimedia.org/wiki/File:Hayashi_Department_Store_in_Tainan,_Taiwan_(%E6%9E%97%E7%99%BE%E8%B2%A8%EF%BC%89.jpg) | Lchung9779／CC0（2025） | 五層褐色面磚、頂樓圓窗、陽台、轉角塔樓、屋頂旗桿 |
| 南商大門 | [國立台南高商校門口](https://commons.wikimedia.org/wiki/File:%E5%9C%8B%E7%AB%8B%E5%8F%B0%E5%8D%97%E9%AB%98%E5%95%86%E6%A0%A1%E9%96%80%E5%8F%A3.JPG) | Aa7778273／CC BY-SA 4.0（2019） | 白色三孔拱門、中央金色校名帶、金色直式匾、後方紅磚樓與綠色玻璃帷幕 |

完整中繼資料：`sources.json`。Google 街景無法以程式瀏覽，所以沒有用街景。

## 只根據地圖推定、沒有照片佐證的部分

- 車道數、路寬、騎樓與店面樣式（民族路、中山路、忠義路、健康路兩側都是泛用的騎樓店屋，不是真實店家）。
- 文學館、林百貨在畫面中的確切朝向與量體比例；南商校舍與大門的相對位置。
- 圓環出口到忠義路的距離、健康路兩端的延伸（依 OSM 道路幾何畫出示意）。
- 斜俯視視角下，南一中門柱沿南北向排開；南商大門以正面造型呈現（遊戲改編）。

## 重跑

```
python docs/route/fetch_osm.py        # OSM 道路／地標 + OSRM 路線 → data/
python docs/route/analyse_route.py    # 地標在左／右手、出現順序 → data/landmarks.json
python docs/route/fetch_photos.py     # Commons 縮圖（只供參考）→ refs/
npx vite-node docs/route/dump-game.ts # 遊戲地圖 → data/game_city.json
python docs/route/draw_route_map.py && node docs/route/shoot-map.mjs   # 對照圖
npx vite --port 5180 & node docs/route/shoot.mjs [--time]              # 遊戲截圖／直達時間
```

地圖資料 © OpenStreetMap contributors（ODbL）。

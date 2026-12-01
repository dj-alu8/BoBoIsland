# 第二章路線依據：臺北市立大學博愛校區 → 捷運忠孝新生站 4 號出口

遊戲第二章《下課了，北科見》的台北兜風（`src/drive/layouts.ts` 的 `TAIPEI`）依這條真實路線改編。
對照圖：`route-map.png`（`route-map.html`）。測試：`tests/unit/taipeiroute.test.ts`。

## 起點與終點（假設，可改）

| | 依據 | 遊戲取用 |
|---|---|---|
| 臺北市立大學 | OSM relation 4793842「臺北市立大學博愛校區」（愛國西路）；OSM node 14041125001「臺北市立大學門柱」；Commons 照片「博愛校區大門正面」 | 博愛校區愛國西路大門外，車頭朝西，校門在右手（北側） |
| 捷運忠孝新生站 4 號出口 | 台北捷運官方站圖 <https://web.metro.taipei/pages2026/WebStation/BL14>（4 號出口在忠孝東路 × 新生南路口東北角）；OSM node 3273605578（ref 4）、11453087763（`data/exit4.json`） | 忠孝東路三段往東，在新生南路口左轉往北，靠右路邊停車；出口在右手，她站在出口旁的人行道 |
| 國立臺北科技大學 | OSM relation 4790876（忠孝東路三段）；OSM node 2376685711「國立臺北科技大學正校門」 | 只當風景：正校門畫在新生南路口東邊的忠孝東路北側，不再是終點 |

假設：北市大用**博愛校區**的大門；碰面地點是兩人平常約的**忠孝新生站 4 號出口**。換成別的地方，要改兩個地方：

- `src/config.ts` 的 `chapter2.start`／`chapter2.end`／`chapter2.meetPlace`：畫面上的名稱與相簿地點。
- `src/drive/layouts.ts` 的 `TAIPEI_ENDS` 和 `TAIPEI.control` 的第一個／最後一個點：地圖上的位置。

官方站圖只能連結，不放進 repo（著作權）。

## 實際路線（OSRM，依 OSM 計算，約 3.4 km、約 5 分鐘）

`data/osrm_curb_gate.json` 是當初算到北科正校門的路線；前段完全相同，到忠孝東路 × 新生南路口截斷，再左轉新生南路幾十公尺到 4 號出口。（直接請 OSRM 算到 4 號出口路緣，它會繞過路口再迴轉，不是平常的開法，所以不採用。）

1. 愛國西路往西 102 m（校門在右手）
2. **右轉**重慶南路一段，往北 514 m；總統府在左前方（隔一個街廓，約 150 m）
3. **右轉**凱達格蘭大道，往東 465 m
4. 東門圓環（景福門所在）**逆時針**繞約 263°（約四分之三圈），城門在左手
5. 出圓環往北，中山南路 731 m
6. **右轉**忠孝東路一段，行政院在左手
7. 忠孝東路一段～三段直行約 1.4 km
8. 新生南路口**左轉**往北，4 號出口在**右手**（東北角），靠右停車，抵達

## 遊戲裡怎麼壓縮

- 保留：三次右轉、繞景福門的方向與圈數、總統府／行政院在左手、從西往東接近路口、最後左轉新生南路、4 號出口在右手。
- 縮短：重慶南路、中山南路、忠孝東路（對照圖 ✂）。總統府在遊戲裡直接貼著重慶南路。前段的直線比之前再短一些，最後接近忠孝新生路口的幾秒保留。
- 停車：最後一小段由遊戲接手，左轉進新生南路，車頭朝北停在右側路邊，出口和她就在旁邊。
- 沿途停車拍照：任何地方停下來（↓／停）按 📷（C 或空白鍵）。照片存進相簿，標題取最近的地標名。
- 正常巡航、不操作直達：約 36 秒（`tests/unit/taipeiroute.test.ts` 依路線長度計算；實際遊玩以 e2e 量測為準）。

## 參考照片（只看特徵，重新畫成原創像素圖；照片不放進遊戲）

| 地點 | 來源 | 作者／授權 | 看到的特徵 |
|---|---|---|---|
| 北市大博愛校區大門 | [大門正面 20211129a](https://commons.wikimedia.org/wiki/File:%E8%87%BA%E5%8C%97%E5%B8%82%E7%AB%8B%E5%A4%A7%E5%AD%B8%E5%8D%9A%E6%84%9B%E6%A0%A1%E5%8D%80_%E5%A4%A7%E9%96%80%E6%AD%A3%E9%9D%A2_20211129a.jpg) | 林高志／CC BY-SA 4.0（2021） | 兩側高聳的白色碑柱、直書校名、低矮白牆、中間灰色鋼構門框、棕櫚樹、後方白色教學大樓 |
| 北科正校門 | [NTUT main gate 20180707](https://commons.wikimedia.org/wiki/File:NTUT_main_gate_20180707.jpg) | bm.iphone／CC BY 2.0（2018） | 石材堆疊的方柱塔、直書「國立臺北科技大學」、頂端 TAIPEI TECH 標誌、刻字矮牆、後方灰白高樓與米色樓梯間 |
| 景福門 | [East Gate of Taipei City](https://commons.wikimedia.org/wiki/File:Taipei_Taiwan_East-Gate-of-Taipei-City-01.jpg) | CEphoto, Uwe Aranas／CC BY-SA 3.0（2015） | 灰色石砌城座與拱門、白色雉堞、紅柱城樓、綠色琉璃瓦頂、圓環圍欄與修剪樹叢 |
| 景福門與凱達格蘭大道 | [俯瞰](https://commons.wikimedia.org/wiki/File:East_Gate_and_Ketagalan_Boulevard_view_from_Chang_Yung_Fa_Foundation_Building_20140926.jpg) | othree／CC BY 2.0（2014） | 凱達格蘭大道東端接圓環，城門位在圓環中央（只下載，未逐像素參考） |
| 總統府 | [Presidential Office Building](https://commons.wikimedia.org/wiki/File:Taipei_Taiwan_Presidential-Office-Building-01a.jpg) | CEphoto, Uwe Aranas／CC BY-SA 3.0（2016） | 紅磚配白色橫帶、中央高塔、兩翼綠頂角樓、前方棕櫚 |
| 行政院 | [Executive Yuan Building 20050703](https://commons.wikimedia.org/wiki/File:Executive_Yuan_Building_20050703.jpg) | Allentchang／CC BY-SA 3.0（2005） | 灰褐色面磚、方形中央塔樓、屋頂國旗、被大樹與棕櫚包圍 |
| 忠孝東路一段 | [between Executive Yuan and Control Yuan](https://commons.wikimedia.org/wiki/File:Zhongxiao_East_Road_Section_1_between_Executive_Yuan_and_Control_Yuan_20100722.jpg) | Lord Koxinga／CC BY-SA 3.0（2010） | 寬闊道路、兩側行道樹、紅磚人行道 |

完整中繼資料：`sources.json`。Google 街景無法以程式瀏覽，沒有使用。

## 只根據地圖或一般印象、沒有照片佐證的部分

- 高鐵車廂內裝（橘色座椅、行李架、跑馬燈）是一般印象，不是特定車廂的照片。
- 沿途騎樓店面、車道數、路寬都是泛用造型；台北天際線是想像畫面（遠景有一座竹節狀高塔）。
- 校門與地標在斜俯視中都以正面呈現，量體比例簡化。
- OSM 有兩個名為「景福門」的點落在圓環南方約 140 m（推測是公車站名），所以景福門位置改用東門圓環的幾何中心。

## 重跑

```
python docs/route/taipei/fetch_osm.py schools | roads | exit4 | route <lon,lat> <lon,lat>
python docs/route/taipei/analyse_route.py
python docs/route/taipei/fetch_photos.py search "<關鍵字>"; python docs/route/taipei/fetch_photos.py get "File:..."
npx vite-node docs/route/taipei/dump-game.ts && python docs/route/taipei/draw_route_map.py && node docs/route/taipei/shoot-map.mjs
npx vite --port 5180 & node docs/route/taipei/shoot-ch2.mjs      # 走完第二章並截圖
```

地圖資料 © OpenStreetMap contributors（ODbL）。

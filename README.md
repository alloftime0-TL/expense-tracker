# 月結記 — iPhone 每月與旅行消費記賬 PWA

專為 **iPhone 單手使用體驗** 設計的個人記賬網頁應用程式（PWA），零外部框架依賴、完全離線可用，支援 **一鍵切換「本地消費」與「旅行消費表」** 及 **12 種貨幣即時換算**。

## 核心功能

- **一鍵切換「🏠 本地消費」⇄「✈️ 旅行表」**：頂部常駐開關，日常香港月結開支與外遊旅行表完全分開計算，唔會溝亂預算。
- **多幣種即時換算**：內置 HKD、JPY、TWD、KRW、THB、CNY、USD、EUR、GBP、SGD、AUD、MOP；旅行模式自動帶入當地貨幣，邊輸入邊即時顯示折合港幣，支援自訂唱錢匯率或一鍵更新參考匯率。
- **單手計算機極速記賬**：底部自訂數字鍵盤支援即時加減（如 `120+45`），無需彈出系統輸入法，3 秒記完一筆。
- **預算進度與固定開支**：即時顯示已用百分比、剩餘額度、每日建議可用金額；支援預設每月固定開支（租金、月費、訂閱）一鍵入賬。
- **SVG 互動圖表**：本地模式提供分類圓環圖與近 6 個月趨勢；旅行模式提供旅程分類圓環圖與每日消費柱狀圖。
- **備份與 iOS 捷徑支援**：匯出帶 UTF-8 BOM 的 CSV（Excel / Numbers 唔亂碼）及 JSON 完整備份；支援 URL 參數配合 iPhone Apple Pay 自動化快速記賬。

## 點樣免費放上網並安裝到 iPhone 主畫面？

因為 iOS PWA 需要 HTTPS 網址，推薦以下任一免費靜態託管方法（唔需要寫任何後端或 build 指令）：

### 方法 A：Cloudflare Pages / Netlify Drop（最快，約 1 分鐘）
1. 將整個 `monthly-expense-pwa` 資料夾拖曳上 [Netlify Drop](https://app.netlify.com/drop) 或 [Cloudflare Pages](https://pages.cloudflare.com/)。
2. 即時取得一個免費 `https://...` 專屬網址。

### 方法 B：GitHub Pages
1. 將資料夾內所有檔案上傳至 GitHub Repository。
2. 喺 Repository 的 **Settings → Pages** 揀選 `main` 分支根目錄並儲存，稍等片刻即可獲得 HTTPS 網址。

### 喺 iPhone Safari 加入主畫面
1. 用 iPhone **Safari** 開啟你嘅 HTTPS 網址。
2. 點擊底部中央 **「分享」** 按鈕 → 向下滑點選 **「加入主畫面」** → 按「加入」。
3. 以後直接喺桌面點擊「月結記」圖示，即可以全螢幕無網址列、離線（搭港鐵／搭飛機都用得）記賬！

## Apple Pay 嘟卡自動記賬（iOS 捷徑）

1. 打開 iPhone 內置 **「捷徑（Shortcuts）」** → 底部 **「自動化」** → 按右上角「+」。
2. 選擇 **「交易」**（揀選你常用嘅 Apple Pay 信用卡／八達通）→ 選擇「立即執行」或「執行前詢問」。
3. 新增動作 **「開啟 URL」**，填入：
   ```text
   https://你的網址/?add=1&amount=【交易金額】&note=【商戶】&pay=Apple%20Pay
   ```
   > 去日本／台灣旅行時，可額外加上 `&ledger=travel&currency=JPY`（或 `TWD`），嘟卡即刻自動預填旅行表同當地貨幣！

## 本地開發與測試

```bash
# 執行核心單元測試
node --test tests/core.test.mjs

# 啟動本地預覽伺服器
python3 -m http.server 8080
```

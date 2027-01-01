<img src="src/resource/icon.svg" alt="" width="72">

# LBS Desktop

[English](README.en.md) · [參與開發](CONTRIBUTING.md) · [安全回報](SECURITY.md) · [MIT 授權](LICENSE)

LBS Desktop 是非官方的 Windows 全螢幕桌面程式。它在獨立的 Electron 視窗開啟 [Little Big Snake 官網](https://littlebigsnake.com/)，滑鼠移到螢幕上緣時不會叫出瀏覽器分頁列。

**遊戲需要網路連線。** 本專案提供桌面視窗、啟動畫面和快捷鍵。遊戲由官網提供，專案不含遊戲程式、素材、音樂或伺服器。

## 從原始碼啟動

準備 Windows x64、[Node.js](https://nodejs.org/) 24 以上版本及 [pnpm](https://pnpm.io/installation) 12.31.0。下載原始碼後先解壓縮，再雙擊 `Start.cmd`。也可以在含有 `package.json` 的資料夾執行下列指令。

```sh
pnpm install --frozen-lockfile
pnpm start
```

首次啟動會下載 Electron。若連線失敗，請先確認能連上 npm 套件庫、GitHub Releases 和遊戲官網。執行新版不需要下載舊的 EXE。

| 快捷鍵 | 功能 |
| --- | --- |
| Alt + Tab、Win + Tab | 切換視窗 |
| Win + D | 顯示桌面 |
| F5 | 回到官網首頁，可能中斷對局 |
| Ctrl + Q、Alt + F4 | 關閉程式 |

桌面提示會依系統語言顯示繁體中文或英文。遊戲內的語言由網站管理。

## 網頁與資料

- 網頁在隔離的渲染程序執行，無法直接呼叫 Node.js。主視窗僅接受官網及其子網域的 HTTPS 導覽。
- 程式會擋下新視窗、下載及全螢幕以外的權限要求。部分第三方登入或外部連結可能無法使用。
- 網站可在本機設定檔儲存 Cookie 和登入狀態。桌面程式沒有額外的遙測或自動更新服務。請勿分享使用者設定檔。

## 測試與打包

| 指令 | 用途 |
| --- | --- |
| `pnpm test` | 使用模擬網路測試視窗、權限與舊版復原工具 |
| `pnpm run test:desktop` | 在桌面環境以本機測試頁檢查啟動畫面、全螢幕和網頁隔離 |
| `pnpm run dist:win` | 在 `dist/` 建立 Windows x64 NSIS 安裝程式，不會上傳 |
| `pnpm run check:win` | 核對封裝的程式碼與授權檔。有 7-Zip 時也會比對安裝程式內的封裝 |

預設建置未簽署。若要分發二進位檔，請保留 [第三方授權聲明](THIRD_PARTY_NOTICES.md)，並先在 Windows 實機驗證安裝與解除安裝。

## 版本來源與授權

此版本依據 [2023 年的 v1.0.2](https://github.com/Yomisana/LBS-Desktop/releases/tag/v1.0.2) 封裝內容和原專案的使用方式整理。保留了 `index.js`、`src/core/` 的入口架構與啟動畫面流程，重新實作視窗管理與安全設定。歷史版本的相依套件、圖示、舊更新器和登入資料未納入新版。需要檢查原始發行檔時可參閱[舊版復原指南](docs/recovery.md)。

沿用 v1.0.2 的 [MIT 授權](LICENSE)。授權涵蓋本專案的桌面程式與工具。Little Big Snake 的遊戲內容和商標由各自的權利人持有，本專案與遊戲官方無隸屬關係。

# 取回舊版程式碼

這是選用的歷史版本工具。開發與執行新版不需要先復原舊檔。先將 ZIP 完整解壓縮。工具不會執行舊版 Windows 安裝檔，也無需安裝專案套件。

## macOS

在解壓後的專案資料夾開啟終端機，執行下列指令。

```sh
bash Recover.command
```

腳本透過 HTTPS 下載 v1.0.2，以檔案大小與同版 `latest.yml` 中的 SHA-512 核對內容。通過後會在 Finder 中選取 EXE。單純下載及檢查檔案不需要 Node.js 或 7-Zip。若已有 [Node.js](https://nodejs.org/) 22.12 以上版本與完整版 [7-Zip](https://www.7-zip.org/)（`7zz` 或 `7z`），腳本會繼續解包，輸出至 `recovered/local-*/source`。可重新使用先前下載的 EXE，無需再次下載。

## Windows

需要 Node.js 22.12 以上版本。解開 EXE 還需要完整版 7-Zip，建議安裝在預設位置。沒有 7-Zip 時仍可下載和檢查檔案。

| 手上的檔案 | Windows 操作 |
| --- | --- |
| 沒有備份 | 雙擊 `Recover.cmd`，工具會嘗試從 GitHub 下載 v1.0.2，依照發行紀錄的大小及同版 `latest.yml` 的 SHA-512 檢查檔案。 |
| 舊版 Windows 安裝檔 | 把自己的 `Installer.exe` 拖到 `Recover.cmd` 上。無需執行安裝檔。 |
| 已安裝的桌面程式 | 在安裝目錄找 `resources\app.asar`，將它拖到 `Recover.cmd` 上。如有同層的 `app.asar.unpacked`，請留在原位。這個方式不需要 7-Zip。 |

## 檢查結果

成功後開啟 `recovered` 下最新的資料夾。每次執行都會建立獨立目錄，不會覆寫目前的專案或先前的結果。請將復原結果保留在本機，勿直接打包發布。

- `source/` 是解出的檔案。先看 `package.json` 的 `main` 欄位，找到桌面程式入口。
- `report.json` 會記錄版本、入口、檔案數、封裝 SHA-256 及略過的連結或缺少的外部檔案。請檢查 `skipped` 清單。
- 若舊版有壓縮、轉譯或排除開發用檔案，取得的內容可能與當年的開發目錄不同。工具無法補回沒有打包的原始碼、建置設定或 Git 紀錄。

工具預期常見的 Electron Builder NSIS 結構，會優先解開 x64 版本。若找不到封裝，請用 7-Zip 手動檢查安裝檔內的 `$PLUGINSDIR/app-64.7z` 和其中的 `resources`。只處理可信的舊檔，本機輸入不會比對 GitHub 的下載校驗值。工具不會執行取回的程式。請先檢查內容再執行或分享。

命令列可選擇下列任一方式。若使用非標準位置的 7-Zip，可設定環境變數 `LBS_7ZIP` 為可信任的 7-Zip 執行檔完整路徑。

```sh
node tools/recover.cjs
node tools/recover.cjs --download-only
node tools/recover.cjs --version 1.0.1
node tools/recover.cjs --version 1.0.0
node tools/recover.cjs "C:\Backup\Little-Big-Snake-of-Yomisana-Installer.exe"
node tools/recover.cjs "C:\Backup\resources\app.asar"
```

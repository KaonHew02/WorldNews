# 世界报报看

每天的世界新闻、旧报纸、汇率，还有自己的行程本。网址：https://kaonhew02.github.io/WorldNews/

- `site/`：网站。`site/data/` 是每天自动抓的新闻标题摘要和汇率。
- `update.js`、`core.js`、`core_data.js`：抓新闻、翻成中文、整理。GitHub Actions 每天跑两次。
- `src/`：做这个 app 的原本档案（电脑版、手机画面、打包的工具）。要拿回电脑用：把 `src/` 里面的东西抄进一个新资料夹，再把上一层的 `core.js`、`core_data.js`、`update.js` 也抄进去，然后把这个 repo clone 成里面的 `github` 资料夹。
- 行程、花费、打勾**不在这里**，只在使用者自己的 Google Drive，登录才读得到（权限是 `drive.file`，只看得到这个 app 自己建的档案）。

新闻只收标题、短摘要和原文连结，内容版权属于各新闻网站。

# 弦月花札 · Gengetsu Hanafuda (v1.0)

日本传统花札合集，支持 **Windows 桌面版（WebView2）**、**网页版** 与 **Android APK（Capacitor 云端自动构建）**。

## 收录玩法
- **来来（Koi-Koi · 2人）**：支持 11 项经典争议与翻倍规则开关、局内查看场况、积分累加与筹码对赌。
- **花合（Hana-Awase · 3人）**：支持「平衡版 / 传统版」双分值预设、胜者做庄 / 顺序轮换与雨岛规则切换。
- **虫花札（むし · 2人 · 40张）**：去除 6、7 月，支持鬼札（11 月柳雷鼓）万能配对与流归（流れ込み）。
- **六百间（六百間 · 2人 · 600点制）**：采用 50/10/0 特殊点值，包含万能牌ガジ、四光/七短一击必杀（イチコロ）与吹消（フケ）。

## 一键在 GitHub Actions 云端打包 Android APK
本仓库已内置 `.github/workflows/build-apk.yml`：
1. 将本仓库上传至 GitHub；
2. 打开仓库顶部的 **Actions → Build Android APK & Publish Release → Run workflow**（或在仓库打一个 `v1.0.0` Tag）；
3. 等待约 2～3 分钟，即可在 **Releases** 页面直接下载安装 `GengetsuHanafuda-v1.0.apk`（也可顺手把 Windows 版的 `弦月花札.exe` 拖进同一个 Release 附件里）。

> 注：Android 端内置单人 AI 完整游玩；联机对战时可通过「加入房间」输入房主的局域网或内网穿透地址联机。

## 署名与素材出处
- **开发**：Gemini
- **策划 / 驾驶员**：Cosinite / 余弦
- **牌面矢量素材出处**：基于 Wikimedia Commons 开源花札矢量图（`Category:SVG Hanafuda`，原作者 Louie Mantia 等，采用 **CC BY-SA 4.0** 协议）进行配色与红/黑牌背适配。
- **1902 明治古版牌面出处**：京都赤田製古版花札，`Source gallica.bnf.fr / Bibliothèque nationale de France`（馆藏编号 `ark:/12148/btv1b105093472`，非商业免费使用）。
- **规则参考**：《新しい花札入門（入門編）》等日本传统花札资料。

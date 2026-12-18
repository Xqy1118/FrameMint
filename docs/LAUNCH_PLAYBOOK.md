# FrameMint 零成本上线与美元变现作战手册

你现在手里的 `d:\1` 是一个**纯静态、零服务器成本、自带商业授权闭环**的出海 Micro-SaaS 成品。按下面 4 步走完，今天就能上线并开始收美元。

---

## 第一步：3 分钟免费部署上线（\$0/月）

FrameMint 没有后端、没有编译步骤，直接托管在 **Cloudflare Pages**（无限带宽免费）或 **Vercel / GitHub Pages**：

1. 在 GitHub 创建一个新仓库（例如 `framemint`），把 `d:\1` 目录推送上去：
   ```bash
   git init
   git add .
   git commit -m "Initial FrameMint release"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/framemint.git
   git push -u origin main
   ```
2. 登录 [Cloudflare Pages](https://pages.cloudflare.com/) -> **Create a project** -> **Connect to Git** -> 选中仓库。
3. **Build command** 留空，**Build output directory** 填 `.`（根目录），点 **Save and Deploy**。
4. 30 秒后会获得一个免费 HTTPS 域名（如 `https://framemint.pages.dev`）。以后如果出了单，再用赚到的第一笔 \$19 去 Cloudflare Registrar 买个正式域名（约 \$10/年）。

---

## 第二步：接入美元收款与自动发授权码（2026 推荐 Creem / Gumroad）

> 注意：Lemon Squeezy 已于 2026 年 11 月停止新注册。目前对**国内个人开发者**最友好的是 **Creem**（支持直接提现到支付宝、免海外公司）和 **Gumroad**。

本项目已内置 **Cloudflare Pages Functions**（`functions/api/checkout.js` 与 `functions/api/license.js`），部署到 Cloudflare Pages 后会自动拥有同域后端接口，**无需额外服务器、API 密钥绝不暴露到前端**。

### 方案 A：Creem（强烈推荐，支持支付宝提现，费率 3.9% + \$0.40）
1. 打开 [Creem](https://www.creem.io/) 注册个人开发者账号，完成身份与支付宝提现绑定。
2. 在后台 **Products -> Create Product** 创建商品：
   - 名称：`FrameMint Lifetime Pro`
   - 类型：`One-time`（一次性买断），价格：`$19`
   - 开启 **License Keys**（自动生成并邮件发送授权码，单码可激活设备数设为 `5`）。
3. 复制两项信息：
   - 商品 ID（`prod_xxx`）
   - 后台 **Developers -> API Keys** 生成的 API Key（正式环境 `creem_xxx`，测试环境 `creem_test_xxx`）。
4. 到 **Cloudflare Pages -> Settings -> Environment Variables**（环境变量，设为 Secret）添加 2 个变量并重新部署：
   - `CREEM_API_KEY` = `creem_xxx`
   - `CREEM_PRODUCT_ID` = `prod_xxx`
5. 最后把 `js/config.js` 里的 `allowDemoKey` 改为 `false` 并推送 GitHub。
   - **完整闭环**：用户点「Get Lifetime Pro — \$19」→ 自动调用 `/api/checkout` 跳转 Creem 官方美元收银台（支持 Visa/Mastercard/Apple Pay/Google Pay）→ 付完自动跳回 `你的域名/success.html` → 粘贴邮件里的 License Key 一键激活（支持自动解绑释放设备名额）。

### 方案 B：Gumroad（老牌免公司，提现走 PayPal / Payoneer，费率约 10%）
1. 在 [Gumroad](https://gumroad.com/) 上架商品 `FrameMint Lifetime Pro`（\$19），开启 **Generate a unique license key per sale**，复制商品链接和 `Product ID`。
2. 在 Cloudflare Pages 环境变量中添加 2 个变量：
   - `GUMROAD_PRODUCT_ID` = `你的Gumroad商品ID`
   - `CHECKOUT_URL` = `https://你的用户名.gumroad.com/l/framemint`
3. 将 `js/config.js` 里的 `allowDemoKey` 改为 `false` 推送即可生效！

---

## 第三步：用“自产自销”法准备发布素材（5 分钟）

在去各平台发帖前，**用 FrameMint 自己给 FrameMint 做一套 3 页 Product Hunt / X 宣传图**！
- 第一张：把 Studio 界面截图拖进 FrameMint，展示「60 秒把原始截图变成发布图」
- 第二张：展示内置 **Privacy Blur 隐私打码** 功能（把假 API Key 打码，开发者最吃这一套）
- 第三张：展示「一键导出 Product Hunt + App Store + Chrome Store 多平台 ZIP」

---

## 第四步：零预算冷启动流量渠道与现成英文文案

不要花钱投广告。这类开发者工具在以下 4 个免费社区转化率最高（按推荐顺序同一周陆续发布）：

### 1. Reddit（`r/SideProject`, `r/indiehackers`, `r/SaaS`, `r/iOSProgramming`）
> **Title:** I got tired of paying $29/mo just to make Product Hunt & App Store screenshots, so I built a 100% local browser studio ($19 once)
>
> **Body:**
> Every time I ship a side project or Chrome extension, I spend 2 hours in Figma fighting dimensions (1270×760 for PH, 1280×800 for Chrome Store, 1290×2796 for iOS, 1200×630 for OG cards) and blurring out my API keys/emails.
>
> Most screenshot tools charge $19–$29/month—which makes no sense when you only launch a few times a year.
>
> So I built **FrameMint** (`https://framemint.xiaqiyi77.club`):
> - Runs **100% locally in your browser** (Canvas 2D + client-side ZIP packager, zero image uploads)
> - Hit `Ctrl+V` to paste any raw screenshot into macOS / iPhone 16 Pro / Pixel frames
> - Built-in **Privacy Blur tool** to redact keys/emails directly inside the screenshot
> - Design up to 6 cohesive slides and **batch-export a multi-platform ZIP** in one click
>
> You can use the entire editor free with no signup. Pro is a **$19 one-time lifetime pass** (no watermark, 2x Retina, ZIP bundle export).
>
> Would love brutal feedback from fellow builders—what store sizes or device frames am I missing?

### 2. Hacker News（`Show HN`）
> **Title:** Show HN: FrameMint – Local-first browser studio for App Store and launch screenshots
>
> **First Comment:**
> Hi HN! I built FrameMint because I hated uploading unreleased product screenshots to cloud tools and paying monthly subscriptions for occasional launches.
>
> Everything runs client-side in vanilla ES modules + HTML5 Canvas 2D, including a zero-dependency in-memory ZIP packager for exporting multi-slide decks across Product Hunt, Chrome Web Store, App Store 6.9", Google Play, and OpenGraph dimensions. It also includes an anchored pixelation/blur redaction tool for hiding sensitive tokens or customer emails before sharing.
>
> No signup required to try the studio. Happy to answer technical questions about the Canvas layout engine or client-side ZIP builder!

### 3. Product Hunt
> **Tagline (≤60 chars):** Turn raw screenshots into store-ready launch decks in 60s
>
> **Description:**
> Stop paying $29/mo for launch screenshots. FrameMint runs 100% locally in your browser: paste screenshots with Ctrl+V, wrap them in crisp macOS or iPhone 16 Pro frames, blur sensitive API keys, and batch-export Product Hunt, App Store, Chrome Web Store & OG cards in one ZIP. Free to design, $19 one-time for Lifetime Pro.

### 4. X / Twitter（`#buildinpublic` 首发帖，配 3 张 FrameMint 生成的图）
> Stop paying $29/mo just to generate launch screenshots 3 times a year.
>
> I built FrameMint — a 100% local browser studio for indie makers:
> • Paste raw screenshots with Ctrl+V (zero uploads)
> • Built-in Privacy Blur for API keys & emails
> • macOS, iPhone 16 Pro & Pixel frames
> • 1-click Multi-Platform ZIP (PH + App Store + Chrome Store + OG)
>
> Try the full studio free (no signup): `https://framemint.xiaqiyi77.club`
> Lifetime Pro is $19 once. RT appreciated! 🚀

---

## 第五步：首批出单后的迭代路线（放大收入）

- **前 5 单（\$95）**：收集早期买家在 Reddit/X 的反馈，优先增加他们呼声最高的设备外壳（如 iPad Pro、Safari Arc 风格、3D 透视倾斜）。
- **第 6–30 单（\$500+）**：针对每个长尾 SEO 关键词建落地页（例如 `/product-hunt-screenshot-generator`, `/chrome-web-store-screenshot-maker`, `/app-store-6-9-screenshot-generator`），吃免费 Google 自然搜索流量，形成睡后被动收入。
- **进阶客单价**：增加一个 **\$39 Agency / Team Pack**（带自定义品牌水印、无限项目本地库、批量导入文案 CSV 自动生成多语言 App Store 截图）。

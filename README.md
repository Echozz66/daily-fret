# 月盒 MoonBox 非官方副本

这是基于 [moayuisuda/two-moons](https://github.com/moayuisuda/two-moons) 公开源码制作的非官方副本，**不是**原作者官方站点 [https://two-moons.site/](https://two-moons.site/)。

- 原作版权：Copyright © 2025 moayuisuda
- 许可证：GPL-3.0（见 `LICENSE`）
- 源码提交：`0137b600d010138115c7ae23bc8dfe12ccfe400a`
- 本副本的改动记录见 `CHANGES.md`

未使用原项目的 Supabase、阿里云 OSS 或智谱密钥。登录、市场、分享、云同步改用本地数据库；上传在无 OSS 密钥时写入本地磁盘。AI Mooner / AI 创作在无 `AI_API_KEY` 时会明确提示无法连接原云端服务。

注册只需用户名和密码，不再需要邀请码。

个人练习从首页进入 `/session`。打开首页就是今天练琴。前台练琴满 10 分钟记为当天完成；切走或锁屏会暂停计时，去调音或指板练习不会停，调音页也能看到正在走的计时。视唱练耳停留和录音录像只作旁路记录，不单独完成练琴日。C 大调 0–12 品可记下速度和是否干净。指板练习在练琴页里，支持看品格说音名，以及在指定弦上找音名，并分开记录对了几次和反应时间。没有过关线。日历在首页，节拍器在 `/metronome`，调音器在 `/tuner`。打卡后可以写备注。这一版个人使用不展示市场和成员页。

调音器的六根空弦参考音来自 FreePats Spanish classical guitar 采样，许可为 CC0，文件在 `public/audios/tuner-guitar/`。

没有 `AI_API_KEY` 时，今日页的练习安排只根据已保存的打卡、时长、备注和录音信息生成，并写明还需要模型。

---

# 🌙 TwoMoons

[English](./README.md) | [中文](./README.zh-CN.md)

### Powerful and Interactive Music Learning Platform.

<p align="center">
 <img src="/public/banner.jpg" width="800px" style="">
 <img src="/public/tutorial.png" width="800px" style="">
</p>

## 📖 Introduction

Two Moons is a web-based interactive music learning application designed to help users learn and practice music theory more easily. The project supports web access and can be packaged as a mobile application using Capacitor.

## ✨ Features

*   **Global Piano**: A virtual piano keyboard available anytime, making it easy to capture inspiration on the go.
*   **Chord Editor**: A powerful chord editing and auditioning tool with guitar and piano views, helping users explore and build complex chord progressions.
*   **Moa Roll**: A visual MIDI piano roll editor that provides an intuitive melody creation and editing experience.
*   **Staff Notation**: Staff notation rendering and highlighting based on ABCJS, supporting score learning and sight-reading practice.
*   **Practice Tools**: Built-in music theory training modules, including interval recognition, chord progression analysis, rhythm practice, etc.
*   **AI Mooner**: Integrated AI assistance to provide intelligent support for music creation.
*   **Community Sharing**: A complete user system supporting registration, login, and sharing/exchanging music works.

## 🛠️ Tech Stack

*   **Framework**: [Next.js](https://nextjs.org/), React
*   **Language**: TypeScript
*   **UI Components**: Ant Design, Tailwind CSS
*   **State Management**: MobX, Valtio
*   **Music Engine**: Tone.js, abcjs, @spotify/basic-pitch
*   **Mobile Cross-Platform**: Capacitor (Android/iOS)
*   **Backend Services**: Supabase (Database), AliOSS (Storage)
*   **Log Service**: Node.js (Log Service)

## ⚙️ Environment Configuration (Env)

Before running the project, please ensure the environment variables are configured. You can copy the `.env.example` file to `.env.local` and fill in the corresponding values.

```bash
cp .env.example .env.local
```

Key environment variables to configure include:

*   `SUPABASE_URL`: Supabase Project URL (Server-side only)
*   `SUPABASE_ANON_KEY`: Supabase Anonymous Key (Server-side only)
*   `ACCESSKEY_ID`: Aliyun OSS Access Key ID (Server-side only)
*   `ACCESSKEY_SECRET`: Aliyun OSS Access Key Secret (Server-side only)
*   `AI_API_KEY`: ZHIPU GLM AI Service API Key (Server-side only)
*   `AUTH_SECRET`: ZHIPU Authentication Secret (Server-side only)

> Note: Variables marked as Server-side only should not be exposed in client-side code.

## 🚀 Quick Start

1.  **Install Dependencies**:

    ```bash
    npm install
    # or
    yarn install
    # or
    pnpm install
    ```

2.  **Start Development Server**:

    ```bash
    npm run dev
    ```

    Open your browser and visit [http://localhost:3000](http://localhost:3000) to see the application.

## 📱 Mobile Build

This project uses Capacitor for mobile development.

1.  **Build Next.js Application**:
    
    ```bash
    npm run build
    npm run export # If static export is needed
    ```

2.  **Sync Configuration to Native Project**:

    ```bash
    npx cap sync
    ```

3.  **Open Android/iOS Project**:

    ```bash
    npx cap open android
    # or
    npx cap open ios
    ```

### Other Commands

Push to pre environment:
`git push pre`

## 👥 Contributors

<div>
  <img src="/public/avators/suda.jpg" width="70px" alt="moayuisuda" />
  <img src="/public/avators/roshengy.jpg" width="60px" alt="roshengy" />
  <img src="/public/avators/Lusia.jpeg" width="60px" alt="Lusia" />
  <img src="/public/avators/Macchiatooo.png" width="60px" alt="Macchiatooo" />
  <img src="/public/avators/BX-Esther.jpg" width="60px" alt="BX-Esther" />
</div>

## 🤝 Contribution Guide

Contributions are welcome! To maintain project quality and direction, please follow this process:

*   **Bug Fixes**: Feel free to submit a Pull Request (PR) directly to fix bugs.
*   **New Features**: Please submit a **Feature Request Issue** first, describing the feature you want to add. Once we confirm the feature can be added, you can start implementing it and submit a PR.
<div>If you want to contribute but don't know where to start, you can contact me via <a href="mailto:874706277@qq.com">email</a>.</div>

## 📄 License

This project is licensed under the [GPL-3.0 License](LICENSE).

---

<br/>
<div align="center">
 <i>Let Love Echo.</i>
</div>
<br/>
<div align="center">
   <img src="/public/echo.jpg" width="500px">
   <br/>
   <a href="https://afdian.com/a/rinnko"><img width="200" src="https://pic1.afdiancdn.com/static/img/welcome/button-sponsorme.png" alt=""></a>
</div>

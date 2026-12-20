# 协作规则

## 通用

- always 使用中文回答
- 代码必须清晰简洁
- 高内聚、低耦合，不写面条代码
- 保证可维护性、可测试性
- 必要处补充逻辑注释
- 不做兼容存量数据逻辑
- 不做冗余兜底
- 单一数据源，不重复实现同一功能
- 优先复用现有技术栈
- 不做降级实现，不做模拟实现，代码必须可直接用于生产
- 可复用能力优先抽成通用组件
- 不把开发心智暴露到用户界面

## Android 发包

- 这是非官方副本，APK 内 API 地址必须指向本副本自己的服务
- 发包前设置 `NEXT_PUBLIC_SERVER_BASE`，不能使用原作者站点
- 应用内不提供原作者安装包，也不向原作者的版本服务查询更新
- `android/app/build.gradle` 中：
  - `versionName` 必须等于本次发包版本
  - `versionCode` 规则：`major * 10000 + minor * 100 + patch`

## 发包命令

```bash
NEXT_PUBLIC_SERVER_BASE=https://your-replica.example ./scripts/build_apk.sh 1.4.0
```

- 该命令必须完成：
  - 更新 `android/app/build.gradle`
  - 执行 `yarn export`
  - 执行 `npx cap sync android`
  - 执行 `./gradlew assembleRelease`

## 产物路径

- 构建产物：`android/app/build/outputs/apk/release/app-release.apk`

## 发布后校验

- 校验 APK 路径、大小、修改时间、SHA-256
- 校验版本号、`versionName`、`versionCode` 一致
- 校验 APK 内 API 地址是本副本自己的服务

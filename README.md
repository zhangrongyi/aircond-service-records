# 汽车冷气维修记录系统 · Aircond Service Records

**English:** Service records and customer reports for a car air-conditioning workshop. Staff check a car in, take guided photos, record the diagnosis and repair, then send the customer a report link that opens without signing in and prints on A4. The interface and reports are in English, Malay and Chinese. Built with Next.js, SQLite and Drizzle; runs as one container with `docker compose up -d --build`.

员工登记车辆、拍照、填写检查和维修内容，发布后得到一个客户免登录就能打开的报告链接，也可以打印成 A4。支持手机和电脑，英文、马来文、中文。

## 先看演示

```bash
npm install
```
```bash
npm run build
```
```bash
npm run demo
```

打开 http://localhost:3000 。演示账号写在 [scripts/seed.ts](scripts/seed.ts) 开头。演示数据放在 `data-demo` 目录，车辆和车主都是虚构的，和正式资料分开。

手机连同一个 Wi-Fi，用 `http://电脑的局域网地址:3000` 打开。发布后的报告页会显示这个地址和二维码。

## 正式使用

```bash
npm run create-owner
```
```bash
npm start
```

第一条命令建立老板账号，只需做一次。其他员工账号由老板在“设置”里添加。第一次使用时，请在“设置”里填写店名、地址、电话和保修说明，它们会显示在每份报告里。

要换成自己的标志，把 `logo.webp`（横式，约 480×171）和 `icon.png`（方形）放进数据目录的 `brand` 文件夹，例如 `data/brand/logo.webp`。

## 备份

```bash
npm run backup
```

数据库和照片会复制到 `backups/日期时间/`，系统运行时也能执行。请定期把备份复制到另一台设备或云盘。恢复时先停止系统，再用备份内容替换 `data` 目录。

## 上线（把链接发给客户之前必须做）

目前链接只能在店内 Wi-Fi 打开。上线步骤：

1. 准备一台装有 Docker 的服务器，把子域名（例如 `report.example.com`）指向它。
2. 在项目目录建立 `.env`，写入 `PUBLIC_BASE_URL=https://report.example.com`，然后启动：
   ```bash
   docker compose up -d --build
   ```
   系统只在服务器本机的 13000 端口开放（可用 `APP_PORT` 更改），资料保存在 `aircond-records_data` 数据卷。
3. 前面放 Caddy 或 Nginx 提供 HTTPS，并传递 `Host` 和 `X-Forwarded-Proto`。Nginx 需设置 `client_max_body_size 32m`，否则照片会上传失败。
4. 建立老板账号：
   ```bash
   docker compose exec app npm run create-owner
   ```
5. 设置每天自动备份，并把备份复制到服务器以外的地方：
   ```bash
   docker compose exec app npm run backup
   ```

不要把使用默认演示密码的系统放到公网，那些密码写在公开的代码里。要在服务器上放演示数据，请在第一次启动前设置 `DEMO_BOSS_PASSWORD` 和 `DEMO_TECH_PASSWORD`，再执行：

```bash
docker compose run --rm -e DEMO_DATA_DIR=/data -e DEMO_BOSS_PASSWORD -e DEMO_TECH_PASSWORD app npx tsx scripts/seed.ts
```

已有资料要搬过去，把 `data` 目录的内容放进 `/data` 即可。

## 需要知道的规则

- 发布前必须有：四角照片、发动机舱维修前后照片、故障、完成的工作、一句话结论。拍不到的照片可以填写原因，原因会显示在报告里。“仅检查”的工单不需要维修后照片和完成的工作。
- 发布后再修改，客户仍看到旧版，直到按“发布新版本”。
- 车辆换了车主时，请用“换了车主”，不要直接改旧车主的名字，否则新车主会看到前车主的记录。
- 系统不判断温度和压力是否合格，结论由技师填写。
- 删除工单后，它不再显示，链接也失效，但资料仍留在数据库里。

## 测试

```bash
npm test
```
```bash
npm run e2e
```

`e2e` 会用临时资料和真实浏览器走一遍完整流程，需要先执行 `npm run build`，并且电脑上有 Playwright 的 Chromium（或用 `CHROME_PATH` 指定 Chrome）。

## 代码位置

| 内容 | 位置 |
|---|---|
| 症状、故障、部件、维修项目的选项 | `src/lib/catalog.ts` |
| 三种语言的文字 | `src/i18n/` |
| 客户报告画面 | `src/components/report-view.tsx` |
| 报告包含哪些资料 | `src/lib/report.ts` |
| 照片存放位置 | `src/lib/storage.ts` |
| 数据库结构 | `src/db/schema.ts`，修改后执行 `npm run db:generate` |

## 许可

[MIT](LICENSE)

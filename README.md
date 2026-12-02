# 时间盲盒

选好身边是谁，立刻拆开一个轻巧、好玩、有点意外的小挑战。不是待办清单，也不用先填时间和心情。

五个主题会换掉整页的颜色、光和盒子：亲子、朋友、家人、聚会、独处。拆过的盒子会记在这台设备里，同一个主题不会重复，直到这一池拆完才会重新洗牌。收下的挑战可以写一句故事，留在本地的盲盒纪念册。

## 本地运行

```bash
npm ci
npm run dev
```

开发服务器默认在 [http://127.0.0.1:4178](http://127.0.0.1:4178)。

```bash
npm test
npm run build
npm run preview
```

声音默认关闭。纪念册、已拆记录和今日计数都在浏览器的 `localStorage`（键名 `shijian-manghe-v1`），不会上传。心愿墙另外记住一个匿名 `shijian-client-id` 和绰号 `shijian-nickname`。

## 心愿墙

右上角「心愿墙」可以挂一条小愿望，也可以去接别人的。状态从待人来，到有人接愿，再到已还愿。接愿的人留一句公开的话；挂愿的人可以还愿并写一句谢谢；任何人可以点「也想要」。没有私信。见面请挑公共地方。

心愿 1 到 120 字，分类是小忙、陪伴、技能、小物、其他。接愿最多 100 字。电话、邮箱、链接和地址会被挡住。同一人或同一 IP，每天最多 3 条心愿、20 条接愿。举报满 3 次就收起。独处主题里有一张签会把你领到这里。

| 方法 | 路径 |
| --- | --- |
| GET | `/api/health` |
| GET | `/api/wishes?cursor=&clientId=&status=`，`status` 为 `open`（含有人接愿）或 `fulfilled` |
| POST | `/api/wishes` `{ nickname, text, category?, clientId }` |
| POST | `/api/wishes/:id/help` `{ nickname, note, clientId }` |
| POST | `/api/wishes/:id/fulfill` `{ clientId, thankYou? }`，只有挂愿的人 |
| POST | `/api/wishes/:id/plus` `{ clientId }`，再点一次取消 |
| POST | `/api/wishes/:id/report` `{ clientId }`，满 3 次藏起 |

前端请求 `VITE_API_URL`，没有配置时用 `https://time-blind-box-api.onrender.com`。接口没醒时，墙上会写「香火正在点燃…」，拆盲盒不受影响。

## 部署

仓库根目录的 `render.yaml` 有两个服务。静态站 `time-blind-box` 仍是 `npm ci && npm run build`，发布 `dist`。API `time-blind-box-api` 在 `server/`，`npm start`，健康检查 `/api/health`。

在 Render 上给 API 填 `DATABASE_URL`（Neon，需要 SSL）。Blueprint 里它是 `sync: false`。启动时用 `CREATE TABLE IF NOT EXISTS` 和 `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` 补表，不会删已有数据。

本地：

```bash
cd server
npm ci
DATABASE_URL=postgres://127.0.0.1:5432/shijian_manghe npm test
DATABASE_URL=postgres://127.0.0.1:5432/shijian_manghe npm start
```

另一个终端在仓库根目录：

```bash
VITE_API_URL=http://127.0.0.1:8787 npm run dev
```

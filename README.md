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

声音默认关闭。纪念册、已拆记录和今日计数都在浏览器的 `localStorage`（键名 `shijian-manghe-v1`），不会上传。

## 部署

仓库根目录的 `render.yaml` 是 Render 静态站点：`npm ci && npm run build`，发布 `dist`，并把所有路径回写到 `index.html`。

数据库同步升级版说明

已新增：
1. app/api/state/route.ts：服务器统一状态接口，自动创建 app_state 表。
2. lib/db.ts：MySQL连接。
3. app/clientState.ts：前端 localStorage 与服务器 MySQL 同步层。
4. 登录、口令页、首页、物价库、后台已接入同步层。

解决：
- A电脑生成口令，B电脑可使用。
- 物品、分类、区服、价格历史不再只存在单台电脑浏览器。
- 后台改动会写入服务器数据库。

服务器部署前必须创建 .env.local：
DB_HOST=你的腾讯云MySQL公网地址
DB_PORT=26622
DB_USER=root
DB_PASSWORD=你的数据库密码
DB_NAME=mhxy

部署：
npm install
npm run build
pm2 restart mhxy

重要：首次上线后，请用保存了旧数据的那台电脑登录后台一次。后台打开后会自动把本机 localStorage 数据上传到 MySQL。
随后其他电脑访问会自动从 MySQL 拉取同一份数据。

梦幻西游物价站 MySQL 同步升级说明

本升级包已新增：
1. app/api/state/route.ts：服务器端 MySQL 状态接口
2. lib/mysql.ts：MySQL 连接池
3. app/StateSyncer.tsx：浏览器 localStorage 与 MySQL 自动同步器
4. layout.tsx 已接入 StateSyncer
5. AccessGuard 已等待服务器状态同步后再验证口令
6. package.json 已加入 mysql2 依赖

部署步骤：
1. 解压本包，覆盖本地项目。
2. 本地执行：
   git add .
   git commit -m "mysql sync upgrade"
   git push
3. 服务器执行：
   cd /root/mhxy-price-system
   git pull
4. 在服务器创建 .env.local：
   DB_HOST=你的腾讯云MySQL公网地址
   DB_PORT=26622
   DB_USER=root
   DB_PASSWORD=你的数据库密码
   DB_NAME=mhxy
5. 服务器执行：
   npm install
   npm run build
   pm2 restart mhxy
   pm2 save
6. 用保存旧数据的电脑访问后台一次，系统会把本机 localStorage 数据上传到 MySQL。

验证：
curl http://localhost:3000/api/state
如果返回 {"ok":true,...} 说明接口可用。

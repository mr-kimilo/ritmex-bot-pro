FROM node:20

WORKDIR /app

# 复制所有项目文件到容器
COPY . .

# 安装依赖
RUN npm install

# 赋予 Linux 脚本执行权限
RUN chmod +x bat/linux/*.sh

# 启动入口（运行监控脚本）
# CMD ["bash", "bat/linux/watch_offset_mm.sh"]

CMD ["npm", "run", "start"]
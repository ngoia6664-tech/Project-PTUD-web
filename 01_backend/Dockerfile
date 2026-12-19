# 1. Nền: một máy Linux sạch đã cài sẵn Node 24
FROM node:24-slim

# 2. Thư mục làm việc bên trong image (như lệnh cd)
WORKDIR /app

# 3. Chép riêng hai file khai báo thư viện trước
COPY package.json package-lock.json ./

# 4. Cài đúng phiên bản thư viện đã khóa trong package-lock.json
RUN npm ci

# 5. Giờ mới chép phần code còn lại (.dockerignore sẽ lọc bỏ .env, test...)
COPY . .

# 6. Chạy bằng tài khoản thường "node", không dùng quyền root
USER node

# 7. Lệnh khởi động server (giống hệt cách em chạy ở máy, trừ chế độ watch)
CMD ["npx", "tsx", "src/index.ts"]
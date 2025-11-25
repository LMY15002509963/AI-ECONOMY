# 部署说明文件
name: Deploy Instructions
description: 详细的GitHub Pages部署指南

# GitHub Pages 部署指南

## 自动部署（推荐）

### 1. 创建GitHub仓库
```bash
# 如果还没有Git仓库
git init
git add .
git commit -m "Initial commit: Economics AI Agent"

# 添加远程仓库
git remote add origin https://github.com/LMY15002509963/AI-.git
git branch -M main
git push -u origin main
```

### 2. 启用GitHub Pages
1. 进入GitHub仓库设置页面
2. 在左侧菜单中选择 "Pages"
3. 在 "Build and deployment" 部分选择：
   - **Source**: "Deploy from a branch"
   - **Branch**: "main"
   - **Folder**: "/ (root)"
4. 点击 "Save"

### 3. 自动部署
- GitHub Actions会自动触发部署流程
- 部署完成后，访问: `https://LMY15002509963.github.io/AI-`

## 手动部署

### 1. 构建项目
```bash
# 确保所有文件都已准备好
npm run build
```

### 2. 推送到gh-pages分支
```bash
# 创建gh-pages分支
git checkout --orphan gh-pages

# 添加所有文件
git add .
git commit -m "Deploy to GitHub Pages"

# 推送到远程
git push origin gh-pages
```

### 3. 在GitHub设置中启用gh-pages
1. 进入仓库设置 -> Pages
2. 选择 "Deploy from a branch"
3. 选择 "gh-pages" 分支
4. 保存设置

## 部署检查清单

- [ ] 所有HTML文件都已包含正确的相对路径
- [ ] CSS文件路径正确
- [ ] JavaScript文件路径正确
- [ ] 404.html已创建
- [ ] README.md已更新
- [ ] GitHub Actions工作流已配置
- [ ] 仓库是公开的（GitHub Pages需要公开仓库）

## 常见问题解决

### 1. JavaScript文件无法加载
确保所有JavaScript文件的路径是相对路径：
```html
<!-- 正确 -->
<script src="api.js"></script>

<!-- 错误 -->
<script src="/api.js"></script>
```

### 2. API调用失败
由于GitHub Pages的静态性质，某些API调用可能需要调整：
- 使用CORS支持的API
- 考虑使用JSONP或代理服务
- 在前端实现数据缓存

### 3. 字体和图标不显示
确保使用CDN或相对路径：
```html
<!-- 使用CDN -->
<link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet">
```

## 性能优化

### 1. 压缩文件
```bash
# 使用工具压缩CSS和JavaScript
npm run compress
```

### 2. 启用缓存
在HTML文件中添加缓存控制：
```html
<meta http-equiv="Cache-Control" content="max-age=31536000">
```

### 3. 图片优化
- 使用现代图片格式（WebP）
- 实现懒加载
- 压缩图片文件

## 监控和分析

### 1. Google Analytics集成
```html
<!-- 在head中添加 -->
<script async src="https://www.googletagmanager.com/gtag/js?id=GA_MEASUREMENT_ID"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'GA_MEASUREMENT_ID');
</script>
```

### 2. 错误监控
```javascript
// 在JavaScript中添加错误处理
window.addEventListener('error', function(e) {
  console.error('应用错误:', e.error);
  // 可以发送错误报告到分析服务
});
```

## 安全考虑

### 1. API密钥安全
- 不要在客户端代码中暴露敏感密钥
- 使用环境变量或后端代理
- 实施适当的CORS策略

### 2. 内容安全策略
```html
<meta http-equiv="Content-Security-Policy" content="default-src 'self' https://cdnjs.cloudflare.com;">
```

## 维护和更新

### 1. 版本管理
```bash
# 创建版本标签
git tag -a v1.0.0 -m "Release version 1.0.0"
git push origin v1.0.0
```

### 2. 持续部署
- GitHub Actions会在每次push到main分支时自动部署
- 测试新功能前先在本地验证

### 3. 备份
```bash
# 备份重要数据
git clone https://github.com/YOUR-USERNAME/economics-ai-agent backup-$(date +%Y%m%d)
```

## 域名配置（可选）

### 1. 使用自定义域名
1. 在GitHub仓库设置中添加自定义域名
2. 在DNS提供商处配置CNAME记录

### 2. HTTPS证书
GitHub Pages自动提供HTTPS证书

## 联系支持

如果在部署过程中遇到问题：
1. 查看GitHub Actions日志
2. 检查浏览器开发者工具
3. 查看GitHub Pages文档
4. 在项目Issues中报告问题
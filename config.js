// config.js - 域名白名单配置
window.ALLOWED_DOMAINS = {
  // 允许运行的域名（包含子域名）
  'github.io': true,
  'localhost': true,
  '127.0.0.1': true,
  // 添加您购买的域名，例如：
  // 'myhealthreport.com': true,
  // 'report.example.com': true,
};

// 应用版本
window.APP_VERSION = '1.0.0';

// 是否启用严格保护模式
window.STRICT_PROTECTION = true;

// 验证域名是否在白名单中
window.validateDomain = function() {
  const currentHost = window.location.hostname;
  const currentProtocol = window.location.protocol;
  
  // 如果是本地文件系统，允许运行
  if (currentProtocol === 'file:') {
    console.warn('警告：在本地文件系统运行，保护可能受限');
    return true;
  }
  
  // 检查主域名
  const domainParts = currentHost.split('.');
  let baseDomain = currentHost;
  
  // 如果是子域名，获取主域名
  if (domainParts.length > 2) {
    baseDomain = domainParts.slice(-2).join('.');
  }
  
  // 检查是否在白名单中
  if (window.ALLOWED_DOMAINS[currentHost] || window.ALLOWED_DOMAINS[baseDomain]) {
    console.log('域名验证通过：', currentHost);
    return true;
  }
  
  // 如果域名不在白名单，显示错误页面
  console.error('域名未授权：', currentHost);
  
  // 创建错误页面
  const errorHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>未授权访问</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          text-align: center;
          padding: 100px;
          background-color: #f8f9fa;
        }
        .error-container {
          background: white;
          padding: 40px;
          border-radius: 10px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          max-width: 600px;
          margin: 0 auto;
        }
        .error-code {
          font-size: 48px;
          color: #dc3545;
          margin-bottom: 20px;
        }
        .error-message {
          font-size: 18px;
          margin-bottom: 20px;
        }
        .domain-info {
          background: #e9ecef;
          padding: 10px;
          border-radius: 5px;
          margin: 20px 0;
          font-family: monospace;
        }
      </style>
    </head>
    <body>
      <div class="error-container">
        <div class="error-code">⛔ 域名未授权</div>
        <div class="error-message">
          <h2>访问被拒绝</h2>
          <p>此应用只能在授权的域名上运行。</p>
          <div class="domain-info">
            当前域名：<strong>${currentHost}</strong><br>
            允许的域名：${Object.keys(window.ALLOWED_DOMAINS).join(', ')}
          </div>
          <p>请通过正确的域名访问本系统。</p>
          <p>如果您是管理员，请在config.js中添加当前域名到白名单。</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  // 替换整个文档
  document.open();
  document.write(errorHTML);
  document.close();
  
  // 阻止所有脚本执行
  throw new Error('域名验证失败');
};

// 在页面加载时立即验证域名
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', window.validateDomain);
} else {
  window.validateDomain();
}
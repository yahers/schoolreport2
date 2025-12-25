// auth-system.js - 用户认证系统
window.AuthSystem = (function() {
  'use strict';
  
  // 初始用户数据库（存储在本地）
  const USER_DATABASE_KEY = 'vision_health_users_v2';
  const SESSION_KEY = 'vision_health_session';
  
  // 默认用户（首次使用时初始化）
  const DEFAULT_USERS = {
    'admin': {
      password: 'Admin@2024',
      type: 'admin',
      name: '系统管理员',
      created: '2024-01-01',
      canDelete: false,
      email: 'admin@example.com'
    },
    'test': {
      password: 'Test@12345',
      type: 'user',
      name: '测试用户',
      created: '2024-01-01',
      canDelete: true,
      email: 'test@example.com'
    }
  };
  
  // 会话管理
  let currentUser = null;
  let sessionTimeout = null;
  
  // 初始化用户数据库
  function initUserDatabase() {
    try {
      const stored = localStorage.getItem(USER_DATABASE_KEY);
      if (!stored) {
        // 第一次使用，设置默认用户
        localStorage.setItem(USER_DATABASE_KEY, JSON.stringify(DEFAULT_USERS));
        console.log('用户数据库已初始化');
      }
    } catch (error) {
      console.error('初始化用户数据库失败:', error);
    }
  }
  
  // 获取用户数据库
  function getUserDatabase() {
    try {
      const stored = localStorage.getItem(USER_DATABASE_KEY);
      return stored ? JSON.parse(stored) : DEFAULT_USERS;
    } catch (error) {
      console.error('获取用户数据库失败:', error);
      return DEFAULT_USERS;
    }
  }
  
  // 保存用户数据库
  function saveUserDatabase(database) {
    try {
      localStorage.setItem(USER_DATABASE_KEY, JSON.stringify(database));
      return true;
    } catch (error) {
      console.error('保存用户数据库失败:', error);
      return false;
    }
  }
  
  // 登录函数
  function login(username, password) {
    const userDatabase = getUserDatabase();
    const user = userDatabase[username];
    
    if (user && user.password === password) {
      // 登录成功
      currentUser = {
        username: username,
        type: user.type,
        name: user.name,
        email: user.email,
        loginTime: new Date().toISOString(),
        sessionId: generateSessionId()
      };
      
      // 保存会话
      saveSession(currentUser);
      
      // 启用页面保护
      if (window.ProtectionSystem) {
        window.ProtectionSystem.enableProtection();
      }
      
      // 设置会话超时（30分钟）
      resetSessionTimeout();
      
      return {
        success: true,
        user: currentUser
      };
    } else {
      return {
        success: false,
        message: '用户名或密码错误'
      };
    }
  }
  
  // 登出函数
  function logout() {
    if (sessionTimeout) clearTimeout(sessionTimeout);
    
    // 清除会话
    clearSession();
    currentUser = null;
    
    // 禁用页面保护
    if (window.ProtectionSystem) {
      window.ProtectionSystem.disableProtection();
    }
    
    return { success: true };
  }
  
  // 保存会话
  function saveSession(user) {
    try {
      const sessionData = {
        user: user,
        expires: Date.now() + 30 * 60 * 1000 // 30分钟
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
    } catch (error) {
      console.error('保存会话失败:', error);
    }
  }
  
  // 清除会话
  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (error) {
      console.error('清除会话失败:', error);
    }
  }
  
  // 检查登录状态
  function checkLoginStatus() {
    try {
      const sessionData = sessionStorage.getItem(SESSION_KEY);
      if (!sessionData) return null;
      
      const parsed = JSON.parse(sessionData);
      
      // 检查会话是否过期
      if (Date.now() > parsed.expires) {
        clearSession();
        return null;
      }
      
      currentUser = parsed.user;
      
      // 续期会话
      resetSessionTimeout();
      
      return currentUser;
    } catch (error) {
      console.error('检查登录状态失败:', error);
      clearSession();
      return null;
    }
  }
  
  // 会话超时管理
  function resetSessionTimeout() {
    if (sessionTimeout) clearTimeout(sessionTimeout);
    sessionTimeout = setTimeout(() => {
      logout();
      window.location.reload();
    }, 30 * 60 * 1000); // 30分钟
  }
  
  // 生成会话ID
  function generateSessionId() {
    return 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }
  
  // 添加新用户
  function addUser(username, userData) {
    const database = getUserDatabase();
    
    if (database[username]) {
      return { success: false, message: '用户名已存在' };
    }
    
    if (userData.password.length < 6) {
      return { success: false, message: '密码至少6位' };
    }
    
    // 添加新用户
    database[username] = {
      ...userData,
      created: new Date().toLocaleDateString(),
      canDelete: true
    };
    
    const saved = saveUserDatabase(database);
    return {
      success: saved,
      message: saved ? '用户添加成功' : '保存失败'
    };
  }
  
  // 删除用户
  function deleteUser(username) {
    if (currentUser && currentUser.username === username) {
      return { success: false, message: '不能删除当前登录的用户' };
    }
    
    const database = getUserDatabase();
    const user = database[username];
    
    if (!user) {
      return { success: false, message: '用户不存在' };
    }
    
    if (!user.canDelete) {
      return { success: false, message: '该用户不能删除' };
    }
    
    delete database[username];
    const saved = saveUserDatabase(database);
    
    return {
      success: saved,
      message: saved ? '用户已删除' : '删除失败'
    };
  }
  
  // 重置密码
  function resetPassword(username, newPassword) {
    const database = getUserDatabase();
    const user = database[username];
    
    if (!user) {
      return { success: false, message: '用户不存在' };
    }
    
    if (newPassword.length < 6) {
      return { success: false, message: '密码至少6位' };
    }
    
    user.password = newPassword;
    const saved = saveUserDatabase(database);
    
    return {
      success: saved,
      message: saved ? '密码已重置' : '重置失败'
    };
  }
  
  // 获取所有用户
  function getAllUsers() {
    return getUserDatabase();
  }
  
  // 获取当前用户
  function getCurrentUser() {
    return currentUser;
  }
  
  // 初始化
  function init() {
    initUserDatabase();
    checkLoginStatus();
  }
  
  // 暴露公共API
  return {
    init: init,
    login: login,
    logout: logout,
    checkLoginStatus: checkLoginStatus,
    addUser: addUser,
    deleteUser: deleteUser,
    resetPassword: resetPassword,
    getAllUsers: getAllUsers,
    getCurrentUser: getCurrentUser
  };
})();

// 初始化认证系统
document.addEventListener('DOMContentLoaded', function() {
  window.AuthSystem.init();
});